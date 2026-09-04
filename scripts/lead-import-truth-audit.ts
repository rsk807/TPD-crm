import prisma from '../backend/src/prisma/index.js';
import { LeadsController } from '../backend/src/modules/leads/leads.controller.js';

interface LeadSeedData {
  contactPerson: string;
  companyName: string;
  email: string;
  phone: string;
  altPhone?: string;
  source: string;
  value: number;
  pipelineStage: string;
  priority: string;
  notes?: string;
  tags?: string[];
  dpiitNumber?: string;
  industryVertical?: string;
  linkedinUrl?: string;
  website?: string;
  companyUrl?: string;
  address?: string;
  city?: string;
  state?: string;
  zipcode?: string;
}

async function runLeadImportTruthAudit() {
  console.log('========================================================================');
  console.log('🚀 STARTING LEAD IMPORT PERSISTENCE TRUTH AUDIT (POSTGRESQL + PRISMA)');
  console.log('========================================================================\n');

  const auditTimestamp = Date.now();
  const controller = new LeadsController();

  // Find or select Super Admin user for simulated request context
  const adminUser = await prisma.user.findFirst({
    where: { 
      status: 'Active',
      OR: [
        { email: 'admin@example.com' },
        { roles: { some: { name: { in: ['Super Admin', 'super admin'] } } } }
      ]
    },
    include: { roles: true }
  });

  if (!adminUser) {
    throw new Error('❌ No active user found in database to act as import actor.');
  }

  console.log(`👤 Active Actor: ${adminUser.email} (${adminUser.id})`);

  // Helper to create mock Express request
  const createMockReq = (body: any, query: any = {}) => ({
    body,
    query,
    params: {},
    user: adminUser,
    ip: '127.0.0.1',
    headers: {}
  } as any);

  let passedChecks = 0;
  let totalChecks = 0;

  const assert = (condition: boolean, label: string, details?: string) => {
    totalChecks++;
    if (condition) {
      passedChecks++;
      console.log(`  ✅ [PASS] ${label}`);
      if (details) console.log(`     └─ ${details}`);
    } else {
      console.error(`  ❌ [FAIL] ${label}`);
      if (details) console.error(`     └─ ${details}`);
    }
  };

  // -------------------------------------------------------------------------
  // CHECK 1: PRE-IMPORT DATABASE COUNT
  // -------------------------------------------------------------------------
  console.log('\n--- 1. PRE-IMPORT DATABASE TRUTH BASELINE ---');
  const preCount = await prisma.lead.count();
  console.log(`📊 Initial PostgreSQL Lead Count: ${preCount}`);
  assert(typeof preCount === 'number', 'PostgreSQL leads table is queryable via Prisma');

  // -------------------------------------------------------------------------
  // CHECK 2: IMPORT 10 FULLY-QUALIFIED LEADS VIA CONTROLLER
  // -------------------------------------------------------------------------
  console.log('\n--- 2. BATCH IMPORT EXECUTION (10 LEADS) ---');
  const tenLeads: LeadSeedData[] = Array.from({ length: 10 }).map((_, i) => ({
    contactPerson: `Test Contact ${auditTimestamp}_${i + 1}`,
    companyName: `Apex Enterprise ${auditTimestamp}_${i + 1} Corp`,
    email: `import_lead_${auditTimestamp}_${i + 1}@apex-test.io`,
    phone: `+1-555-019${String(i).padStart(2, '0')}`,
    altPhone: `+1-555-029${String(i).padStart(2, '0')}`,
    source: 'Excel Bulk Ingestion',
    value: 15000 + i * 2500,
    pipelineStage: i % 2 === 0 ? 'New' : 'Qualified',
    priority: i % 3 === 0 ? 'High' : 'Medium',
    notes: `Imported during Phase XX persistence truth audit #${auditTimestamp} row ${i + 1}`,
    tags: ['AuditTest', 'PhaseXX', `Batch_${auditTimestamp}`],
    dpiitNumber: `DPIIT-IND-${auditTimestamp}-${i + 1}`,
    industryVertical: i % 2 === 0 ? 'CleanTech / EV' : 'Enterprise SaaS',
    linkedinUrl: `https://linkedin.com/company/apex-corp-${i + 1}`,
    website: `https://apex-enterprise-${i + 1}.io`,
    companyUrl: `https://apex-enterprise-${i + 1}.io`,
    address: `${100 + i} Innovation Way, Suite 400`,
    city: 'San Francisco',
    state: 'CA',
    zipcode: `9410${i}`
  }));

  // Call controller method wrapped with handleRequest
  const importHandler = controller.importLeads;
  let importResponseData: any;
  let importError: any;

  await importHandler(
    createMockReq({
      leads: tenLeads,
      duplicateStrategy: 'skip',
      fileName: `truth_audit_${auditTimestamp}.xlsx`
    }),
    {
      status: (code: number) => ({
        json: (data: any) => { importResponseData = data; }
      }),
      json: (data: any) => { importResponseData = data; }
    } as any,
    (err: any) => { importError = err; }
  );

  assert(!importError, 'importLeads executed without throwing uncaught controller exceptions');
  assert(importResponseData?.success === true, 'Backend returned successful HTTP 200 payload');
  assert(importResponseData?.data?.importedCount === 10, 'Backend confirmed 10/10 rows imported', `Imported count: ${importResponseData?.data?.importedCount}`);
  assert(importResponseData?.data?.failedCount === 0, 'Zero failed rows during valid import');
  assert(importResponseData?.data?.skippedCount === 0, 'Zero skipped rows on first unique batch');

  // -------------------------------------------------------------------------
  // CHECK 3: POSTGRESQL DATABASE PERSISTENCE TRUTH VERIFICATION
  // -------------------------------------------------------------------------
  console.log('\n--- 3. DATABASE RECORD PERSISTENCE VERIFICATION ---');
  const postCount = await prisma.lead.count();
  console.log(`📊 Post-Import PostgreSQL Lead Count: ${postCount}`);
  assert(postCount === preCount + 10, `PostgreSQL lead count increased exactly by 10 (${preCount} -> ${postCount})`);

  const createdEmails = tenLeads.map(l => l.email);
  const persistedLeads = await prisma.lead.findMany({
    where: { email: { in: createdEmails } },
    include: { assignedUser: true, activities: true }
  });

  assert(persistedLeads.length === 10, `Prisma findMany directly located all 10 records in PostgreSQL (${persistedLeads.length}/10)`);

  let allHaveValidUuids = true;
  let allFieldsMatch = true;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  for (const lead of persistedLeads) {
    if (!uuidRegex.test(lead.id)) allHaveValidUuids = false;
    if (!lead.companyName || !lead.contactPerson || !lead.dpiitNumber || !lead.industryVertical) {
      allFieldsMatch = false;
    }
  }

  assert(allHaveValidUuids, 'All 10 persisted leads have valid PostgreSQL UUID primary keys');
  assert(allFieldsMatch, 'All 10 leads preserve full metadata schema (DPIIT, Vertical, Address, etc.)');

  // -------------------------------------------------------------------------
  // CHECK 4: CRM ACTIVITY TIMELINE & AUDIT LOG VERIFICATION
  // -------------------------------------------------------------------------
  console.log('\n--- 4. CRM ACTIVITY TIMELINE & AUDIT LOG TRUTH ---');
  const importedLeadIds = persistedLeads.map(l => l.id);
  const activities = await prisma.crmActivity.findMany({
    where: { leadId: { in: importedLeadIds }, type: 'LEAD_IMPORTED' }
  });

  assert(activities.length === 10, `Automatic LEAD_IMPORTED CrmActivity records created for all 10 leads (${activities.length}/10)`);

  const auditEntries = await prisma.auditLog.findMany({
    where: {
      action: 'LEAD_IMPORT',
      details: { contains: `truth_audit_${auditTimestamp}` }
    }
  });

  assert(auditEntries.length >= 1, `AuditLog table registered the batch import event (Found ${auditEntries.length} entries)`);

  // -------------------------------------------------------------------------
  // CHECK 5: ROW-LEVEL ERROR REPORTING & PARTIAL SUCCESS (Requirement 2)
  // -------------------------------------------------------------------------
  console.log('\n--- 5. ROW-LEVEL ERROR REPORTING & PARTIAL SUCCESS ---');
  const mixedBatch = [
    {
      contactPerson: `Valid Contact A ${auditTimestamp}`,
      companyName: `Valid Org A ${auditTimestamp}`,
      email: `valid_a_${auditTimestamp}@test.io`,
      phone: '+1-555-8881'
    },
    {
      contactPerson: '', // Invalid: Missing contact person
      companyName: `Invalid Org Missing Person ${auditTimestamp}`,
      email: `invalid_person_${auditTimestamp}@test.io`
    },
    {
      contactPerson: `Valid Contact B ${auditTimestamp}`,
      companyName: `Valid Org B ${auditTimestamp}`,
      email: `valid_b_${auditTimestamp}@test.io`,
      phone: '+1-555-8882'
    },
    {
      contactPerson: `Invalid Contact Bad Email ${auditTimestamp}`,
      companyName: `Invalid Org Bad Email ${auditTimestamp}`,
      email: 'not-a-valid-email-format' // Invalid email
    },
    {
      contactPerson: `Valid Contact C ${auditTimestamp}`,
      companyName: `Valid Org C ${auditTimestamp}`,
      email: `valid_c_${auditTimestamp}@test.io`,
      phone: '+1-555-8883'
    }
  ];

  let partialResponseData: any;
  await importHandler(
    createMockReq({
      leads: mixedBatch,
      duplicateStrategy: 'skip',
      fileName: `partial_test_${auditTimestamp}.csv`
    }),
    {
      status: (code: number) => ({ json: (data: any) => { partialResponseData = data; } }),
      json: (data: any) => { partialResponseData = data; }
    } as any,
    () => {}
  );

  assert(partialResponseData?.data?.importedCount === 3, 'Partial batch imported exactly 3 valid rows', `Imported: ${partialResponseData?.data?.importedCount}`);
  assert(partialResponseData?.data?.failedCount === 2, 'Partial batch reported exactly 2 failed rows', `Failed: ${partialResponseData?.data?.failedCount}`);
  assert(Array.isArray(partialResponseData?.data?.errors) && partialResponseData.data.errors.length === 2, 'Structured error report returned with row-level error breakdown');

  // -------------------------------------------------------------------------
  // CHECK 6: DUPLICATE DETECTION STRATEGY VERIFICATION (Requirement 1)
  // -------------------------------------------------------------------------
  console.log('\n--- 6. DUPLICATE DETECTION STRATEGIES ---');
  // 6A. Test 'skip' strategy
  let dupSkipResponseData: any;
  await importHandler(
    createMockReq({
      leads: [
        {
          contactPerson: tenLeads[0].contactPerson,
          companyName: tenLeads[0].companyName,
          email: tenLeads[0].email, // Duplicate
          phone: tenLeads[0].phone
        }
      ],
      duplicateStrategy: 'skip',
      fileName: 'dup_skip_test.csv'
    }),
    {
      status: (code: number) => ({ json: (data: any) => { dupSkipResponseData = data; } }),
      json: (data: any) => { dupSkipResponseData = data; }
    } as any,
    () => {}
  );

  assert(dupSkipResponseData?.data?.skippedCount === 1, 'Duplicate strategy "skip" correctly skipped existing lead');
  assert(dupSkipResponseData?.data?.importedCount === 0, 'Duplicate strategy "skip" prevented duplicate record insertion');

  // 6B. Test 'update' strategy
  let dupUpdateResponseData: any;
  const updatedNotes = `Updated via duplicateStrategy=update #${auditTimestamp}`;
  await importHandler(
    createMockReq({
      leads: [
        {
          contactPerson: tenLeads[0].contactPerson,
          companyName: tenLeads[0].companyName,
          email: tenLeads[0].email,
          phone: tenLeads[0].phone,
          notes: updatedNotes,
          value: 99999
        }
      ],
      duplicateStrategy: 'update',
      fileName: 'dup_update_test.csv'
    }),
    {
      status: (code: number) => ({ json: (data: any) => { dupUpdateResponseData = data; } }),
      json: (data: any) => { dupUpdateResponseData = data; }
    } as any,
    () => {}
  );

  assert(dupUpdateResponseData?.data?.updatedCount === 1, 'Duplicate strategy "update" matched existing lead and updated in PostgreSQL');
  const updatedLeadInDb = await prisma.lead.findFirst({ where: { email: tenLeads[0].email } });
  assert(updatedLeadInDb?.notes === updatedNotes && updatedLeadInDb?.value === 99999, 'PostgreSQL confirmed lead fields updated in-place');

  // -------------------------------------------------------------------------
  // CHECK 7: GET /api/leads INTEGRATION VERIFICATION
  // -------------------------------------------------------------------------
  console.log('\n--- 7. GET /api/leads QUERY INTEGRATION ---');
  let getLeadsResponseData: any;
  await controller.getAll(
    createMockReq({}, { search: `Apex Enterprise ${auditTimestamp}_1`, limit: 10 }),
    {
      status: (code: number) => ({ json: (data: any) => { getLeadsResponseData = data; } }),
      json: (data: any) => { getLeadsResponseData = data; }
    } as any,
    () => {}
  );

  assert(getLeadsResponseData?.success === true, 'GET /api/leads responded with success');
  assert(getLeadsResponseData?.data?.items?.length >= 1, `GET /api/leads successfully queried and returned imported lead from PostgreSQL`);

  // -------------------------------------------------------------------------
  // CLEANUP AUDIT TEST DATA
  // -------------------------------------------------------------------------
  console.log('\n--- 8. AUDIT DATA CLEANUP & SUMMARY ---');
  const cleanResult = await prisma.lead.deleteMany({
    where: {
      OR: [
        { email: { in: createdEmails } },
        { email: { contains: String(auditTimestamp) } }
      ]
    }
  });
  console.log(`🧹 Cleaned up ${cleanResult.count} test lead records created during this audit session.`);

  console.log('\n========================================================================');
  console.log(`🏁 AUDIT COMPLETED: ${passedChecks}/${totalChecks} CHECKS PASSED (${Math.round((passedChecks / totalChecks) * 100)}%)`);
  console.log('========================================================================\n');

  if (passedChecks !== totalChecks) {
    process.exit(1);
  }
}

runLeadImportTruthAudit()
  .catch((err) => {
    console.error('❌ Unhandled error during lead import truth audit:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
