import { describe, expect, test } from 'bun:test';
import {
  REJECTED_SECRETS,
  validateStartupConfig,
} from '../../backend/src/services/config-validator.service.js';
import { buildCsv, sanitizeCsvCell } from '../../backend/src/utils/csv.js';
import { formatCsvContent, sanitizeCsvCell as sanitizeClientCsvCell } from '../../src/lib/spreadsheet.js';
import {
  composeScopedWhere,
  hasExactAdminRole,
  isUnrestrictedScope,
} from '../../backend/src/utils/auth-helper.js';
import { isAdminRole, isSuperRole } from '../../backend/src/permissions/index.js';

describe('Startup config security validation', () => {
  const validProdEnv = {
    NODE_ENV: 'production',
    JWT_SECRET: '9f8e7d6c5b4a39281716151413121110ffeeddccbbaa99887766554433221100',
    DATABASE_URL: 'postgresql://crm_app:strong_pw@db.internal:5432/tpd_crm?sslmode=require',
    ALLOWED_ORIGINS: 'https://crm.technophilesden.com',
  };

  test('accepts strong production configuration', () => {
    const result = validateStartupConfig(validProdEnv);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test('rejects missing, short, and known weak JWT_SECRET values in production', () => {
    expect(validateStartupConfig({ ...validProdEnv, JWT_SECRET: '' }).valid).toBe(false);
    expect(validateStartupConfig({ ...validProdEnv, JWT_SECRET: 'too-short-secret' }).valid).toBe(false);

    for (const weak of REJECTED_SECRETS) {
      const padded = weak.padEnd(32, '_');
      const shortCheck = validateStartupConfig({ ...validProdEnv, JWT_SECRET: weak });
      expect(shortCheck.valid).toBe(false);
      // Verify the secret itself is never echoed back in error output
      expect(shortCheck.errors.join(' ')).not.toContain(weak === 'secret' ? '___' : padded);
    }

    const withPlaceholder = validateStartupConfig({
      ...validProdEnv,
      JWT_SECRET: 'replace_with_a_64_character_hex_secret_for_production_usage_only',
    });
    expect(withPlaceholder.valid).toBe(false);
  });

  test('rejects wildcard or missing ALLOWED_ORIGINS and unsafe runtime flags in production', () => {
    expect(validateStartupConfig({ ...validProdEnv, ALLOWED_ORIGINS: '' }).valid).toBe(false);
    expect(validateStartupConfig({ ...validProdEnv, ALLOWED_ORIGINS: '*' }).valid).toBe(false);
    expect(validateStartupConfig({ ...validProdEnv, ALLOW_RUNTIME_DB_PUSH: 'true' }).valid).toBe(false);
    expect(validateStartupConfig({ ...validProdEnv, EXPOSE_DETAILED_HEALTH: 'true' }).valid).toBe(false);
    expect(validateStartupConfig({ ...validProdEnv, DATABASE_URL: '' }).valid).toBe(false);
  });

  test('never leaks secret values inside validation error messages', () => {
    const leakedCandidate = 'SuperSecretProductionKeyDoNotPrint12';
    const result = validateStartupConfig({
      ...validProdEnv,
      JWT_SECRET: 'replace_with_' + leakedCandidate,
    });
    expect(result.valid).toBe(false);
    expect(result.errors.join('\n')).not.toContain(leakedCandidate);
  });
});

describe('CSV formula injection neutralization', () => {
  test('prefixes dangerous formula starters on both backend and client CSV helpers', () => {
    const dangerousPayloads = [
      '=CMD("calc")',
      '+SUM(A1:A2)',
      '-1+1',
      '@SUM(1,2)',
      '\t=HYPERLINK("http://evil.example")',
      ' =2+2',
    ];

    for (const payload of dangerousPayloads) {
      const serverCell = sanitizeCsvCell(payload);
      const clientCell = sanitizeClientCsvCell(payload);
      expect(serverCell.startsWith('"\'')).toBe(true);
      expect(clientCell.startsWith('"\'')).toBe(true);
    }

    const csv = buildCsv(['Name', 'Note'], [['Alice', '=1+1'], ['Bob "B"', 'Line1\nLine2']]);
    expect(csv).toContain('"\'=1+1"');
    expect(csv).toContain('"Bob ""B"""');
    expect(csv).toContain('"Line1 Line2"');

    const clientCsv = formatCsvContent(['Name', 'Formula'], [['Eve', '+cmd']]);
    expect(clientCsv.startsWith('\uFEFF')).toBe(true);
    expect(clientCsv).toContain('"\'+cmd"');
  });
});

describe('Role checks and scoped query composition (.includes("admin") trap prevention)', () => {
  test('only exact Admin / Super Admin / SuperAdmin roles count as administrative', () => {
    expect(hasExactAdminRole(['Super Admin'])).toBe(true);
    expect(hasExactAdminRole(['Admin'])).toBe(true);
    expect(hasExactAdminRole([{ name: 'superadmin' }])).toBe(true);

    // Substring roles MUST NOT be granted admin bypasses
    expect(hasExactAdminRole(['Administrator Assistant'])).toBe(false);
    expect(hasExactAdminRole(['Subadmin'])).toBe(false);
    expect(hasExactAdminRole(['Support Admin Trainee'])).toBe(false);
    expect(hasExactAdminRole(['Customer Admin'])).toBe(false);

    expect(isAdminRole(['Subadmin'])).toBe(false);
    expect(isSuperRole(['Admin'])).toBe(false);
    expect(isSuperRole(['Super Admin'])).toBe(true);
  });

  test('composeScopedWhere preserves ownership filter even when search OR clause is present', () => {
    const scope = { OR: [{ assignedToId: 'u1' }, { createdById: 'u1' }] };
    const search = { OR: [{ title: { contains: 'Acme' } }, { email: { contains: 'acme' } }] };

    expect(isUnrestrictedScope({})).toBe(true);
    expect(isUnrestrictedScope(scope)).toBe(false);

    const combined = composeScopedWhere(scope, search);
    expect(combined).toEqual({
      AND: [scope, search],
    });
    expect(composeScopedWhere({}, search)).toEqual(search);
  });
});
