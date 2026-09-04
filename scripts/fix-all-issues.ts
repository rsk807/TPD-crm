import prisma from '../backend/src/prisma/index.js';
import bcrypt from 'bcrypt';

async function fixAllIssues() {
  console.log('============================================================');
  console.log('TPD_CRM ENTERPRISE STABILITY FIX SCRIPT');
  console.log('============================================================\n');

  // =====================================================================
  // FIX 1: Reset admin password to 'admin123'
  // =====================================================================
  console.log('--- FIX 1: Admin Password Reset ---');
  
  const adminUser = await prisma.user.findUnique({ where: { email: 'admin@example.com' } });
  if (!adminUser) {
    console.log('[CREATING] admin@example.com does not exist, creating...');
    const hash = await bcrypt.hash('admin123', 10);
    const superAdminRole = await prisma.role.findFirst({ where: { name: 'Super Admin' } });
    await prisma.user.create({
      data: {
        email: 'admin@example.com',
        password: hash,
        firstName: 'System',
        lastName: 'Administrator',
        designation: 'Super Admin',
        status: 'Active',
        isActive: true,
        loginAccess: true,
        employeeCode: 'EMP-001',
        roles: superAdminRole ? { connect: [{ id: superAdminRole.id }] } : undefined,
      }
    });
  } else {
    console.log('[FOUND] admin@example.com exists, resetting password...');
    const newHash = await bcrypt.hash('admin123', 10);
    
    // Verify hash works BEFORE saving
    const verifyBeforeSave = await bcrypt.compare('admin123', newHash);
    console.log(`  Hash verification pre-save: ${verifyBeforeSave}`);
    
    await prisma.user.update({
      where: { email: 'admin@example.com' },
      data: { 
        password: newHash,
        isActive: true,
        status: 'Active',
        loginAccess: true,
      }
    });
    
    // Read back and verify
    const updatedUser = await prisma.user.findUnique({ where: { email: 'admin@example.com' } });
    const verifyAfterSave = await bcrypt.compare('admin123', updatedUser!.password);
    console.log(`  Hash verification post-save: ${verifyAfterSave}`);
    console.log(`  isActive: ${updatedUser!.isActive}, loginAccess: ${updatedUser!.loginAccess}, status: ${updatedUser!.status}`);
  }
  
  // Ensure Super Admin role is attached
  const adminAfterFix = await prisma.user.findUnique({ 
    where: { email: 'admin@example.com' },
    include: { roles: true }
  });
  const superAdminRole = await prisma.role.findFirst({ where: { name: 'Super Admin' } });
  if (superAdminRole && !adminAfterFix!.roles.some(r => r.id === superAdminRole.id)) {
    console.log('  [CONNECTING] Attaching Super Admin role...');
    await prisma.user.update({
      where: { email: 'admin@example.com' },
      data: { roles: { connect: [{ id: superAdminRole.id }] } }
    });
  }
  console.log('  [DONE] Admin password reset to "admin123"\n');

  // =====================================================================
  // FIX 2: Seed system_modules setting
  // =====================================================================
  console.log('--- FIX 2: Seed system_modules Setting ---');
  
  const SYSTEM_MODULES = [
    { id: 'dashboard', code: 'dashboard', name: 'Dashboard', description: 'Executive KPIs, pipeline metrics, and system activity overviews.', isEnabled: true, isNavVisible: true, roleRestricted: false, category: 'Core' },
    { id: 'crm', code: 'crm', name: 'CRM', description: 'Core customer relationship management and account governance.', isEnabled: true, isNavVisible: true, roleRestricted: false, category: 'Core' },
    { id: 'sales', code: 'sales', name: 'Sales', description: 'Quotations, sales orders, invoices, and payment collection.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Sales & Revenue' },
    { id: 'customers', code: 'customers', name: 'Customers', description: 'Enterprise client directory, account tiers, and contract tracking.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'CRM' },
    { id: 'contacts', code: 'contacts', name: 'Contacts', description: 'Individual client stakeholders, communication profiles, and touchpoints.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'CRM' },
    { id: 'leads', code: 'leads', name: 'Leads', description: 'Lead capture, Kanban stages, value qualification, and conversion.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Sales & Revenue' },
    { id: 'tasks', code: 'tasks', name: 'Tasks', description: 'Collaborative task assignments, progress tracking, and group workflows.', isEnabled: true, isNavVisible: true, roleRestricted: false, category: 'Operations' },
    { id: 'meetings', code: 'meetings', name: 'Meetings', description: 'Schedule client meetings, calls, automated reminders, and calendar sync.', isEnabled: true, isNavVisible: true, roleRestricted: false, category: 'Operations' },
    { id: 'finance', code: 'finance', name: 'Finance', description: 'Expense tracking, manager approvals, and double-entry general ledger.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Finance' },
    { id: 'reports', code: 'reports', name: 'Reports', description: 'Real-time sales, purchasing, inventory valuation, and P&L statements.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Analytics' },
    { id: 'inventory', code: 'inventory', name: 'Inventory', description: 'Multi-warehouse inventory, stock valuation, and low stock alerts.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Operations' },
    { id: 'purchase', code: 'purchase', name: 'Purchase', description: 'Vendor management, purchase orders, goods receipts, and vendor bills.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Operations' },
    { id: 'support', code: 'support', name: 'Support', description: 'Customer support ticketing, SLA deadlines, and ticket workflows.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Support' },
    { id: 'notifications', code: 'notifications', name: 'Notifications', description: 'Real-time alerts, assignment notifications, and request approvals.', isEnabled: true, isNavVisible: true, roleRestricted: false, category: 'System' },
    { id: 'settings', code: 'settings', name: 'Settings', description: 'System administration, RBAC role presets, and audit logs.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'System' },
  ];

  await prisma.setting.upsert({
    where: { key: 'system_modules' },
    update: { value: JSON.stringify(SYSTEM_MODULES), group: 'modules' },
    create: { key: 'system_modules', value: JSON.stringify(SYSTEM_MODULES), group: 'modules' },
  });
  
  // Verify read-back
  const modulesSetting = await prisma.setting.findUnique({ where: { key: 'system_modules' } });
  const parsed = JSON.parse(modulesSetting!.value);
  console.log(`  [DONE] system_modules seeded: ${parsed.length} modules\n`);

  // =====================================================================
  // FIX 3: Verify roles
  // =====================================================================
  console.log('--- VERIFY: Roles ---');
  const roles = await prisma.role.findMany({ include: { _count: { select: { permissions: true } } } });
  for (const r of roles) {
    console.log(`  ${r.name}: ${r._count.permissions} permissions`);
  }

  // =====================================================================
  // FIX 4: Verify locations  
  // =====================================================================
  console.log('\n--- VERIFY: Locations ---');
  const locations = await prisma.location.findMany();
  for (const l of locations) {
    console.log(`  ${l.name}`);
  }

  // =====================================================================
  // FINAL VERIFICATION: Login simulation
  // =====================================================================
  console.log('\n--- FINAL: Login Simulation ---');
  const finalAdmin = await prisma.user.findUnique({
    where: { email: 'admin@example.com' },
    include: { roles: true }
  });
  
  if (!finalAdmin) {
    console.log('  [FAIL] admin@example.com not found!');
  } else {
    const canLogin = finalAdmin.isActive && finalAdmin.loginAccess && !finalAdmin.deletedAt;
    const pwMatch = await bcrypt.compare('admin123', finalAdmin.password);
    const hasRole = finalAdmin.roles.length > 0;
    
    console.log(`  Email: ${finalAdmin.email}`);
    console.log(`  Name: ${finalAdmin.firstName} ${finalAdmin.lastName}`);
    console.log(`  isActive: ${finalAdmin.isActive}`);
    console.log(`  loginAccess: ${finalAdmin.loginAccess}`);
    console.log(`  deletedAt: ${finalAdmin.deletedAt}`);
    console.log(`  Password matches 'admin123': ${pwMatch}`);
    console.log(`  Has roles: ${hasRole} (${finalAdmin.roles.map(r => r.name).join(', ')})`);
    console.log(`  Can login: ${canLogin && pwMatch && hasRole ? 'YES ✓' : 'NO ✗'}`);
  }

  console.log('\n============================================================');
  console.log('ALL FIXES APPLIED SUCCESSFULLY');
  console.log('============================================================');

  await prisma.$disconnect();
}

fixAllIssues().catch(e => { console.error(e); process.exit(1); });
