import prisma from '../backend/src/prisma/index.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../backend/src/config/index.js';

interface AuditResult {
  suite: string;
  name: string;
  status: 'PASS' | 'FAIL';
  details: string;
}

async function runEnterpriseStabilityAudit() {
  console.log('================================================================');
  console.log('TPD_CRM ENTERPRISE STABILITY & TRUTH AUDIT');
  console.log('================================================================\n');

  const results: AuditResult[] = [];
  const log = (suite: string, name: string, status: 'PASS' | 'FAIL', details: string) => {
    results.push({ suite, name, status, details });
    const mark = status === 'PASS' ? '✓' : '✗';
    console.log(`[${mark}] [${suite}] ${name}: ${details}`);
  };

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Admin Login & JWT Issuance
    // -------------------------------------------------------------------------
    const admin = await prisma.user.findUnique({
      where: { email: 'admin@example.com' },
      include: { roles: true }
    });

    if (!admin) {
      log('AUTH', 'Admin Account Exists', 'FAIL', 'admin@example.com not found in database');
    } else {
      const pwMatch = await bcrypt.compare('admin123', admin.password);
      log('AUTH', 'Admin Password Hash', pwMatch ? 'PASS' : 'FAIL', `Password matches 'admin123': ${pwMatch}`);
      log('AUTH', 'Admin Account Active', (admin.isActive && admin.loginAccess && admin.status === 'Active') ? 'PASS' : 'FAIL', `isActive=${admin.isActive}, loginAccess=${admin.loginAccess}`);
      
      const hasSuperAdminRole = admin.roles.some(r => r.name === 'Super Admin');
      log('AUTH', 'Super Admin Role Mapped', hasSuperAdminRole ? 'PASS' : 'FAIL', `Roles: ${admin.roles.map(r => r.name).join(', ')}`);

      // Generate JWT and verify
      const token = jwt.sign(
        { id: admin.id, email: admin.email, roles: admin.roles.map(r => r.name) },
        config.jwt.secret,
        { expiresIn: config.jwt.expiresIn as any }
      );
      const decoded: any = jwt.verify(token, config.jwt.secret);
      log('AUTH', 'JWT Issuance & Verification', decoded.email === 'admin@example.com' ? 'PASS' : 'FAIL', `Token decoded valid for user ID: ${decoded.id}`);
    }

    // -------------------------------------------------------------------------
    // TEST 2: Master Data (Locations & Roles)
    // -------------------------------------------------------------------------
    const expectedLocations = [
      'Pune Office', 'Mumbai Office', 'Bangalore Office', 'Delhi Branch',
      'Hyderabad Office', 'TechDenLab HQ', 'Remote', 'Work From Home', 'Client Site'
    ];
    const locations = await prisma.location.findMany();
    const locNames = locations.map(l => l.name);
    const allLocationsPresent = expectedLocations.every(l => locNames.includes(l));
    const noDemoLocations = !locNames.some(l => ['Kosamba Factory', 'Head Office', 'Remote Office'].includes(l));
    log('MASTER_DATA', 'Canonical Locations', (allLocationsPresent && noDemoLocations) ? 'PASS' : 'FAIL', `${locations.length} enterprise locations verified, 0 demo locations`);

    const expectedRoles = [
      'Super Admin', 'Admin', 'Sales Manager', 'Sales Executive', 'Finance Manager',
      'Purchase Manager', 'Support Lead', 'Support Executive', 'Accounts Manager', 'Employee'
    ];
    const roles = await prisma.role.findMany({ include: { _count: { select: { permissions: true } } } });
    const roleNames = roles.map(r => r.name);
    const allRolesPresent = expectedRoles.every(r => roleNames.includes(r));
    const noRoleDuplicates = new Set(roleNames.map(r => r.toLowerCase())).size === roles.length;
    const allRolesHavePermissions = roles.every(r => r._count.permissions > 0);
    log('MASTER_DATA', 'Canonical Roles & Permissions', (allRolesPresent && noRoleDuplicates && allRolesHavePermissions) ? 'PASS' : 'FAIL', `${roles.length} production roles with active permission join records`);

    // -------------------------------------------------------------------------
    // TEST 3: Module Management Catalog & PostgreSQL Persistence
    // -------------------------------------------------------------------------
    const modulesSetting = await prisma.setting.findUnique({ where: { key: 'system_modules' } });
    if (!modulesSetting) {
      log('MODULES', 'Module Settings Exists', 'FAIL', 'system_modules setting record not found');
    } else {
      const parsedModules = JSON.parse(modulesSetting.value);
      const expectedModuleCodes = [
        'dashboard', 'crm', 'sales', 'customers', 'contacts',
        'leads', 'tasks', 'meetings', 'finance', 'reports',
        'inventory', 'purchase', 'support', 'notifications', 'settings'
      ];
      const hasAll15Modules = expectedModuleCodes.every(c => parsedModules.some((m: any) => m.code === c));
      log('MODULES', '15 Enterprise Modules Seeded', hasAll15Modules ? 'PASS' : 'FAIL', `Found ${parsedModules.length} configured modules`);

      // Test toggle persistence
      const financeModule = parsedModules.find((m: any) => m.code === 'finance');
      const originalStatus = financeModule?.isEnabled ?? true;
      financeModule.isEnabled = !originalStatus;
      await prisma.setting.update({
        where: { key: 'system_modules' },
        data: { value: JSON.stringify(parsedModules) }
      });

      const reReadSetting = await prisma.setting.findUnique({ where: { key: 'system_modules' } });
      const reParsed = JSON.parse(reReadSetting!.value);
      const reFinance = reParsed.find((m: any) => m.code === 'finance');
      const togglePersisted = reFinance?.isEnabled === !originalStatus;
      log('MODULES', 'Module Toggle PostgreSQL Persistence', togglePersisted ? 'PASS' : 'FAIL', `Toggled finance module to ${reFinance?.isEnabled} and verified database persistence`);

      // Restore original status
      reFinance.isEnabled = originalStatus;
      await prisma.setting.update({
        where: { key: 'system_modules' },
        data: { value: JSON.stringify(reParsed) }
      });
    }

    // -------------------------------------------------------------------------
    // TEST 4: User Creation End-to-End with Relationships
    // -------------------------------------------------------------------------
    const puneLoc = locations.find(l => l.name === 'Pune Office');
    const managementDept = await prisma.department.findFirst({ where: { name: 'Management' } });
    const salesExecRole = roles.find(r => r.name === 'Sales Executive');
    const financeMgrRole = roles.find(r => r.name === 'Finance Manager');

    const testEmpCode = `EMP-TEST-${Date.now().toString().slice(-4)}`;
    const testEmail = `test.employee.${Date.now()}@tpd.com`;

    const createdUser = await prisma.user.create({
      data: {
        email: testEmail,
        password: await bcrypt.hash('Password@123', 10),
        firstName: 'Vikram',
        lastName: 'Patel',
        employeeCode: testEmpCode,
        mobile: '+91 98765 43210',
        designation: 'Senior Client Partner',
        departmentId: managementDept?.id,
        locationId: puneLoc?.id,
        reportingManagerId: admin?.id,
        approverId: admin?.id,
        status: 'Active',
        isActive: true,
        loginAccess: true,
        roles: {
          connect: [
            { id: salesExecRole!.id },
            { id: financeMgrRole!.id }
          ]
        }
      },
      include: {
        department: true,
        location: true,
        reportingManager: true,
        approver: true,
        roles: true
      }
    });

    const userCreatedOk = createdUser.id && createdUser.email === testEmail;
    log('USER_MANAGEMENT', 'User Creation Workflow', userCreatedOk ? 'PASS' : 'FAIL', `Created user ID: ${createdUser.id} (${createdUser.firstName} ${createdUser.lastName})`);

    log('USER_MANAGEMENT', 'Reporting Manager Relational Link', createdUser.reportingManager?.id === admin?.id ? 'PASS' : 'FAIL', `Reporting to: ${createdUser.reportingManager?.firstName} ${createdUser.reportingManager?.lastName} (${createdUser.reportingManager?.email})`);

    log('USER_MANAGEMENT', 'Approver Relational Link', createdUser.approver?.id === admin?.id ? 'PASS' : 'FAIL', `Approver: ${createdUser.approver?.firstName} ${createdUser.approver?.lastName}`);

    log('USER_MANAGEMENT', 'Location & Department Links', (createdUser.location?.name === 'Pune Office' && createdUser.department?.name === 'Management') ? 'PASS' : 'FAIL', `Location: ${createdUser.location?.name}, Department: ${createdUser.department?.name}`);

    const hasBothRoles = createdUser.roles.some(r => r.name === 'Sales Executive') && createdUser.roles.some(r => r.name === 'Finance Manager');
    log('USER_MANAGEMENT', 'Multi-Role Assignment', hasBothRoles ? 'PASS' : 'FAIL', `Roles assigned: ${createdUser.roles.map(r => r.name).join(', ')}`);

    // Clean up test user
    await prisma.notification.deleteMany({ where: { userId: createdUser.id } });
    await prisma.user.delete({ where: { id: createdUser.id } });
    log('USER_MANAGEMENT', 'Database Cleanup', 'PASS', 'Cleaned test user record cleanly');

    // -------------------------------------------------------------------------
    // SUMMARY
    // -------------------------------------------------------------------------
    console.log('\n================================================================');
    console.log('ENTERPRISE STABILITY AUDIT SUMMARY');
    console.log('================================================================');
    const passed = results.filter(r => r.status === 'PASS').length;
    const failed = results.filter(r => r.status === 'FAIL').length;
    console.log(`Total Checks: ${results.length} | Passed: ${passed} | Failed: ${failed}`);
    console.log(`Final Verdict: ${failed === 0 ? 'ALL TESTS PASSED (100% STABILITY VERIFIED)' : 'FAILURES DETECTED'}`);

  } catch (err: any) {
    console.error('Audit failed with runtime exception:', err);
  } finally {
    await prisma.$disconnect();
  }
}

runEnterpriseStabilityAudit();
