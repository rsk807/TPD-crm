import prisma from '../backend/src/prisma/index.js';
import bcrypt from 'bcrypt';
import { validateStartupConfig, assertValidStartupConfig } from '../backend/src/services/config-validator.service.js';
import { bootstrapAdminUser } from '../backend/src/services/bootstrap.service.js';
import { HealthController } from '../backend/src/controllers/health.controller.js';
import { auditLog } from '../backend/src/utils/audit.js';

interface TestResult {
  suite: string;
  name: string;
  passed: boolean;
  details?: string;
  error?: any;
}

const results: TestResult[] = [];

function recordPass(suite: string, name: string, details?: string) {
  results.push({ suite, name, passed: true, details });
  console.log(`  ✅ PASS [${suite}]: ${name}${details ? ` (${details})` : ''}`);
}

function recordFail(suite: string, name: string, error: any) {
  results.push({ suite, name, passed: false, error: String(error?.message || error) });
  console.error(`  ❌ FAIL [${suite}]: ${name} ->`, error);
}

async function runHardeningTests() {
  console.log('\n========================================================================');
  console.log('🛡️ ORBIT CRM PRODUCTION HARDENING & ENTERPRISE ARCHITECTURE TEST SUITE');
  console.log('========================================================================\n');

  // ========================================================================
  // Suite 1: Startup Configuration Validation
  // ========================================================================
  console.log('--- Suite 1: Startup Configuration Validation ---');

  // 1.1 Fails in production if DATABASE_URL is missing
  const res1 = validateStartupConfig({
    NODE_ENV: 'production',
    DATABASE_URL: '',
    JWT_SECRET: 'a_very_secure_production_secret_that_is_long_enough_1234567890',
  });
  if (!res1.valid && res1.errors.some((e) => e.includes('DATABASE_URL is missing'))) {
    recordPass('Config', 'Fails production startup when DATABASE_URL is missing');
  } else {
    recordFail('Config', 'DATABASE_URL missing check failed', res1);
  }

  // 1.2 Fails in production if JWT_SECRET is missing
  const res2 = validateStartupConfig({
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/crm',
    JWT_SECRET: '',
  });
  if (!res2.valid && res2.errors.some((e) => e.includes('JWT_SECRET is not configured'))) {
    recordPass('Config', 'Fails production startup when JWT_SECRET is missing');
  } else {
    recordFail('Config', 'JWT_SECRET missing check failed', res2);
  }

  // 1.3 Fails in production if JWT_SECRET is too short (< 32 chars)
  const res3 = validateStartupConfig({
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/crm',
    JWT_SECRET: 'short_secret',
  });
  if (!res3.valid && res3.errors.some((e) => e.includes('Production requires at least 32 characters'))) {
    recordPass('Config', 'Fails production startup when JWT_SECRET is short (<32 chars)');
  } else {
    recordFail('Config', 'JWT_SECRET length check failed', res3);
  }

  // 1.4 Fails in production if JWT_SECRET is a known weak secret
  const res4 = validateStartupConfig({
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/crm',
    JWT_SECRET: 'password',
  });
  if (!res4.valid && res4.errors.some((e) => e.includes('known insecure/trivial default'))) {
    recordPass('Config', 'Fails production startup when JWT_SECRET is a trivial default word');
  } else {
    recordFail('Config', 'Weak secret rejection check failed', res4);
  }

  // 1.5 Succeeds in production with strong config
  const res5 = validateStartupConfig({
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/crm',
    JWT_SECRET: 'enterprise_production_grade_jwt_signing_key_9876543210_secure',
    PORT: '3000',
  });
  if (res5.valid && res5.errors.length === 0) {
    recordPass('Config', 'Validates successfully with complete production secrets');
  } else {
    recordFail('Config', 'Production valid config check failed', res5);
  }

  // 1.6 Development mode allows startup without fatal errors
  const res6 = validateStartupConfig({
    NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/crm',
    JWT_SECRET: '',
  });
  if (res6.valid) {
    recordPass('Config', 'Development mode proceeds with warnings for local developer ergonomics');
  } else {
    recordFail('Config', 'Dev config ergonomics check failed', res6);
  }

  // ========================================================================
  // Suite 2: Admin Bootstrap Safety (NODE_ENV Awareness)
  // ========================================================================
  console.log('\n--- Suite 2: Administrator Bootstrap Production Safety ---');

  const adminEmail = 'admin@example.com';
  const customPassword = 'CustomAdminPasswordSetByOperator2026!';
  const customHash = await bcrypt.hash(customPassword, 10);

  // Set existing admin password to a custom hash
  await prisma.user.update({
    where: { email: adminEmail },
    data: { password: customHash },
  });

  // 2.1 Production mode simulation: Ensure password is NOT overwritten
  const origEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  delete process.env.ADMIN_FORCE_PASSWORD_RESET;

  try {
    const prodBootstrapRes = await bootstrapAdminUser();
    const adminAfterProd = await prisma.user.findUnique({ where: { email: adminEmail } });
    const isCustomStillValid = await bcrypt.compare(customPassword, adminAfterProd?.password || '');

    if (isCustomStillValid) {
      recordPass(
        'Bootstrap Safety',
        'Production mode PRESERVES existing custom admin password (zero auto-overwrites)',
        `action: ${prodBootstrapRes.action}`
      );
    } else {
      recordFail('Bootstrap Safety', 'Admin password was unexpectedly overwritten in production mode!', null);
    }
  } finally {
    process.env.NODE_ENV = origEnv;
  }

  // 2.2 Production mode simulation with explicit ADMIN_FORCE_PASSWORD_RESET=true
  process.env.NODE_ENV = 'production';
  process.env.ADMIN_FORCE_PASSWORD_RESET = 'true';

  try {
    const forceResetRes = await bootstrapAdminUser();
    const adminAfterForce = await prisma.user.findUnique({ where: { email: adminEmail } });
    const isDefaultNowValid = await bcrypt.compare('admin123', adminAfterForce?.password || '');

    if (isDefaultNowValid && forceResetRes.action === 'REPAIRED') {
      recordPass(
        'Bootstrap Safety',
        'Production mode allows password reset ONLY when explicit ADMIN_FORCE_PASSWORD_RESET=true is set'
      );
    } else {
      recordFail('Bootstrap Safety', 'Explicit force reset failed to update password', forceResetRes);
    }
  } finally {
    delete process.env.ADMIN_FORCE_PASSWORD_RESET;
    process.env.NODE_ENV = origEnv;
  }

  // ========================================================================
  // Suite 3: Structured Audit Events & Credential Redaction
  // ========================================================================
  console.log('\n--- Suite 3: Structured Audit Events & Sensitive Field Redaction ---');

  // Test structured audit logging with metadata
  await auditLog(
    null,
    'ADMIN_REPAIRED',
    'admin',
    {
      actor: 'SYSTEM_BOOTSTRAP',
      target: adminEmail,
      source: 'bootstrap',
      result: 'REPAIRED',
      message: 'Test audit event with sensitive payload',
      metadata: {
        rawPasswordAttempt: 'plain_secret_value_123',
        token: 'eyJh.sensitive.token',
        harmlessField: 'OK_DATA',
      },
    },
    '127.0.0.1'
  );

  const latestAudit = await prisma.auditLog.findFirst({
    where: { action: 'ADMIN_REPAIRED' },
    orderBy: { createdAt: 'desc' },
  });

  if (latestAudit && latestAudit.details) {
    const parsed = JSON.parse(latestAudit.details);
    const hasRedactedPass = !latestAudit.details.includes('plain_secret_value_123');
    const hasRedactedToken = !latestAudit.details.includes('eyJh.sensitive.token');
    const hasHarmless = parsed.metadata?.harmlessField === 'OK_DATA';

    if (hasRedactedPass && hasRedactedToken && hasHarmless) {
      recordPass(
        'Audit',
        'Audit log redacts passwords and secrets while preserving structured execution metadata',
        `action: ${latestAudit.action}`
      );
    } else {
      recordFail('Audit', 'Sensitive data was not properly redacted in audit log', latestAudit.details);
    }
  } else {
    recordFail('Audit', 'Audit record was not created', null);
  }

  // ========================================================================
  // Suite 4: Hierarchical Health Metadata & Dependency Classification
  // ========================================================================
  console.log('\n--- Suite 4: Health Architecture & Dependency Classification ---');

  const healthCtrl = new HealthController();

  // Helper mock Response
  const createMockRes = () => {
    const resObj: any = {
      statusCode: 200,
      body: null,
      status(code: number) {
        resObj.statusCode = code;
        return resObj;
      },
      json(data: any) {
        resObj.body = data;
        return resObj;
      },
    };
    return resObj;
  };

  // 4.1 Liveness Probe contains version, build, and commit metadata
  const liveRes = createMockRes();
  healthCtrl.getLiveness({} as any, liveRes);
  if (liveRes.body?.status === 'alive' && liveRes.body?.version && liveRes.body?.build && liveRes.body?.commit) {
    recordPass(
      'Health',
      'Liveness probe contains service version, build number, and commit hash',
      `v${liveRes.body.version} (${liveRes.body.build})`
    );
  } else {
    recordFail('Health', 'Liveness probe missing metadata', liveRes.body);
  }

  // 4.2 Readiness Probe classifies required vs optional dependencies
  const readyRes = createMockRes();
  await healthCtrl.getReadiness({} as any, readyRes);
  const services = readyRes.body?.services;
  const dbClassification = services?.database?.classification;
  const redisClassification = services?.redis?.classification;

  if (dbClassification === 'required' && redisClassification === 'optional') {
    recordPass(
      'Health',
      'Readiness probe correctly classifies database as required and redis as optional',
      `database: ${dbClassification}, redis: ${redisClassification}`
    );
  } else {
    recordFail('Health', 'Dependency classification missing in readiness probe', services);
  }

  // 4.3 Deep Diagnostics probe contains memory and latency metrics
  const detailsRes = createMockRes();
  await healthCtrl.getDetails({} as any, detailsRes);
  const mem = detailsRes.body?.memory;
  const diag = detailsRes.body?.diagnostics;

  if (mem?.rssMb > 0 && mem?.heapUsedMb > 0 && diag?.databaseLatencyMs >= 0) {
    recordPass(
      'Health',
      'Diagnostics probe exposes RSS/Heap memory usage, uptime, and database latency',
      `rss: ${mem.rssMb}MB, dbLatency: ${diag.databaseLatencyMs}ms`
    );
  } else {
    recordFail('Health', 'Diagnostics probe missing memory or latency metrics', detailsRes.body);
  }

  // ========================================================================
  // Summary
  // ========================================================================
  console.log('\n========================================================================');
  console.log('📊 PRODUCTION HARDENING TEST SUMMARY');
  console.log('========================================================================');
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  console.log(`Total Scenarios: ${results.length}`);
  console.log(`Passed:          ${passed} ✅`);
  console.log(`Failed:          ${failed} ${failed > 0 ? '❌' : ''}`);
  console.log('========================================================================\n');

  await prisma.$disconnect();

  if (failed > 0) {
    process.exitCode = 1;
  } else {
    console.log('🎉 ALL PRODUCTION HARDENING & ENTERPRISE ARCHITECTURE TESTS PASSED!\n');
    process.exitCode = 0;
  }
}

runHardeningTests().catch((err) => {
  console.error('Unhandled test suite error:', err);
  process.exitCode = 1;
});
