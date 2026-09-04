/**
 * Startup Configuration Validator
 * Enforces production security standards, preventing server launch with missing
 * or insecure secrets, invalid database connections, or dangerous configurations.
 */

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export const REJECTED_SECRETS = new Set([
  'secret',
  'jwtsecret',
  'admin',
  'password',
  '123456',
  'test',
  'development',
  'changeme',
  'default',
  'supersecret',
  '12345678',
  '1234567890',
]);

export function validateStartupConfig(env: Record<string, string | undefined> = process.env): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const nodeEnv = (env.NODE_ENV || 'development').trim().toLowerCase();
  const isProd = nodeEnv === 'production';

  // 1. Validate DATABASE_URL
  const dbUrl = env.DATABASE_URL?.trim();
  if (!dbUrl) {
    if (isProd) {
      errors.push('CRITICAL: DATABASE_URL is missing in production environment.');
    } else {
      warnings.push('DATABASE_URL is missing. Local connections may fail.');
    }
  } else if (!dbUrl.startsWith('postgresql://') && !dbUrl.startsWith('postgres://')) {
    warnings.push(`DATABASE_URL protocol does not look like PostgreSQL: ${dbUrl.split(':')[0]}`);
  }

  // 2. Validate JWT_SECRET
  const jwtSecret = env.JWT_SECRET?.trim();
  if (!jwtSecret) {
    if (isProd) {
      errors.push(
        'CRITICAL: JWT_SECRET is not configured in production. You must define a secure, random string (min 32 characters).'
      );
    } else {
      warnings.push('JWT_SECRET is missing. Generating a temporary local secret.');
    }
  } else {
    if (jwtSecret.length < 32) {
      if (isProd) {
        errors.push(
          `CRITICAL: JWT_SECRET length is only ${jwtSecret.length} characters. Production requires at least 32 characters.`
        );
      } else {
        warnings.push(`JWT_SECRET is short (${jwtSecret.length} chars). Consider using at least 32 characters.`);
      }
    }

    if (REJECTED_SECRETS.has(jwtSecret.toLowerCase())) {
      if (isProd) {
        errors.push(`CRITICAL: JWT_SECRET uses a known insecure/trivial default ("${jwtSecret}").`);
      } else {
        warnings.push(`JWT_SECRET uses a common default word. Generate a stronger random secret for staging/production.`);
      }
    }
  }

  // 3. Validate PORT
  if (env.PORT) {
    const portNum = parseInt(env.PORT, 10);
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
      errors.push(`PORT must be a valid integer between 1 and 65535. Received: "${env.PORT}".`);
    }
  }

  // 4. Production Admin Safety Check
  if (isProd) {
    const adminPassword = env.ADMIN_PASSWORD?.trim();
    if (adminPassword && (adminPassword === 'admin123' || adminPassword === 'password' || adminPassword.length < 8)) {
      warnings.push(
        'SECURITY WARNING: ADMIN_PASSWORD in production uses a default or weak password ("admin123"). Please set a strong, unique ADMIN_PASSWORD.'
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Enforce configuration validation. Throws a fatal exception if production configuration is invalid.
 */
export function assertValidStartupConfig(env: Record<string, string | undefined> = process.env): void {
  const result = validateStartupConfig(env);

  if (result.warnings.length > 0) {
    result.warnings.forEach((w) => console.warn(`⚠️  [Config Warning] ${w}`));
  }

  if (!result.valid) {
    console.error('\n🛑 FATAL CONFIGURATION ERROR - STARTUP ABORTED:');
    result.errors.forEach((e) => console.error(`  ❌ ${e}`));
    console.error('\nPlease fix the above environment variables in your .env or deployment configuration and restart.\n');
    throw new Error(`Startup aborted due to invalid configuration: ${result.errors.join('; ')}`);
  }
}
