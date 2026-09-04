import prisma from '../backend/src/prisma/index.js';
import bcrypt from 'bcrypt';
import { AuthService } from '../backend/src/modules/auth/auth.service.js';
import { bootstrapAdminUser } from '../backend/src/services/bootstrap.service.js';

interface AdminDiagnostics {
  email: string;
  exists: boolean;
  active: boolean;
  loginAccess: boolean;
  deleted: boolean;
  status: string;
  roles: string[];
  isSuperAdmin: boolean;
  passwordValid: boolean;
  authServiceTest: 'PASS' | 'FAIL';
  authErrorMessage?: string;
  repaired?: boolean;
  repairDetails?: string[];
}

async function verifyAdmin() {
  const isJson = process.argv.includes('--json');
  const shouldRepair = process.argv.includes('--repair') || process.argv.includes('-r');
  const forceReset = process.argv.includes('--force') || process.argv.includes('-f');

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@example.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

  if (!isJson) {
    console.log('\n=============================================================');
    console.log('🛡️ ORBIT CRM ADMINISTRATOR ACCOUNT DIAGNOSTICS & VERIFICATION');
    console.log('=============================================================\n');
  }

  // 1. If repair flag passed or admin is completely missing, bootstrap first
  let repairResult = null;
  if (shouldRepair) {
    repairResult = await bootstrapAdminUser({
      resetPasswordIfMismatched: true,
      forcePasswordReset: forceReset,
    });
  }

  // 2. Fetch User Record
  const user = await prisma.user.findUnique({
    where: { email: adminEmail },
    include: { roles: true },
  });

  const diagnostics: AdminDiagnostics = {
    email: adminEmail,
    exists: Boolean(user),
    active: user?.isActive ?? false,
    loginAccess: user?.loginAccess ?? false,
    deleted: Boolean(user?.deletedAt),
    status: user?.status ?? 'Missing',
    roles: user?.roles?.map((r) => r.name) ?? [],
    isSuperAdmin: user?.roles?.some((r) => ['super admin', 'admin'].includes(r.name.toLowerCase())) ?? false,
    passwordValid: false,
    authServiceTest: 'FAIL',
    repaired: Boolean(repairResult),
    repairDetails: repairResult?.details,
  };

  if (user) {
    diagnostics.passwordValid = await bcrypt.compare(adminPassword, user.password || '');

    // If not valid and we didn't explicitly repair yet, but running interactive verification
    if (!diagnostics.passwordValid && shouldRepair) {
      const repaired = await bootstrapAdminUser({ resetPasswordIfMismatched: true });
      diagnostics.repaired = true;
      diagnostics.repairDetails = repaired.details;
      // Re-check
      const updatedUser = await prisma.user.findUnique({ where: { email: adminEmail } });
      diagnostics.passwordValid = await bcrypt.compare(adminPassword, updatedUser?.password || '');
    }

    // 3. Test Authentication via AuthService
    try {
      const authService = new AuthService();
      const authResult = await authService.login(adminEmail, adminPassword, '127.0.0.1');
      if (authResult?.data?.token) {
        diagnostics.authServiceTest = 'PASS';
      }
    } catch (err: any) {
      diagnostics.authServiceTest = 'FAIL';
      diagnostics.authErrorMessage = err.message || String(err);
    }
  }

  // Output formatting
  if (isJson) {
    console.log(JSON.stringify(diagnostics, null, 2));
  } else {
    console.log(`Target Email:          ${diagnostics.email}`);
    console.log(`Admin Exists:          ${diagnostics.exists ? 'YES ✅' : 'NO ❌'}`);
    console.log(`Active Status:         ${diagnostics.active ? 'YES ✅' : 'NO ❌'}`);
    console.log(`Login Access:          ${diagnostics.loginAccess ? 'YES ✅' : 'NO ❌'}`);
    console.log(`Soft Deleted:          ${diagnostics.deleted ? 'YES ❌' : 'NO ✅'}`);
    console.log(`Roles Assigned:        ${diagnostics.roles.length > 0 ? diagnostics.roles.join(', ') + ' ✅' : 'NONE ❌'}`);
    console.log(`Super Admin Privilege: ${diagnostics.isSuperAdmin ? 'YES ✅' : 'NO ❌'}`);
    console.log(`Password Valid:        ${diagnostics.passwordValid ? 'YES ✅ (Matches configured ADMIN_PASSWORD)' : 'NO ❌'}`);
    console.log(`Authentication Test:   ${diagnostics.authServiceTest === 'PASS' ? 'PASS ✅ (JWT generated)' : `FAIL ❌ (${diagnostics.authErrorMessage || 'Invalid credentials'})`}`);

    if (diagnostics.repaired) {
      console.log(`\nRepair Actions Executed:`);
      diagnostics.repairDetails?.forEach((d) => console.log(`  - ${d}`));
    }

    console.log('\n=============================================================');

    if (diagnostics.authServiceTest === 'PASS') {
      console.log('🎉 ADMINISTRATOR ACCOUNT IS FULLY OPERATIONAL AND VERIFIED!\n');
    } else {
      console.log('⚠️ ADMIN ACCOUNT HAS ISSUES. Run with --repair to automatically restore:\n');
      console.log('   npm run verify-admin -- --repair\n');
    }
  }

  await prisma.$disconnect();

  if (diagnostics.authServiceTest === 'PASS') {
    process.exitCode = 0;
  } else {
    process.exitCode = 1;
  }
}

verifyAdmin().catch((err) => {
  console.error('Fatal error during admin verification:', err);
  process.exitCode = 1;
});
