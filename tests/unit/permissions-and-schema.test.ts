import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { PERMISSION_NAMES } from '../../backend/src/permissions/index.js';

const ROOT = process.cwd();

describe('Permission catalog consistency & Prisma schema integrity', () => {
  test('every route and frontend guard references a valid permission key', () => {
    // Runs backend/src/permissions/check-permissions.ts (exits 0 iff no unknown keys exist)
    const output = execSync('bun backend/src/permissions/check-permissions.ts', {
      cwd: ROOT,
      encoding: 'utf8',
    });
    expect(output.toLowerCase()).toContain('all exist in a catalog');
    expect(PERMISSION_NAMES.length).toBeGreaterThan(100);
  });

  test('prisma/schema.prisma uses Decimal (not IEEE Float) for all monetary fields', () => {
    const schema = fs.readFileSync(path.join(ROOT, 'prisma', 'schema.prisma'), 'utf8');
    const lines = schema.split(/\r?\n/);
    const floatLines = lines
      .map((line, idx) => ({ line: line.trim(), lineNo: idx + 1 }))
      .filter(({ line }) => /\bFloat\b/.test(line));

    expect(floatLines).toHaveLength(0);
  });

  test('prisma/migrations contains baseline + Decimal/FK migration lock for postgresql', () => {
    const migrationsDir = path.join(ROOT, 'prisma', 'migrations');
    const lockContent = fs.readFileSync(path.join(migrationsDir, 'migration_lock.toml'), 'utf8');
    expect(lockContent).toContain('provider = "postgresql"');

    const entries = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    expect(entries.length).toBeGreaterThanOrEqual(2);
    for (const dir of entries) {
      const sqlPath = path.join(migrationsDir, dir, 'migration.sql');
      expect(fs.existsSync(sqlPath)).toBe(true);
      expect(fs.readFileSync(sqlPath, 'utf8').trim().length).toBeGreaterThan(0);
    }
  });
});
