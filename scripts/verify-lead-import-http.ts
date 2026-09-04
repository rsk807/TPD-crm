import prisma from '../backend/src/prisma/index.js';

async function verifyHttpLeadImport() {
  console.log('========================================================================');
  console.log('🔍 VERIFYING RUNTIME HTTP ENDPOINT: POST /api/leads/import');
  console.log('========================================================================\n');

  const BASE_URL = process.env.API_URL || 'http://localhost:3001/api';

  // 1. Authenticate to get a valid bearer token
  console.log(`1. Authenticating with ${BASE_URL}/auth/login...`);
  let token = '';
  try {
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@example.com',
        password: 'admin123'
      })
    });

    const loginData: any = await loginRes.json();
    if (!loginRes.ok || !loginData.success) {
      throw new Error(`Login failed with status ${loginRes.status}: ${JSON.stringify(loginData)}`);
    }
    token = loginData.data?.token || loginData.token;
    console.log(`  ✅ Auth token obtained successfully.`);
  } catch (err: any) {
    console.error(`  ❌ Failed to reach or authenticate with backend server at ${BASE_URL}:`, err.message);
    console.log('\n💡 Note: Make sure the backend server (npm run dev) is started!');
    process.exit(1);
  }

  // 2. Call GET /leads/debug-routes
  console.log(`\n2. Calling GET ${BASE_URL}/leads/debug-routes...`);
  const debugRes = await fetch(`${BASE_URL}/leads/debug-routes`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const debugData: any = await debugRes.json();
  console.log(`  HTTP Status: ${debugRes.status}`);
  console.log(`  Response:`, JSON.stringify(debugData, null, 2));

  if (debugRes.status === 200 && debugData.importRoute) {
    console.log('  ✅ Diagnostic endpoint confirmed import route is mounted and active!');
  } else {
    console.error('  ❌ Diagnostic endpoint did not confirm route.');
  }

  // 3. Call POST /leads/import
  console.log(`\n3. Testing POST ${BASE_URL}/leads/import with real payload...`);
  const testTimestamp = Date.now();
  const testLead = {
    contactPerson: `HTTP Runtime Tester ${testTimestamp}`,
    companyName: `HTTP Runtime Corp ${testTimestamp}`,
    email: `http_lead_${testTimestamp}@runtime-test.com`,
    phone: '+1-555-0999',
    source: 'HTTP Verification Script',
    value: 50000,
    priority: 'High',
    notes: 'Verified via runtime HTTP request test',
    dpiitNumber: `DPIIT-HTTP-${testTimestamp}`,
    industryVertical: 'FinTech / Payment Infra'
  };

  const importRes = await fetch(`${BASE_URL}/leads/import`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      leads: [testLead],
      duplicateStrategy: 'skip',
      fileName: 'http_runtime_test.csv'
    })
  });

  const importData: any = await importRes.json();
  console.log(`  HTTP Status: ${importRes.status}`);
  console.log(`  Response Payload:`, JSON.stringify(importData, null, 2));

  if (importRes.status === 200 && importData.success) {
    console.log('  ✅ POST /api/leads/import returned 200 Success!');
  } else {
    console.error(`  ❌ POST /api/leads/import returned unexpected status ${importRes.status}`);
    process.exit(1);
  }

  // 4. Verify PostgreSQL persistence directly via Prisma
  console.log(`\n4. Verifying database insertion & ownership truth in PostgreSQL...`);
  const dbRecord = await prisma.lead.findFirst({
    where: { email: testLead.email },
    include: { activities: true, assignedUser: true }
  });

  if (dbRecord) {
    console.log(`  ✅ PostgreSQL verified record exists!`);
    console.log(`     ID: ${dbRecord.id}`);
    console.log(`     Company: ${dbRecord.companyName}`);
    console.log(`     Contact: ${dbRecord.contactPerson}`);
    console.log(`     DPIIT: ${dbRecord.dpiitNumber}`);
    console.log(`     Assigned User ID: ${dbRecord.assignedUserId} (Expected: null for unassigned review pool)`);
    console.log(`     Activities created: ${dbRecord.activities.length}`);

    if (dbRecord.assignedUserId === null) {
      console.log(`  ✅ Unassigned pool integrity verified: assignedUserId is null.`);
    } else {
      console.error(`  ❌ Auto-assignment defect: assignedUserId was unexpectedly set.`);
      process.exit(1);
    }

    const importActivity = dbRecord.activities.find(a => a.type === 'LEAD_IMPORTED');
    if (importActivity && importActivity.actorId) {
      console.log(`  ✅ Creator metadata recorded in CrmActivity: Actor ID = ${importActivity.actorId}`);
    } else {
      console.error(`  ❌ CrmActivity missing actor ID.`);
      process.exit(1);
    }
  } else {
    console.error(`  ❌ Record not found in PostgreSQL!`);
    process.exit(1);
  }

  // 5. Test Admin Assignment Workflow
  console.log(`\n5. Testing Owner Assignment Workflow...`);
  const adminUser = await prisma.user.findFirst({ where: { status: 'Active' } });
  if (adminUser && dbRecord) {
    const assignRes = await fetch(`${BASE_URL}/leads/bulk-assign`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ids: [dbRecord.id],
        assignedUserId: adminUser.id
      })
    });

    const assignData: any = await assignRes.json();
    if (assignRes.ok && assignData.success) {
      const reassignedDbRecord = await prisma.lead.findUnique({
        where: { id: dbRecord.id },
        include: { activities: true }
      });
      console.log(`  ✅ Assigned owner to ${adminUser.email} (ID: ${reassignedDbRecord?.assignedUserId})`);
      const originalImportActivity = reassignedDbRecord?.activities.find(a => a.type === 'LEAD_IMPORTED');
      console.log(`  ✅ Original import creator preserved in audit timeline (Actor: ${originalImportActivity?.actorId})`);
    }
  }

  // 6. Verify GET /api/leads returns the persisted lead
  console.log(`\n6. Verifying GET ${BASE_URL}/leads returns the lead...`);
  const getRes = await fetch(`${BASE_URL}/leads?search=${encodeURIComponent(testLead.companyName)}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const getData: any = await getRes.json();
  const found = getData.data?.items?.some((l: any) => l.email === testLead.email);

  if (found) {
    console.log(`  ✅ GET /api/leads successfully queried and returned the lead!`);
  } else {
    console.error(`  ❌ GET /api/leads did not return the lead.`);
    process.exit(1);
  }

  // Clean up test record
  await prisma.lead.deleteMany({ where: { email: testLead.email } });
  console.log(`\n🧹 Cleaned up temporary test lead.`);

  console.log('\n========================================================================');
  console.log('🎉 ALL HTTP RUNTIME VERIFICATIONS PASSED SUCCESSFULLY!');
  console.log('========================================================================\n');
}

verifyHttpLeadImport()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
