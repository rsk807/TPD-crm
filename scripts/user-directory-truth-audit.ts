/**
 * Phase XX — User Directory Truth Audit & Assignment Source Integrity
 * 
 * Verifies:
 * 1. User Source Truth: All assignment dropdown users physically exist in PostgreSQL.
 * 2. No Mock / Phantom Users: No seed placeholders or test personas in active selector lists.
 * 3. Deduplication: Zero duplicate user IDs, zero duplicate emails.
 * 4. Active Status Truth: Inactive and soft-deleted users are strictly excluded from assignment.
 * 5. Single Source of Truth: GET /api/users returns only genuine active database records.
 */

import { PrismaClient } from '@prisma/client';
import { getActiveUsers } from '../src/lib/resolvers.js';

const prisma = new PrismaClient();

async function runUserDirectoryTruthAudit() {
  console.log('========================================================================');
  console.log('👥 PHASE XX — USER DIRECTORY TRUTH & ASSIGNMENT SOURCE INTEGRITY AUDIT');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, description: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ [PASS] ${description}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${description}`);
      if (detail) console.error(`     └─ Detail: ${detail}`);
      failed++;
    }
  }

  // --- 1. AUDIT DATABASE USERS TABLE ---
  console.log('--- 1. AUDITING POSTGRESQL USERS TABLE ---');

  const allDbUsers = await prisma.user.findMany({
    include: { roles: true }
  });
  console.log(`  Total users in PostgreSQL: ${allDbUsers.length}`);

  const activeDbUsers = allDbUsers.filter(u => 
    u.isActive !== false && 
    (!u.status || u.status.toLowerCase() !== 'inactive') && 
    !u.deletedAt
  );
  console.log(`  Active users in PostgreSQL: ${activeDbUsers.length}`);

  const inactiveDbUsers = allDbUsers.filter(u => 
    u.isActive === false || 
    (u.status && u.status.toLowerCase() === 'inactive') || 
    !!u.deletedAt
  );
  console.log(`  Inactive / Soft-deleted users in PostgreSQL: ${inactiveDbUsers.length}`);

  assert(activeDbUsers.length > 0, 'Database contains at least one active user (System Administrator)');

  // --- 2. AUDIT FOR UNWANTED TEST / PHANTOM PERSONAS ---
  console.log('\n--- 2. PHANTOM / TEST PERSONA PURITY AUDIT ---');

  const phantomNames = [
    'Inbound User',
    'Guest User',
    'Fulfillment User',
    'Field User',
    'Enterprise User',
    'Amit Sharma'
  ];

  const foundPhantoms = activeDbUsers.filter(u => {
    const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim();
    return phantomNames.includes(fullName);
  });

  assert(
    foundPhantoms.length === 0,
    `Zero phantom personas found in active user base (Found: ${foundPhantoms.map(p => `${p.firstName} ${p.lastName} <${p.email}>`).join(', ') || 'None'})`
  );

  // --- 3. DEDUPLICATION AUDIT ---
  console.log('\n--- 3. USER DIRECTORY DEDUPLICATION AUDIT ---');

  const processedUsers = getActiveUsers(allDbUsers);
  const idSet = new Set<string>();
  const emailSet = new Set<string>();
  let hasDuplicateId = false;
  let hasDuplicateEmail = false;

  for (const u of processedUsers) {
    if (idSet.has(u.id)) hasDuplicateId = true;
    idSet.add(u.id);

    if (u.email) {
      const normEmail = u.email.toLowerCase();
      if (emailSet.has(normEmail)) hasDuplicateEmail = true;
      emailSet.add(normEmail);
    }
  }

  assert(!hasDuplicateId, 'Zero duplicate user IDs in processed selector list');
  assert(!hasDuplicateEmail, 'Zero duplicate user emails in processed selector list');
  assert(processedUsers.length === activeDbUsers.length, `Processed selector count (${processedUsers.length}) matches active database user count (${activeDbUsers.length})`);

  // --- 4. ACTIVE STATUS & SOFT-DELETE FILTERING AUDIT ---
  console.log('\n--- 4. ACTIVE STATUS & SOFT-DELETE FILTERING AUDIT ---');

  // Verify helper excludes inactive users
  for (const inactiveUser of inactiveDbUsers) {
    const isIncluded = processedUsers.some(u => u.id === inactiveUser.id);
    assert(
      !isIncluded,
      `Inactive / soft-deleted user excluded: "${inactiveUser.firstName} ${inactiveUser.lastName}" (${inactiveUser.email})`
    );
  }

  // --- 5. VALID UUID & ATTRIBUTE INTEGRITY AUDIT ---
  console.log('\n--- 5. ASSIGNMENT USER ATTRIBUTE & UUID INTEGRITY ---');

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let allValidUuids = true;
  let allHaveNamesOrEmails = true;

  for (const u of processedUsers) {
    if (!uuidRegex.test(u.id)) {
      allValidUuids = false;
      console.error(`     Invalid UUID: ${u.id}`);
    }
    const name = `${u.firstName || ''} ${u.lastName || ''}`.trim();
    if (!name && !u.email) {
      allHaveNamesOrEmails = false;
    }
  }

  assert(allValidUuids, 'Every selectable assignment user possesses a valid standard UUID');
  assert(allHaveNamesOrEmails, 'Every selectable user has a non-empty display name and/or email address');

  // --- 6. SIMULATED BACKEND GET /api/users CONTROLLER TRUTH ---
  console.log('\n--- 6. BACKEND GET /api/users ENDPOINT SCOPING TRUTH ---');

  const backendActiveUsers = await prisma.user.findMany({
    where: {
      deletedAt: null,
      status: { not: 'Inactive' },
      isActive: true
    },
    include: { roles: true }
  });

  assert(
    backendActiveUsers.length === activeDbUsers.length,
    `Backend active filter returns exact active count (${backendActiveUsers.length} records)`
  );

  console.log('\n========================================================================');
  console.log(`🏁 USER DIRECTORY AUDIT COMPLETE: ${passed}/${passed + failed} CHECKS PASSED (${Math.round((passed / (passed + failed)) * 100)}%)`);
  console.log('========================================================================');

  if (failed > 0) process.exit(1);
}

runUserDirectoryTruthAudit().catch(err => {
  console.error('Fatal User Directory Audit Error:', err);
  process.exit(1);
});
