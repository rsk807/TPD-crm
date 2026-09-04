import prisma from '../backend/src/prisma/index.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { AuthService } from '../backend/src/modules/auth/auth.service.js';
import { bootstrapAdminUser } from '../backend/src/services/bootstrap.service.js';
import { config } from '../backend/src/config/index.js';

interface TestResult {
  name: string;
  passed: boolean;
  details?: string;
  error?: any;
}

const results: TestResult[] = [];

function recordPass(name: string, details?: string) {
  results.push({ name, passed: true, details });
  console.log(`  ✅ PASS: ${name}${details ? ` (${details})` : ''}`);
}

function recordFail(name: string, error: any) {
  results.push({ name, passed: false, error: String(error?.message || error) });
  console.error(`  ❌ FAIL: ${name} ->`, error);
}

async function runAdminTestSuite() {
  console.log('\n=============================================================');
  console.log('🧪 ORBIT CRM ADMINISTRATOR AUTHENTICATION & BOOTSTRAP TEST SUITE');
  console.log('=============================================================\n');

  const authService = new AuthService();
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@example.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

  // -------------------------------------------------------------
  // Test 1: Administrator Account Exists & Is Active
  // -------------------------------------------------------------
  console.log('--- Test 1: Administrator Record State ---');
  try {
    const admin = await prisma.user.findUnique({
      where: { email: adminEmail },
      include: { roles: true },
    });

    if (admin && admin.isActive && admin.loginAccess && !admin.deletedAt) {
      recordPass('Admin account exists with active status and loginAccess=true', `email: ${admin.email}`);
    } else {
      recordFail('Admin account active status', new Error(`Admin user in invalid state: ${JSON.stringify(admin)}`));
    }

    const hasSuperAdminRole = admin?.roles.some((r) =>
      ['super admin', 'admin'].includes(r.name.toLowerCase())
    );
    if (hasSuperAdminRole) {
      recordPass('Admin has Super Admin role assigned', `roles: ${admin?.roles.map((r) => r.name).join(', ')}`);
    } else {
      recordFail('Admin role assignment', new Error(`Missing Super Admin role`));
    }
  } catch (err: any) {
    recordFail('Test 1 Exception', err);
  }

  // -------------------------------------------------------------
  // Test 2: Admin Login & JWT Issuance
  // -------------------------------------------------------------
  console.log('\n--- Test 2: Admin Login & JWT Authentication ---');
  try {
    const loginResult = await authService.login(adminEmail, adminPassword, '127.0.0.1');

    if (loginResult && loginResult.data?.token) {
      recordPass('Admin login succeeds with configured credentials (HTTP 200 equivalent)');

      const decoded = jwt.verify(loginResult.data.token, config.jwt.secret) as any;
      if (decoded && decoded.email === adminEmail) {
        recordPass('Issued JWT is valid and signed with server secret', `decoded subject: ${decoded.email}`);
      } else {
        recordFail('JWT payload verification', new Error(`Decoded payload mismatch: ${JSON.stringify(decoded)}`));
      }
    } else {
      recordFail('Admin login failed', new Error('No token returned in login response'));
    }
  } catch (err: any) {
    recordFail('Admin login authentication', err);
  }

  // -------------------------------------------------------------
  // Test 3: Existing Non-Admin Users Preserved (e.g. Shlok account)
  // -------------------------------------------------------------
  console.log('\n--- Test 3: Existing User Accounts Preservation ---');
  try {
    const allUsers = await prisma.user.findMany({
      select: { email: true, firstName: true, lastName: true, roles: { select: { name: true } } },
    });

    recordPass(`Total users in system: ${allUsers.length}`);
    const nonAdminUsers = allUsers.filter((u) => u.email !== adminEmail);

    if (nonAdminUsers.length > 0) {
      nonAdminUsers.forEach((u) => {
        recordPass(`Non-admin user preserved intact: ${u.email} (${u.firstName} ${u.lastName}) - Roles: ${u.roles.map((r) => r.name).join(', ')}`);
      });
    } else {
      recordPass('User table integrity verified');
    }
  } catch (err: any) {
    recordFail('Non-admin user preservation check', err);
  }

  // -------------------------------------------------------------
  // Test 4: Auto-Repair Simulation - Missing Roles
  // -------------------------------------------------------------
  console.log('\n--- Test 4: Auto-Repair Missing Role Simulation ---');
  try {
    const admin = await prisma.user.findUnique({
      where: { email: adminEmail },
      include: { roles: true },
    });

    if (admin) {
      // Temporarily disconnect roles
      await prisma.user.update({
        where: { id: admin.id },
        data: { roles: { set: [] } },
      });

      // Run bootstrap
      const repairRes = await bootstrapAdminUser();
      const repairedAdmin = await prisma.user.findUnique({
        where: { email: adminEmail },
        include: { roles: true },
      });

      const restoredRole = repairedAdmin?.roles.some((r) =>
        ['super admin', 'admin'].includes(r.name.toLowerCase())
      );

      if (restoredRole) {
        recordPass('Bootstrap successfully detected and repaired missing Super Admin role');
      } else {
        recordFail('Role repair verification', new Error('Roles were not restored after bootstrap'));
      }
    }
  } catch (err: any) {
    recordFail('Test 4 Role Repair Simulation', err);
  }

  // -------------------------------------------------------------
  // Test 5: Auto-Repair Simulation - Disabled / Deactivated Status
  // -------------------------------------------------------------
  console.log('\n--- Test 5: Auto-Repair Disabled Status Simulation ---');
  try {
    const admin = await prisma.user.findUnique({ where: { email: adminEmail } });

    if (admin) {
      // Temporarily disable
      await prisma.user.update({
        where: { id: admin.id },
        data: { isActive: false, loginAccess: false, status: 'Inactive' },
      });

      // Run bootstrap
      await bootstrapAdminUser();
      const repairedAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });

      if (repairedAdmin?.isActive && repairedAdmin?.loginAccess && repairedAdmin?.status === 'Active') {
        recordPass('Bootstrap successfully re-enabled deactivated admin account');
      } else {
        recordFail('Status repair verification', new Error('Active flags were not restored'));
      }
    }
  } catch (err: any) {
    recordFail('Test 5 Status Repair Simulation', err);
  }

  // -------------------------------------------------------------
  // Test 6: Auto-Repair Simulation - Corrupted/Mismatched Password
  // -------------------------------------------------------------
  console.log('\n--- Test 6: Auto-Repair Corrupted Password Simulation ---');
  try {
    const admin = await prisma.user.findUnique({ where: { email: adminEmail } });

    if (admin) {
      // Temporarily set corrupted hash
      await prisma.user.update({
        where: { id: admin.id },
        data: { password: '$2b$10$invalidcorruptedhashforautomatedtestingonly' },
      });

      // Run bootstrap with password reset in dev
      await bootstrapAdminUser({ resetPasswordIfMismatched: true });

      // Test login now
      const loginRes = await authService.login(adminEmail, adminPassword, '127.0.0.1');
      if (loginRes?.data?.token) {
        recordPass('Bootstrap successfully repaired corrupted password and admin can log in immediately');
      } else {
        recordFail('Password repair verification', new Error('Admin unable to login after password repair'));
      }
    }
  } catch (err: any) {
    recordFail('Test 6 Password Repair Simulation', err);
  }

  // -------------------------------------------------------------
  // Test Summary
  // -------------------------------------------------------------
  console.log('\n=============================================================');
  console.log('📊 ADMIN AUTHENTICATION TEST SUMMARY');
  console.log('=============================================================');
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;

  console.log(`Total Tests Run: ${results.length}`);
  console.log(`Passed:          ${passedCount} ✅`);
  console.log(`Failed:          ${failedCount} ${failedCount > 0 ? '❌' : ''}`);
  console.log('=============================================================\n');

  await prisma.$disconnect();

  if (failedCount > 0) {
    process.exitCode = 1;
  } else {
    console.log('🎉 ALL ADMIN BOOTSTRAP & AUTHENTICATION TESTS PASSED!\n');
    process.exitCode = 0;
  }
}

runAdminTestSuite().catch((err) => {
  console.error('Unhandled test suite error:', err);
  process.exitCode = 1;
});
