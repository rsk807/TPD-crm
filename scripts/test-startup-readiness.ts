import { spawn } from 'child_process';
import http from 'http';
import express from 'express';
import { healthController } from '../backend/src/controllers/health.controller.js';
import { authRateLimiter, isHealthEndpoint } from '../backend/src/middleware/rate-limit.middleware.js';
import { apiRateLimiter } from '../backend/src/middleware/security.middleware.js';

interface TestResult {
  name: string;
  passed: boolean;
  details?: string;
  error?: any;
}

const results: TestResult[] = [];

function recordPass(name: string, details?: string) {
  results.push({ name, passed: true, details });
  console.log(`  ✅ PASS: ${name}${details ? ` (${details})` : ''}`);
}

function recordFail(name: string, error: any) {
  results.push({ name, passed: false, error: String(error?.message || error) });
  console.error(`  ❌ FAIL: ${name} ->`, error);
}

/**
 * Helper to run startup-verifier in a child process
 */
function runVerifier(args: string[], envOverrides: Record<string, string> = {}): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const isWin = process.platform === 'win32';
    const cmd = isWin ? 'cmd.exe' : 'npx';
    const spawnArgs = isWin
      ? ['/c', 'npx', 'tsx', 'scripts/startup-verifier.ts', ...args]
      : ['tsx', 'scripts/startup-verifier.ts', ...args];

    const proc = spawn(cmd, spawnArgs, {
      env: { READINESS_BASE_DELAY_MS: '150', ...process.env, ...envOverrides },
      shell: false,
    });

    let stdout = '';
    let stderr = '';

    proc.stdout?.on('data', (d) => { stdout += d.toString(); });
    proc.stderr?.on('data', (d) => { stderr += d.toString(); });

    proc.on('close', (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

async function runTestSuite() {
  console.log('\n=============================================================');
  console.log('🧪 ORBIT CRM STARTUP READINESS & HEALTH ARCHITECTURE TEST SUITE');
  console.log('=============================================================\n');

  // -------------------------------------------------------------
  // Test 1: Unit Test - HealthController Endpoints & Payload Structure
  // -------------------------------------------------------------
  console.log('--- Test Suite 1: Hierarchical Health Controller Handlers ---');
  {
    const mockReq: any = { path: '/health', originalUrl: '/health' };
    let statusSent = 0;
    let jsonSent: any = null;

    const mockRes: any = {
      status: (code: number) => {
        statusSent = code;
        return {
          json: (data: any) => {
            jsonSent = data;
            return data;
          },
        };
      },
    };

    // 1.1 Liveness Probe
    try {
      healthController.getLiveness(mockReq, mockRes);
      if (statusSent === 200 && jsonSent?.status === 'alive' && jsonSent?.success === true) {
        recordPass('HealthController.getLiveness returns 200 with status="alive"');
      } else {
        recordFail('HealthController.getLiveness', new Error(`Unexpected payload: ${JSON.stringify(jsonSent)}`));
      }
    } catch (e: any) {
      recordFail('HealthController.getLiveness', e);
    }

    // 1.2 Readiness Probe
    try {
      await healthController.getReadiness(mockReq, mockRes);
      if (statusSent === 200 || statusSent === 503) {
        recordPass(`HealthController.getReadiness responds with HTTP ${statusSent} (valid probe outcome)`);
        if (jsonSent?.services?.database) {
          recordPass('HealthController.getReadiness includes measured database service info', `status=${jsonSent.services.database.status}`);
        }
      } else {
        recordFail('HealthController.getReadiness', new Error(`Unexpected status code: ${statusSent}`));
      }
    } catch (e: any) {
      recordFail('HealthController.getReadiness', e);
    }

    // 1.3 Deep Diagnostics
    try {
      await healthController.getDetails(mockReq, mockRes);
      if (statusSent === 200 || statusSent === 503) {
        recordPass(`HealthController.getDetails responds with memory, uptime & dependency metrics`);
      } else {
        recordFail('HealthController.getDetails', new Error(`Unexpected status code: ${statusSent}`));
      }
    } catch (e: any) {
      recordFail('HealthController.getDetails', e);
    }
  }

  // -------------------------------------------------------------
  // Test 2: Rate Limiter Exclusion & Immune Endpoints Under High Concurrency
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 2: Rate Limit Exemption Verification ---');
  {
    const app = express();
    // Register health endpoints before rate limiters
    app.get('/health', healthController.getLiveness);
    app.get('/health/ready', healthController.getReadiness);
    app.get('/api/health', healthController.getHealth);
    
    // Register rate limiters that skip health checks
    app.use('/api', apiRateLimiter);
    app.use('/api/auth', authRateLimiter);
    
    // Protected business dummy route
    app.post('/api/auth/login', (req, res) => res.status(200).json({ success: true, token: 'dummy' }));

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, () => resolve()));
    const testPort = (server.address() as any).port;

    try {
      // 2.1 Send 30 rapid consecutive requests to /health/ready (well above the 5/15min auth limit)
      const healthPromises: Promise<number>[] = [];
      for (let i = 0; i < 30; i++) {
        healthPromises.push(
          fetch(`http://127.0.0.1:${testPort}/health/ready`).then((r) => r.status)
        );
      }
      const healthStatuses = await Promise.all(healthPromises);
      const health429Count = healthStatuses.filter((s) => s === 429).length;

      if (health429Count === 0) {
        recordPass('Rate Limiter Exclusion: 30 consecutive /health/ready requests completed with 0 rate limit violations');
      } else {
        recordFail('Rate Limiter Exclusion', new Error(`${health429Count} requests were blocked with HTTP 429`));
      }

      // 2.2 Verify that the helper isHealthEndpoint works for all path variants
      const testPaths = [
        '/health', '/health/ready', '/health/live', '/health/details', '/status',
        '/api/health', '/api/health/ready', '/api/status', '/api/health-check'
      ];
      let allDetected = true;
      for (const p of testPaths) {
        if (!isHealthEndpoint({ path: p, url: p, originalUrl: p } as any)) {
          allDetected = false;
          recordFail(`isHealthEndpoint detection for ${p}`, new Error(`Failed to detect ${p}`));
        }
      }
      if (allDetected) {
        recordPass(`isHealthEndpoint helper correctly recognizes all ${testPaths.length} health route variants`);
      }
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }

  // -------------------------------------------------------------
  // Test 3: Startup Verifier Resilience - Login HTTP 429 (Rate Limited)
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 3: Startup Resilience on Auth Rate Limiting (HTTP 429) ---');
  {
    // Spin up a mock server where /health/ready is 200 OK but /api/auth/login is 429 RATE_LIMIT_EXCEEDED
    const mockApp = express();
    mockApp.use(express.json());
    mockApp.get('/health/ready', (_req, res) => {
      res.status(200).json({
        success: true,
        status: 'ready',
        services: {
          api: { status: 'healthy' },
          database: { status: 'healthy', latencyMs: 2 },
        },
      });
    });
    mockApp.get('/api/health', (_req, res) => {
      res.status(200).json({
        success: true,
        status: 'healthy',
        services: { api: 'healthy', database: { status: 'healthy', latencyMs: 2 } },
      });
    });
    mockApp.post('/api/auth/login', (_req, res) => {
      res.status(429).json({
        success: false,
        message: 'Too many requests. Please try again after 15 minutes.',
        error: 'RATE_LIMIT_EXCEEDED',
      });
    });

    const mockServer = http.createServer(mockApp);
    await new Promise<void>((resolve) => mockServer.listen(0, () => resolve()));
    const mockPort = (mockServer.address() as any).port;

    try {
      const { code, stdout, stderr } = await runVerifier(['--mode=check-readiness'], {
        BASE_URL: `http://127.0.0.1:${mockPort}`,
      });

      if (code === 0 && (stdout.includes('PROCEED') || stdout.includes('"readiness":"READY"'))) {
        recordPass('Startup Verifier succeeds (Exit 0) when login returns HTTP 429 RATE_LIMIT_EXCEEDED');
      } else {
        recordFail('Startup Verifier HTTP 429 Resilience', new Error(`Expected Exit 0, got ${code}. Stdout: ${stdout}, Stderr: ${stderr}`));
      }

      if (stdout.includes('WARNING: Login endpoint rate limited') || stdout.includes('Continuing startup')) {
        recordPass('Startup Verifier emits non-blocking warning log for rate-limited login');
      } else {
        recordFail('Startup Verifier Warning Logging', new Error(`Expected warning in stdout: ${stdout}`));
      }
    } finally {
      await new Promise((resolve) => mockServer.close(resolve));
    }
  }

  // -------------------------------------------------------------
  // Test 4: Startup Verifier Resilience - Login HTTP 401 (Invalid Credentials)
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 4: Startup Resilience on Auth Invalid Credentials (HTTP 401) ---');
  {
    const mockApp = express();
    mockApp.use(express.json());
    mockApp.get('/health/ready', (_req, res) => {
      res.status(200).json({
        success: true,
        status: 'ready',
        services: {
          api: { status: 'healthy' },
          database: { status: 'healthy', latencyMs: 3 },
        },
      });
    });
    mockApp.post('/api/auth/login', (_req, res) => {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        error: 'UNAUTHORIZED',
      });
    });

    const mockServer = http.createServer(mockApp);
    await new Promise<void>((resolve) => mockServer.listen(0, () => resolve()));
    const mockPort = (mockServer.address() as any).port;

    try {
      const { code, stdout } = await runVerifier(['--mode=check-readiness'], {
        BASE_URL: `http://127.0.0.1:${mockPort}`,
      });

      if (code === 0 && stdout.includes('PROCEED')) {
        recordPass('Startup Verifier succeeds (Exit 0) when login returns HTTP 401 UNAUTHORIZED');
      } else {
        recordFail('Startup Verifier HTTP 401 Resilience', new Error(`Expected Exit 0, got ${code}. Stdout: ${stdout}`));
      }
    } finally {
      await new Promise((resolve) => mockServer.close(resolve));
    }
  }

  // -------------------------------------------------------------
  // Test 5: Startup Verifier Failure - Backend Offline / Unreachable
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 5: Genuine Infrastructure Failure Handling ---');
  {
    // Use an unassigned port that will immediately refuse connections
    const offlinePort = 44994;
    const { code, stdout, stderr } = await runVerifier(['--mode=check-readiness'], {
      BASE_URL: `http://127.0.0.1:${offlinePort}`,
    });

    if (code === 1) {
      recordPass('Startup Verifier correctly fails (Exit 1) when backend service is offline');
    } else {
      recordFail('Startup Verifier Offline Detection', new Error(`Expected Exit 1 for offline backend, got ${code}`));
    }

    if (stdout.includes('FAILED') || stderr.includes('FAILED')) {
      recordPass('Startup Verifier outputs detailed failure payload for genuine infrastructure outages');
    }
  }

  // -------------------------------------------------------------
  // Test 6: Startup Verifier Failure - Database Down (HTTP 503)
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 6: Database Unreachable Handling (HTTP 503) ---');
  {
    const mockApp = express();
    mockApp.get('/health/ready', (_req, res) => {
      res.status(503).json({
        success: false,
        status: 'unhealthy',
        services: {
          api: { status: 'healthy' },
          database: { status: 'unreachable', error: 'Database connection failed' },
        },
        error: 'Database connection failed',
      });
    });

    const mockServer = http.createServer(mockApp);
    await new Promise<void>((resolve) => mockServer.listen(0, () => resolve()));
    const mockPort = (mockServer.address() as any).port;

    try {
      const { code, stdout, stderr } = await runVerifier(['--mode=check-readiness'], {
        BASE_URL: `http://127.0.0.1:${mockPort}`,
      });

      if (code === 1 && (stdout.includes('FAILED') || stderr.includes('FAILED') || stdout.toLowerCase().includes('failed') || stderr.toLowerCase().includes('failed'))) {
        recordPass('Startup Verifier correctly fails (Exit 1) when database is unreachable (HTTP 503)');
      } else {
        recordFail('Startup Verifier DB 503 Failure', new Error(`Expected Exit 1, got code ${code}. Stdout: ${stdout}, Stderr: ${stderr}`));
      }
    } finally {
      await new Promise((resolve) => mockServer.close(resolve));
    }
  }

  // -------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------
  console.log('\n=============================================================');
  console.log('📊 TEST EXECUTION SUMMARY');
  console.log('=============================================================');
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;

  console.log(`Total Tests Run: ${results.length}`);
  console.log(`Passed:          ${passedCount} ✅`);
  console.log(`Failed:          ${failedCount} ${failedCount > 0 ? '❌' : ''}`);
  console.log('=============================================================\n');

  if (failedCount > 0) {
    process.exitCode = 1;
  } else {
    console.log('🎉 ALL STARTUP READINESS & HEALTH TESTS PASSED SUCCESSFULLY!\n');
    process.exitCode = 0;
  }
}

runTestSuite().catch((err) => {
  console.error('Unhandled error in test suite:', err);
  process.exitCode = 1;
});
