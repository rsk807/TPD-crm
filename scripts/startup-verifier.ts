const mode = process.argv[2]?.replace('--mode=', '');

async function runDbPing() {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    console.log(JSON.stringify({ success: true, message: 'Database crm_db is reachable' }));
    process.exitCode = 0;
  } catch (err: any) {
    console.error(JSON.stringify({ success: false, error: err.message || String(err) }));
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

async function runVerifySeed() {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  try {
    await prisma.$connect();
    const roleCount = await prisma.role.count();
    const permissionCount = await prisma.permission.count();
    const userCount = await prisma.user.count();

    const missing: string[] = [];
    if (roleCount === 0) missing.push('Roles');
    if (permissionCount === 0) missing.push('Permissions');
    if (userCount === 0) missing.push('Users');

    if (missing.length > 0) {
      console.log(JSON.stringify({
        seeded: false,
        roleCount,
        permissionCount,
        userCount,
        missing: missing.join(', ')
      }));
    } else {
      console.log(JSON.stringify({
        seeded: true,
        roleCount,
        permissionCount,
        userCount
      }));
    }
    process.exitCode = 0;
  } catch (err: any) {
    console.error(JSON.stringify({ seeded: false, error: err.message || String(err) }));
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

interface InfrastructureResult {
  api: 'OK' | 'FAILED';
  database: 'OK' | 'FAILED';
  dbLatencyMs?: number;
  statusCode?: number;
  error?: string;
}

interface AuthProbeResult {
  status: 'OK' | 'RATE_LIMITED' | 'UNAUTHORIZED' | 'UNREACHABLE' | 'SKIPPED';
  statusCode?: number;
  message?: string;
  warning?: string;
}

async function runCheckReadiness() {
  const baseUrl = process.env.BASE_URL || 'http://localhost:3001';
  const maxAttempts = parseInt(process.env.READINESS_RETRY_ATTEMPTS || '5', 10);
  let attempt = 0;
  let delayMs = parseInt(process.env.READINESS_BASE_DELAY_MS || '2000', 10);

  let infraResult: InfrastructureResult = { api: 'FAILED', database: 'FAILED' };
  let isReady = false;

  console.log(`[Readiness] Starting infrastructure readiness probe against ${baseUrl}...`);

  // 1. Infrastructure Readiness Check with Exponential Backoff Retry
  while (attempt < maxAttempts && !isReady) {
    attempt++;
    try {
      // Primary probe: GET /health/ready, fallback: GET /api/health (only if 404 or connection failed)
      let res = await fetch(`${baseUrl}/health/ready`, {
        headers: { 'Connection': 'close', 'User-Agent': 'Orbit-ReadinessVerifier' },
      }).catch(() => null);

      if (!res || res.status === 404) {
        res = await fetch(`${baseUrl}/api/health`, {
          headers: { 'Connection': 'close', 'User-Agent': 'Orbit-ReadinessVerifier' },
        }).catch(() => null);
      }

      if (res && res.status === 200) {
        const body: any = await res.json().catch(() => ({}));
        const dbStatus = body?.services?.database;
        const dbIsOk = dbStatus === 'healthy' || dbStatus?.status === 'healthy' || body?.status === 'healthy' || body?.status === 'ready';

        if (dbIsOk) {
          infraResult = {
            api: 'OK',
            database: 'OK',
            dbLatencyMs: typeof dbStatus === 'object' ? dbStatus.latencyMs : undefined,
            statusCode: res.status,
          };
          isReady = true;
          break;
        } else {
          infraResult = {
            api: 'OK',
            database: 'FAILED',
            error: typeof dbStatus === 'object' ? dbStatus.error : 'Database unhealthy',
            statusCode: res.status,
          };
        }
      } else if (res && res.status === 503) {
        const body: any = await res.json().catch(() => ({}));
        infraResult = {
          api: 'OK',
          database: 'FAILED',
          error: body?.error || body?.services?.database?.error || 'Database service unavailable (503)',
          statusCode: 503,
        };
      } else {
        infraResult = {
          api: 'FAILED',
          database: 'FAILED',
          statusCode: res?.status,
          error: res ? `HTTP ${res.status}` : 'Connection refused / unreachable',
        };
      }
    } catch (err: any) {
      infraResult = {
        api: 'FAILED',
        database: 'FAILED',
        error: err.message || String(err),
      };
    }

    if (!isReady && attempt < maxAttempts) {
      console.log(`[Readiness] Attempt ${attempt}/${maxAttempts} failed (${infraResult.error || 'not ready'}). Retrying in ${delayMs / 1000}s (exponential backoff)...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      delayMs *= 2;
    }
  }

  // 2. Validate Infrastructure Gate (FAIL only on genuine infrastructure outage)
  if (!isReady) {
    console.error(JSON.stringify({
      success: false,
      readiness: 'FAILED',
      stage: 'Infrastructure Readiness Check',
      attempts: attempt,
      error: infraResult.error || 'Backend service or database did not become healthy within retry window',
      infraResult,
    }));
    process.exitCode = 1;
    return;
  }

  // 3. Optional Authentication Health Probe (Warning Only - NEVER Blocks Startup)
  let authProbe: AuthProbeResult = { status: 'SKIPPED' };
  try {
    const authRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Connection': 'close', 'User-Agent': 'Orbit-ReadinessVerifier' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'admin123' }),
    });

    if (authRes.status === 200) {
      authProbe = {
        status: 'OK',
        statusCode: 200,
        message: 'Authentication endpoint responding and accepted test credentials',
      };
    } else if (authRes.status === 429) {
      authProbe = {
        status: 'RATE_LIMITED',
        statusCode: 429,
        warning: 'Login endpoint rate limited',
      };
      console.log('WARNING: Login endpoint rate limited');
      console.log('Backend healthy');
      console.log('Continuing startup');
    } else if (authRes.status === 401) {
      authProbe = {
        status: 'UNAUTHORIZED',
        statusCode: 401,
        warning: 'Test credentials not matching active accounts',
      };
      console.log('WARNING: Test credentials not authorized');
      console.log('Backend healthy');
      console.log('Continuing startup');
    } else {
      authProbe = {
        status: 'OK',
        statusCode: authRes.status,
        message: `Auth responded with HTTP ${authRes.status}`,
      };
    }
  } catch (err: any) {
    authProbe = {
      status: 'UNREACHABLE',
      warning: `Auth probe network notice: ${err.message || String(err)}`,
    };
    console.log('WARNING: Auth probe network notice:', err.message || String(err));
    console.log('Backend healthy');
    console.log('Continuing startup');
  }

  // 4. Startup Success Summary
  const startupSummary = {
    success: true,
    readiness: 'READY',
    backend: 'OK',
    database: 'OK',
    dbLatencyMs: infraResult.dbLatencyMs,
    authProbe: authProbe.status,
    authWarning: authProbe.warning || null,
    startupDecision: 'PROCEED',
  };

  console.log(JSON.stringify(startupSummary));
  process.exitCode = 0;
}

if (mode === 'db-ping') {
  runDbPing();
} else if (mode === 'verify-seed') {
  runVerifySeed();
} else if (mode === 'check-readiness') {
  runCheckReadiness();
} else {
  console.error('Unknown mode. Use --mode=db-ping, --mode=verify-seed, or --mode=check-readiness');
  process.exitCode = 1;
}

