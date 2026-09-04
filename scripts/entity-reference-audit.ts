/**
 * Phase XX — Entity Reference Resolution Audit & Display Name Truth Verification
 * 
 * Verifies that:
 * 1. Database UUIDs, foreign keys, and internal IDs are NEVER displayed to end users.
 * 2. User display resolver converts UUID -> Full Name / Display Name.
 * 3. Role display resolver converts UUID -> Role Name.
 * 4. Department display resolver converts UUID -> Department Name.
 * 5. Customer display resolver converts UUID -> Customer / Company Name.
 * 6. Unassigned / orphan references return clean human-readable fallbacks, never raw UUIDs.
 * 7. Live database entities resolve without exposing raw primary/foreign keys.
 */

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
import { 
  resolveUserDisplay, 
  resolveRoleDisplay, 
  resolveDepartmentDisplay, 
  resolveCustomerDisplay, 
  resolveEntityDisplay,
  registerGlobalEntities,
  resolveGlobalEntity,
  isUuid,
  UUID_REGEX
} from '../src/lib/resolvers';

async function runEntityReferenceAudit() {
  console.log('========================================================================');
  console.log('🔍 RUNNING ENTITY REFERENCE RESOLUTION & DISPLAY NAME AUDIT');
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

  // --- 1. RESOLVER UNIT TESTS & UUID SANITIZATION ---
  console.log('--- 1. UNIT TESTS: RESOLVER UTILITY TRUTH & SANITIZATION ---');

  const mockUsers = [
    { id: '24bb2d4f-e2c3-40f4-be1d-c8169e8484a8', firstName: 'Shlok', lastName: 'Dubey', email: 'shlok@technophilesden.com' },
    { id: '7815b46e-0349-4cf2-b724-08a5ed7410e7', firstName: 'System', lastName: 'Administrator', email: 'admin@example.com' },
    { id: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', firstName: '', lastName: '', name: 'Sushant Kumar', email: 'sushant@example.com' },
    { id: 'f0e1d2c3-b4a5-6789-0123-456789abcdef', email: 'no_name_user@company.com' }
  ];

  const mockRoles = [
    { id: 'r1111111-2222-3333-4444-555555555555', name: 'Super Admin' },
    { id: 'r2222222-3333-4444-5555-666666666666', name: 'Sales Executive' }
  ];

  const mockDepartments = [
    { id: 'd1111111-2222-3333-4444-555555555555', name: 'Executive Leadership' },
    { id: 'd2222222-3333-4444-5555-666666666666', name: 'Direct Sales' }
  ];

  const mockCustomers = [
    { id: 'c1111111-2222-3333-4444-555555555555', name: 'Acme Global Industries', companyName: 'Acme Corp' },
    { id: 'c2222222-3333-4444-5555-666666666666', contactPerson: 'Johnathan Miller', name: '' }
  ];

  // Register in global cache
  registerGlobalEntities(mockUsers, 'user');
  registerGlobalEntities(mockRoles, 'role');
  registerGlobalEntities(mockDepartments, 'department');
  registerGlobalEntities(mockCustomers, 'customer');

  // Test Advisor / User Resolution
  const user1 = resolveUserDisplay('24bb2d4f-e2c3-40f4-be1d-c8169e8484a8', mockUsers);
  assert(user1 === 'Shlok Dubey', 'Core Sales Advisor UUID resolves to "Shlok Dubey"', `Received: ${user1}`);

  const user2 = resolveUserDisplay('7815b46e-0349-4cf2-b724-08a5ed7410e7', mockUsers);
  assert(user2 === 'System Administrator', 'Admin UUID resolves to "System Administrator"', `Received: ${user2}`);

  const user3 = resolveUserDisplay('a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', mockUsers);
  assert(user3 === 'Sushant Kumar', 'Reporting Manager UUID resolves to "Sushant Kumar"', `Received: ${user3}`);

  const user4 = resolveUserDisplay('f0e1d2c3-b4a5-6789-0123-456789abcdef', mockUsers);
  assert(user4 === 'no_name_user@company.com', 'Fallback to user email when names empty', `Received: ${user4}`);

  // Test Role Resolution
  const role1 = resolveRoleDisplay('r1111111-2222-3333-4444-555555555555', mockRoles);
  assert(role1 === 'Super Admin', 'Role UUID resolves to "Super Admin"', `Received: ${role1}`);

  // Test Department Resolution
  const dept1 = resolveDepartmentDisplay('d2222222-3333-4444-5555-666666666666', mockDepartments);
  assert(dept1 === 'Direct Sales', 'Department UUID resolves to "Direct Sales"', `Received: ${dept1}`);

  // Test Customer Resolution
  const cust1 = resolveCustomerDisplay('c1111111-2222-3333-4444-555555555555', mockCustomers);
  assert(cust1 === 'Acme Global Industries', 'Customer UUID resolves to "Acme Global Industries"', `Received: ${cust1}`);

  // --- 2. ORPHAN & UNKNOWN REFERENCE PROTECTION ---
  console.log('\n--- 2. ORPHAN & UNASSIGNED REFERENCE PROTECTION ---');

  const orphanUuid = '99999999-9999-9999-9999-999999999999';
  
  const orphanUser = resolveUserDisplay(orphanUuid, [], 'Unassigned');
  assert(!isUuid(orphanUser) && orphanUser !== orphanUuid, 'Orphan User UUID never leaks raw UUID', `Received: ${orphanUser}`);

  const orphanRole = resolveRoleDisplay(orphanUuid, [], 'No Role');
  assert(!isUuid(orphanRole) && orphanRole !== orphanUuid, 'Orphan Role UUID never leaks raw UUID', `Received: ${orphanRole}`);

  const orphanDept = resolveDepartmentDisplay(orphanUuid, [], 'General / No Department');
  assert(!isUuid(orphanDept) && orphanDept !== orphanUuid, 'Orphan Department UUID never leaks raw UUID', `Received: ${orphanDept}`);

  const orphanCustomer = resolveCustomerDisplay(orphanUuid, [], 'No Customer');
  assert(!isUuid(orphanCustomer) && orphanCustomer !== orphanUuid, 'Orphan Customer UUID never leaks raw UUID', `Received: ${orphanCustomer}`);

  // Falsy / empty values
  assert(resolveUserDisplay(null, mockUsers) === 'Unassigned', 'Null user ID returns "Unassigned"');
  assert(resolveUserDisplay('', mockUsers) === 'Unassigned', 'Empty string user ID returns "Unassigned"');
  assert(resolveUserDisplay('none', mockUsers) === 'Unassigned', '"none" returns "Unassigned"');
  assert(resolveUserDisplay('unassigned', mockUsers) === 'Unassigned', '"unassigned" returns "Unassigned"');

  // --- 3. LIVE POSTGRESQL DATABASE ENTITY RESOLUTION AUDIT ---
  console.log('\n--- 3. LIVE POSTGRESQL DATABASE ENTITY RESOLUTION AUDIT ---');

  const dbUsers = await prisma.user.findMany({
    include: { roles: true, department: true }
  });
  console.log(`📊 Found ${dbUsers.length} live database users`);
  registerGlobalEntities(dbUsers, 'user');

  let dbUsersResolved = true;
  for (const u of dbUsers) {
    const resolved = resolveUserDisplay(u.id, dbUsers);
    if (isUuid(resolved) || !resolved || resolved === 'Unknown User') {
      dbUsersResolved = false;
      console.error(`  ❌ Failed to resolve DB user ID: ${u.id}`);
    }
  }
  assert(dbUsersResolved, `All ${dbUsers.length} PostgreSQL users resolve to human-readable names`);

  const dbLeads = await prisma.lead.findMany({
    take: 50,
    include: { assignedUser: true }
  });
  console.log(`📊 Found ${dbLeads.length} live database leads`);

  let dbLeadsResolved = true;
  for (const lead of dbLeads) {
    const displayName = lead.assignedUser 
      ? `${lead.assignedUser.firstName || ''} ${lead.assignedUser.lastName || ''}`.trim() || lead.assignedUser.email 
      : resolveUserDisplay(lead.assignedUserId, dbUsers, 'Unassigned');

    if (isUuid(displayName)) {
      dbLeadsResolved = false;
      console.error(`  ❌ Lead ${lead.id} rendered raw UUID for assignee: ${displayName}`);
    }
  }
  assert(dbLeadsResolved, `All ${dbLeads.length} lead assignees resolve to human-readable names (zero raw UUIDs)`);

  // --- 4. GLOBAL REGISTRY FALLBACK AUDIT ---
  console.log('\n--- 4. GLOBAL REGISTRY FALLBACK AUDIT ---');
  
  const testId = dbUsers[0]?.id;
  if (testId) {
    const globalLookup = resolveGlobalEntity(testId);
    assert(!!globalLookup && !isUuid(globalLookup), `Global registry resolves ${testId} -> "${globalLookup}"`);
  }

  console.log('\n========================================================================');
  console.log(`🏁 AUDIT COMPLETED: ${passed}/${passed + failed} CHECKS PASSED (${Math.round((passed / (passed + failed)) * 100)}%)`);
  console.log('========================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runEntityReferenceAudit().catch(err => {
  console.error('Fatal audit failure:', err);
  process.exit(1);
});
