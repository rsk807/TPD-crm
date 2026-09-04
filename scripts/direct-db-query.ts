import prisma from '../backend/src/prisma/index.js';
import bcrypt from 'bcrypt';

async function main() {
  console.log('Connecting to PostgreSQL with Prisma...');
  const user = await prisma.user.findFirst({
    where: { email: 'admin@example.com' },
    include: { roles: true }
  });

  if (!user) {
    console.log('❌ admin@example.com NOT FOUND in database!');
    const allUsers = await prisma.user.findMany({
      select: { id: true, email: true, firstName: true, lastName: true, isActive: true }
    });
    console.log('All Users in DB:', allUsers);
  } else {
    console.log('\n====================================================');
    console.log('1. DIRECT DATABASE RECORD: admin@example.com');
    console.log('====================================================');
    console.log(`   - ID: ${user.id}`);
    console.log(`   - Email: ${user.email}`);
    console.log(`   - Name: ${user.firstName} ${user.lastName}`);
    console.log(`   - Active Status: ${user.isActive}`);
    console.log(`   - Login Access: ${user.loginAccess}`);
    console.log(`   - Deleted At: ${user.deletedAt}`);
    console.log(`   - Password Hash: ${user.password}`);
    console.log(`   - Roles: ${user.roles.map(r => r.name).join(', ')}`);

    console.log('\n====================================================');
    console.log('2. BCRYPT PASSWORD VERIFICATION');
    console.log('====================================================');
    const passwords = ['admin123', 'admin', 'Welcome@123', 'Password123!'];
    for (const p of passwords) {
      const match = await bcrypt.compare(p, user.password);
      console.log(`   - Testing "${p}": ${match ? '✅ MATCH!' : '❌ No match'}`);
    }
  }

  await prisma.$disconnect();
}

main();
