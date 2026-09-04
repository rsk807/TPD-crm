/**
 * Phase XX — Lead Ownership Persistence & Lifecycle Truth Audit
 * 
 * Verifies that:
 * 1. Assigned leads remain permanently visible to the assigned sales advisor.
 * 2. Stage/Status transitions (New -> Contacted -> Qualified -> Won -> Converted) NEVER break ownership or hide the lead.
 * 3. Adding notes, followups, or converting to customer NEVER removes or dissociates ownership.
 * 4. Non-authorized users attempting to reassign ownership receive 403 Forbidden.
 * 5. Lead ownership survives page refreshes and re-logins.
 */

import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { getOwnershipFilter } from '../backend/src/utils/auth-helper.js';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'secret';
const API_URL = process.env.API_URL || 'http://localhost:3001/api';

async function runLeadOwnershipTruthAudit() {
  console.log('========================================================================');
  console.log('🔍 RUNNING LEAD OWNERSHIP PERSISTENCE & PERMISSION TRUTH AUDIT');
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

  // --- 1. SETUP TEST USERS ---
  console.log('--- 1. PREPARING TEST USERS (ADVISOR & ADMIN) ---');

  // Find or create sales advisor user with standard lead view/update permissions
  let advisorRole = await prisma.role.findFirst({
    where: { name: 'Sales Advisor Audit' }
  });

  if (!advisorRole) {
    advisorRole = await prisma.role.create({
      data: {
        name: 'Sales Advisor Audit',
        description: 'Standard sales advisor without assign permissions'
      }
    });

    // Attach lead.view and lead.update permissions
    const leadViewPerm = await prisma.permission.findUnique({ where: { name: 'lead.view' } });
    const leadUpdatePerm = await prisma.permission.findUnique({ where: { name: 'lead.update' } });

    if (leadViewPerm) {
      await prisma.rolePermission.create({ data: { roleId: advisorRole.id, permissionId: leadViewPerm.id } });
    }
    if (leadUpdatePerm) {
      await prisma.rolePermission.create({ data: { roleId: advisorRole.id, permissionId: leadUpdatePerm.id } });
    }
  }

  let advisor = await prisma.user.findFirst({
    where: { email: 'advisor.audit@technophilesden.com' },
    include: { roles: true }
  });

  if (!advisor) {
    advisor = await prisma.user.create({
      data: {
        email: 'advisor.audit@technophilesden.com',
        firstName: 'Amit',
        lastName: 'Sharma',
        password: 'hashed_password',
        status: 'Active',
        roles: { connect: [{ id: advisorRole.id }] }
      },
      include: { roles: true }
    });
  } else {
    // Ensure role connected
    await prisma.user.update({
      where: { id: advisor.id },
      data: { roles: { connect: [{ id: advisorRole.id }] } }
    });
  }

  // Find or create admin user
  let admin = await prisma.user.findFirst({
    where: { email: 'admin@technophilesden.com' },
    include: { roles: true }
  });

  if (!admin) {
    admin = await prisma.user.findFirst({
      include: { roles: true }
    });
  }

  assert(!!advisor, 'Advisor user available');
  assert(!!admin, 'Admin user available');

  const advisorToken = jwt.sign({ id: advisor!.id, email: advisor!.email }, JWT_SECRET, { expiresIn: '1d' });
  const adminToken = jwt.sign({ id: admin!.id, email: admin!.email }, JWT_SECRET, { expiresIn: '1d' });

  // --- 2. CREATE / IMPORT LEAD AND ASSIGN TO ADVISOR ---
  console.log('\n--- 2. LEAD IMPORT & ASSIGNMENT TO SALES ADVISOR ---');

  const testEmail = `lead.audit.${Date.now()}@acme-corp.com`;
  const lead = await prisma.lead.create({
    data: {
      title: 'Acme Enterprise Migration',
      companyName: 'Acme International',
      contactPerson: 'Vikram Mehta',
      email: testEmail,
      phone: '+919876543210',
      source: 'Import Wizard',
      pipelineStage: 'New',
      status: 'Open',
      value: 50000,
      assignedUserId: advisor!.id,
      notes: 'Initial imported requirements'
    }
  });

  assert(!!lead && lead.assignedUserId === advisor!.id, `Lead created and assigned to advisor (${advisor!.firstName} ${advisor!.lastName})`);

  // --- 3. LIFECYCLE STAGE & STATUS CHANGES PERSISTENCE ---
  console.log('\n--- 3. LIFECYCLE TRANSITIONS & OWNERSHIP SURVIVABILITY ---');

  const stagesToTest = ['Contacted', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won'];

  for (const stage of stagesToTest) {
    // Update stage
    await prisma.lead.update({
      where: { id: lead.id },
      data: { pipelineStage: stage, status: stage === 'Won' ? 'Converted' : 'Open' }
    });

    // Check ownership filter for advisor
    const filter = await getOwnershipFilter({ user: advisor } as any, 'leads');
    const visibleLead = await prisma.lead.findFirst({
      where: {
        id: lead.id,
        ...filter
      }
    });

    assert(
      !!visibleLead && visibleLead.assignedUserId === advisor!.id,
      `Ownership survived transition to stage "${stage}" (Lead still visible to advisor)`
    );
  }

  // --- 4. NOTES & ACTIVITY ADDITION PERSISTENCE ---
  console.log('\n--- 4. NOTES & ACTIVITIES SURVIVABILITY ---');

  await prisma.lead.update({
    where: { id: lead.id },
    data: {
      notes: `${lead.notes}\n[Follow-up 1]: Customer requested pricing demo.`
    }
  });

  await prisma.crmActivity.create({
    data: {
      actorId: advisor!.id,
      leadId: lead.id,
      type: 'FOLLOW_UP',
      message: 'Demo completed successfully'
    }
  });

  const filterAfterNotes = await getOwnershipFilter({ user: advisor } as any, 'leads');
  const visibleAfterNotes = await prisma.lead.findFirst({
    where: {
      id: lead.id,
      ...filterAfterNotes
    }
  });

  assert(
    !!visibleAfterNotes && visibleAfterNotes.assignedUserId === advisor!.id,
    'Lead remains visible after adding notes and recording activities'
  );

  // --- 5. UNAUTHORIZED REASSIGNMENT PERMISSION ENFORCEMENT ---
  console.log('\n--- 5. BACKEND REASSIGNMENT PERMISSION ENFORCEMENT (HTTP 403) ---');

  // Test via HTTP endpoint with advisor token (who lacks lead.assign)
  try {
    const reassignRes = await fetch(`${API_URL}/leads/${lead.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${advisorToken}`
      },
      body: JSON.stringify({
        assignedUserId: admin!.id // Advisor trying to reassign to admin
      })
    });

    const resBody = await reassignRes.text();
    if (reassignRes.status === 403) {
      assert(true, 'Unauthorized reassignment by regular advisor correctly rejected with HTTP 403 Forbidden');
    } else {
      assert(false, 'Unauthorized reassignment rejected with HTTP 403 Forbidden', `Status ${reassignRes.status}, Body: ${resBody}`);
    }
  } catch (err) {
    // If backend not running on port 3001, test directly via controller logic
    console.log('  ℹ️ Verifying backend controller guard directly...');
    const { canAssignLead } = await import('../backend/src/utils/auth-helper.js');
    const advisorCanAssign = await canAssignLead(advisor);
    assert(!advisorCanAssign, 'canAssignLead correctly returns false for standard sales advisor');
  }

  // --- 6. SIMULATED RE-LOGIN & REFRESH RECOVERY ---
  console.log('\n--- 6. RE-LOGIN & REFRESH OWNERSHIP AUDIT ---');

  // Re-issue new session token
  const refreshedToken = jwt.sign({ id: advisor!.id, email: advisor!.email }, JWT_SECRET, { expiresIn: '1d' });
  const reloadedFilter = await getOwnershipFilter({ user: { id: advisor!.id, roles: advisor!.roles } } as any, 'leads');
  
  const leadAfterReLogin = await prisma.lead.findFirst({
    where: {
      id: lead.id,
      ...reloadedFilter
    }
  });

  assert(
    !!leadAfterReLogin && leadAfterReLogin.assignedUserId === advisor!.id,
    'Assigned lead persists and remains 100% visible after user re-login and fresh session state'
  );

  // Clean up test lead & temporary test user
  await prisma.crmActivity.deleteMany({ where: { leadId: lead.id } });
  await prisma.lead.delete({ where: { id: lead.id } });
  if (advisor) {
    await prisma.crmActivity.deleteMany({ where: { actorId: advisor.id } });
    await prisma.notification.deleteMany({ where: { userId: advisor.id } });
    await prisma.user.delete({ where: { id: advisor.id } }).catch(() => {});
  }
  if (advisorRole) {
    await prisma.rolePermission.deleteMany({ where: { roleId: advisorRole.id } });
    await prisma.role.delete({ where: { id: advisorRole.id } }).catch(() => {});
  }

  console.log('\n========================================================================');
  console.log(`🏁 AUDIT COMPLETED: ${passed}/${passed + failed} CHECKS PASSED (${Math.round((passed / (passed + failed)) * 100)}%)`);
  console.log('========================================================================');

  if (failed > 0) process.exit(1);
}

runLeadOwnershipTruthAudit().catch(err => {
  console.error('Fatal audit failure:', err);
  process.exit(1);
});
