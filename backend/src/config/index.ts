import dotenv from 'dotenv';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateStartupConfig, assertValidStartupConfig } from '../services/config-validator.service.js';

dotenv.config();

const nodeEnv = (process.env.NODE_ENV || 'development').trim().toLowerCase();
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';
const envPath = resolve(process.cwd(), '.env');
let jwtSecret = process.env.JWT_SECRET?.trim();

// Validate startup configuration (aborts on errors in production)
if (isProduction) {
  assertValidStartupConfig();
} else if (!isTest) {
  // In local development only, auto-generate an ephemeral or .env secret if missing/weak
  const rejectedSecrets = new Set(['secret', 'jwtsecret', 'admin', 'password', '123456', 'test', 'development']);
  if (
    !jwtSecret ||
    jwtSecret.length < 32 ||
    rejectedSecrets.has(jwtSecret.toLowerCase()) ||
    jwtSecret.toLowerCase().includes('replace_with_')
  ) {
    jwtSecret = randomBytes(64).toString('hex');
    try {
      const current = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
      const line = `JWT_SECRET="${jwtSecret}"`;
      const updated = /^JWT_SECRET=.*$/m.test(current)
        ? current.replace(/^JWT_SECRET=.*$/m, line)
        : `${current}${current && !current.endsWith('\n') ? '\n' : ''}${line}\n`;
      writeFileSync(envPath, updated, { mode: 0o600 });
    } catch {
      // Keep ephemeral secret in process.env when filesystem is read-only
    }
    process.env.JWT_SECRET = jwtSecret;
    console.warn('⚠️  [Dev Config] JWT_SECRET generated automatically for development.');
  }
} else if (!jwtSecret) {
  // Ephemeral secret isolated to test runtime without touching .env
  jwtSecret = randomBytes(64).toString('hex');
  process.env.JWT_SECRET = jwtSecret;
}

if (isProduction && !jwtSecret) {
  throw new Error('FATAL: JWT_SECRET must be set in production.');
}

export const config = {
  env: nodeEnv,
  port: parseInt(process.env.PORT || '3001', 10),
  jwt: {
    secret: jwtSecret || '',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  db: {
    url: process.env.DATABASE_URL,
    password: process.env.POSTGRES_PASSWORD || process.env.PGPASSWORD || process.env.LOCAL_PG_PASSWORD,
  },
  version: process.env.APP_VERSION || '2.4.0',
  build: process.env.BUILD_NUMBER || '20260825.1',
  commit: process.env.GIT_COMMIT || 'prod-ready',
};
