import prisma from '../backend/src/prisma/index.js';
import bcrypt from 'bcrypt';

async function main() {
  console.log('--- DATABASE CONNECTION ---');
  console.log('DATABASE_URL:', process.env.DATABASE_URL);
  
  const users = await prisma.user.findMany({
    include: { roles: true }
  });
  
  console.log('\n--- USERS IN DATABASE (Count: ' + users.length + ') ---');
  for (const u of users) {
    console.log({
      id: u.id,
      email: u.email,
      name: `${u.firstName} ${u.lastName}`,
      employeeCode: u.employeeCode,
      isActive: u.isActive,
      loginAccess: u.loginAccess,
      status: u.status,
      deletedAt: u.deletedAt,
      roles: u.roles.map(r => r.name),
      passwordHash: u.password,
      hashPrefix: u.password ? u.password.substring(0, 7) : null,
      hashLength: u.password?.length,
      isBcryptFormat: u.password ? /^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(u.password) : false,
      admin123Match: u.password ? await bcrypt.compare('admin123', u.password) : false,
      orbit123Match: u.password ? await bcrypt.compare('Orbit@123', u.password) : false,
    });
  }

  console.log('\n--- ROLES IN DATABASE ---');
  const roles = await prisma.role.findMany({
    include: { _count: { select: { users: true, permissions: true } } }
  });
  for (const r of roles) {
    console.log(`Role: ${r.name} (id: ${r.id}) -> Users: ${r._count.users}, Permissions: ${r._count.permissions}`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
