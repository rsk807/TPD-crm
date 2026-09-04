import dotenv from 'dotenv';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateStartupConfig, assertValidStartupConfig } from '../services/config-validator.service.js';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';
const envPath = resolve(process.cwd(), '.env');
let jwtSecret = process.env.JWT_SECRET?.trim();

// In production, enforce strict configuration assertion
if (isProduction) {
  assertValidStartupConfig();
} else {
  // In development, auto-generate if missing or weak for zero friction
  const rejectedSecrets = new Set(['secret', 'jwtsecret', 'admin', 'password', '123456', 'test', 'development']);
  if (!jwtSecret || jwtSecret.length < 32 || rejectedSecrets.has(jwtSecret.toLowerCase())) {
    jwtSecret = randomBytes(64).toString('hex');
    try {
      const current = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
      const line = `JWT_SECRET="${jwtSecret}"`;
      const updated = /^JWT_SECRET=.*$/m.test(current)
        ? current.replace(/^JWT_SECRET=.*$/m, line)
        : `${current}${current && !current.endsWith('\n') ? '\n' : ''}${line}\n`;
      writeFileSync(envPath, updated, { mode: 0o600 });
    } catch {
      // If filesystem is read-only or in container, keep in process.env
    }
    process.env.JWT_SECRET = jwtSecret;
    console.warn('⚠️  [Dev Config] JWT_SECRET generated automatically for development.');
  }
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  jwt: {
    secret: jwtSecret || process.env.JWT_SECRET || 'dev_fallback_secret_must_be_overridden_in_prod_0123456789',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  db: {
    url: process.env.DATABASE_URL,
  },
  version: process.env.APP_VERSION || '2.4.0',
  build: process.env.BUILD_NUMBER || '20260825.1',
  commit: process.env.GIT_COMMIT || 'prod-ready',
};
