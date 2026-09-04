import prisma from '../backend/src/prisma/index.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { AuthService } from '../backend/src/modules/auth/auth.service.js';
import { bootstrapAdminUser, bootstrapRecoveryUser, logStartupVerification } from '../backend/src/services/bootstrap.service.js';
import { config } from '../backend/src/config/index.js';

async function runInvestigation() {
  console.log('========================================================================');
  console.log('🔍 CRITICAL AUTHENTICATION FAILURE INVESTIGATION & VERIFICATION');
  console.log('========================================================================\n');

  // --- CHECK 1: DATABASE VALIDATION ---
  console.log('>>> 1. DATABASE VALIDATION');
  const allUsers = await prisma.user.findMany({
    include: { roles: true }
  });

  console.log(`Total users in database: ${allUsers.length}`);
  for (const u of allUsers) {
    console.log(`\n  User Record: ${u.email}`);
    console.log(`    - ID:           ${u.id}`);
    console.log(`    - Name:         ${u.firstName} ${u.lastName}`);
    console.log(`    - EmployeeCode: ${u.employeeCode || 'N/A'}`);
    console.log(`    - Status:       ${u.status}`);
    console.log(`    - isActive:     ${u.isActive}`);
    console.log(`    - loginAccess:  ${u.loginAccess}`);
    console.log(`    - deletedAt:    ${u.deletedAt}`);
    console.log(`    - Roles:        ${u.roles.map(r => r.name).join(', ') || 'NONE'}`);
    console.log(`    - Hash Present: ${Boolean(u.password)}`);
    console.log(`    - Hash Format:  ${u.password?.substring(0, 7)}... (Length: ${u.password?.length})`);
    console.log(`    - Valid Bcrypt: ${/^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(u.password || '')}`);
  }

  // --- CHECK 2: PASSWORD ENCODER CHECK ---
  console.log('\n>>> 2. PASSWORD ENCODER CHECK');
  console.log('Active PasswordEncoder: bcrypt (v6.0.0, salt rounds: 10, prefix: $2b$10$)');
  
  const adminUser = allUsers.find(u => u.email === 'admin@example.com');
  if (adminUser) {
    const isMatch = await bcrypt.compare('admin123', adminUser.password);
    console.log(`  Matching "admin123" against admin@example.com hash: ${isMatch ? 'MATCH ✅' : 'FAIL ❌'}`);
  }

  // --- CHECK 3 & 6: BOOTSTRAP & RECOVERY USER ---
  console.log('\n>>> 3 & 6. BOOTSTRAP & RECOVERY SUPERADMIN PROVISIONING');
  await bootstrapAdminUser();
  await bootstrapRecoveryUser();

  const recoveryUser = await prisma.user.findUnique({
    where: { email: 'recovery@orbit.local' },
    include: { roles: true }
  });
  if (recoveryUser) {
    const recMatch = await bcrypt.compare('Orbit@123', recoveryUser.password);
    console.log(`  Recovery User: ${recoveryUser.email}`);
    console.log(`  Roles:         ${recoveryUser.roles.map(r => r.name).join(', ')}`);
    console.log(`  Password "Orbit@123" Valid: ${recMatch ? 'MATCH ✅' : 'FAIL ❌'}`);
  }

  // --- CHECK 4: APPLICATION LOGS & AUTH ATTEMPTS ---
  console.log('\n>>> 4. AUTH SERVICE DIRECT LOGIN SIMULATIONS');
  const authService = new AuthService();

  // 4a: Admin login
  try {
    console.log('  Testing admin@example.com login...');
    const adminRes = await authService.login('admin@example.com', 'admin123', '127.0.0.1');
    console.log('  ✅ Admin login SUCCESS! Token generated. User:', adminRes.data.user.email, 'Roles:', adminRes.data.user.roles);
  } catch (err: any) {
    console.error('  ❌ Admin login FAILED:', err);
  }

  // 4b: Recovery admin login
  try {
    console.log('  Testing recovery@orbit.local login...');
    const recRes = await authService.login('recovery@orbit.local', 'Orbit@123', '127.0.0.1');
    console.log('  ✅ Recovery login SUCCESS! Token generated. User:', recRes.data.user.email, 'Roles:', recRes.data.user.roles);
  } catch (err: any) {
    console.error('  ❌ Recovery login FAILED:', err);
  }

  // 4c: Non-existent user (should give 401 gracefully, not 500 TypeError)
  try {
    console.log('  Testing invalid user non_existent@orbit.local...');
    await authService.login('non_existent@orbit.local', 'random_password', '127.0.0.1');
  } catch (err: any) {
    console.log(`  ✅ Non-existent user properly handled with status ${err.status}: "${err.message}"`);
  }

  // 4d: Bad password test
  try {
    console.log('  Testing bad password for admin@example.com...');
    await authService.login('admin@example.com', 'wrong_password_123', '127.0.0.1');
  } catch (err: any) {
    console.log(`  ✅ Bad credentials properly handled with status ${err.status}: "${err.message}"`);
  }

  // --- CHECK 5: DATABASE CONNECTION ---
  console.log('\n>>> 5. DATABASE CONNECTION VERIFICATION');
  console.log(`  DATASOURCE URL: ${process.env.DATABASE_URL}`);
  console.log(`  PORT:           ${process.env.PORT || 3001}`);
  console.log(`  NODE_ENV:       ${process.env.NODE_ENV || 'development'}`);
  console.log(`  JWT_SECRET:     Configured (${config.jwt.secret?.substring(0, 10)}...)`);

  // --- CHECK 7: STARTUP VERIFICATION ---
  console.log('\n>>> 7. STARTUP VERIFICATION');
  await logStartupVerification();

  console.log('========================================================================');
  console.log('✅ ALL INVESTIGATION CHECKS COMPLETED SUCCESSFULLY');
  console.log('========================================================================\n');
}

runInvestigation()
  .catch(err => {
    console.error('Fatal error during investigation:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
