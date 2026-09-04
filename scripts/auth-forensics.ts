import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

console.log('DATABASE_URL from env:', process.env.DATABASE_URL);

const prisma = new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
});

async function runForensics() {
  console.log('====================================================');
  console.log('AUTHENTICATION FORENSIC AUDIT');
  console.log('====================================================\n');

  // 1. Query admin@example.com
  const user = await prisma.user.findUnique({
    where: { email: 'admin@example.com' },
    include: { roles: true },
  });

  if (!user) {
    console.error('❌ USER NOT FOUND: admin@example.com does not exist in database!');
    process.exit(1);
  }

  console.log('1. User Database Record:');
  console.log(`   - ID: ${user.id}`);
  console.log(`   - Email: ${user.email}`);
  console.log(`   - First Name: ${user.firstName}`);
  console.log(`   - Last Name: ${user.lastName}`);
  console.log(`   - Active Status (isActive): ${user.isActive}`);
  console.log(`   - Login Access (loginAccess): ${user.loginAccess}`);
  console.log(`   - Deleted At: ${user.deletedAt}`);
  console.log(`   - Roles: ${user.roles.map(r => r.name).join(', ')}`);
  console.log(`   - Password Hash: ${user.password}`);

  // 2. Test bcrypt password matches
  const passwordsToTest = ['admin123', 'admin', 'Welcome@123', 'admin@123', 'Password123!'];
  console.log('\n2. Password Hash Comparisons:');
  let matchedPassword = null;
  for (const pw of passwordsToTest) {
    const isMatch = await bcrypt.compare(pw, user.password);
    console.log(`   - Testing "${pw}": ${isMatch ? 'MATCH ✅' : 'NO MATCH ❌'}`);
    if (isMatch) matchedPassword = pw;
  }

  // 3. If admin123 does not match, reset it now
  if (matchedPassword !== 'admin123') {
    console.log('\n3. Resetting admin@example.com password to "admin123"...');
    const newHash = await bcrypt.hash('admin123', 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: newHash,
        isActive: true,
        loginAccess: true,
        deletedAt: null,
      },
    });
    console.log('   - Password reset successfully to "admin123" with hash:', newHash);
  } else {
    console.log('\n3. Password hash already matches "admin123". Ensuring account flags are active...');
    await prisma.user.update({
      where: { id: user.id },
      data: {
        isActive: true,
        loginAccess: true,
        deletedAt: null,
      },
    });
    console.log('   - Flags verified: isActive=true, loginAccess=true, deletedAt=null');
  }

  // 4. Test login directly with AuthService logic
  const reloaded = await prisma.user.findUnique({
    where: { email: 'admin@example.com' },
    include: { roles: true },
  });
  const finalMatch = await bcrypt.compare('admin123', reloaded!.password);
  console.log(`\n4. Final Verification: admin@example.com matches "admin123": ${finalMatch ? 'YES ✅' : 'NO ❌'}`);
}

runForensics()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
