/**
 * Self-check: every permission name referenced by the UI guards or the route guards
 * must exist in the catalog, otherwise that screen/endpoint is unreachable for
 * everyone except a Super Admin and no admin can ever grant it.
 *
 * Run with:  npx tsx backend/src/permissions/check-permissions.ts
 */
import assert from 'node:assert';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { PERMISSION_NAMES, ROLE_PRESETS, SUPER_ROLES } from './index.js';

const ROOT = path.resolve(import.meta.dirname, '../../..');

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap(entry => {
    const full = path.join(dir, entry);
    if (entry === 'node_modules' || entry.startsWith('.')) return [];
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

/** Anything shaped like `word.word` inside a guard call or a required= prop. */
const GUARD_CALL = /(?:checkPermissions|checkAnyPermission|canAccess|hasPermission|\bcan)\(\s*(\[[^\]]*\]|'[^']*'|"[^"]*")/g;
const REQUIRED_PROP = /required=(?:\{(\[[^\]]*\]|"[^"]*")\}|"([^"]*)")/g;
const REQUIRED_MENU = /requiredPermissions?:\s*(\[[^\]]*\]|"[^"]*")/g;

const namesIn = (blob: string) => [...blob.matchAll(/['"]([a-z0-9_-]+(?:\.[a-z0-9_-]+)+)['"]/g)].map(m => m[1]);

function collect(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  const files = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'backend/src'))]
    .filter(f => /\.(ts|tsx)$/.test(f) && !f.includes('permissions/index') && !f.includes('check-permissions'));

  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const re of [GUARD_CALL, REQUIRED_PROP, REQUIRED_MENU]) {
      for (const m of text.matchAll(re)) {
        for (const name of namesIn(m[1] ?? m[2] ?? '')) {
          found.set(name, [...(found.get(name) ?? []), path.relative(ROOT, file)]);
        }
      }
    }
  }
  return found;
}

const catalog = new Set(PERMISSION_NAMES);
const referenced = collect();

const unknown = [...referenced].filter(([name]) => !catalog.has(name));
assert.deepStrictEqual(
  unknown.map(([name, files]) => `${name}  (used in ${[...new Set(files)].join(', ')})`),
  [],
  'Guards reference permissions that are not in the catalog'
);

// Every preset must reference real permissions.
for (const [role, preset] of Object.entries(ROLE_PRESETS)) {
  const bad = preset.permissions.filter(p => !catalog.has(p));
  assert.deepStrictEqual(bad, [], `Role preset "${role}" lists unknown permissions`);
}

// The catalog must not contain duplicates, and super roles must own everything.
assert.strictEqual(catalog.size, PERMISSION_NAMES.length, 'Duplicate permission names in the catalog');
for (const role of SUPER_ROLES) {
  assert.strictEqual(
    ROLE_PRESETS[role].permissions.length,
    PERMISSION_NAMES.length,
    `Super role "${role}" must be seeded with every permission`
  );
}

// A permission in the catalog that nothing guards is dead weight — warn, don't fail,
// because some are only used through the role editor.
const unused = PERMISSION_NAMES.filter(p => !referenced.has(p));
if (unused.length) console.warn(`⚠ ${unused.length} catalog permissions are not referenced by any guard:\n  ${unused.join('\n  ')}`);

console.log(`✅ ${referenced.size} referenced permissions all exist in a catalog of ${catalog.size}.`);
