import prisma from '../backend/src/prisma/index.js';
import bcrypt from 'bcrypt';

async function check() {
  const u = await prisma.user.findUnique({
    where: { email: 'admin@example.com' },
    include: { roles: true }
  });
  if (!u) {
    console.log('User admin@example.com not found!');
    return;
  }
  console.log('User found:', u.email);
  console.log('Name:', u.firstName, u.lastName);
  console.log('Status:', u.status, 'loginAccess:', u.loginAccess, 'deletedAt:', u.deletedAt);
  console.log('Roles:', u.roles.map(r => r.name));
  console.log('Stored Hash:', u.password);

  const candidates = [
    'admin123',
    'Welcome@123',
    'Admin@123',
    'admin@123',
    'password',
    'admin',
    '123456',
    'Admin123',
    'Orbit@2026',
    'Welcome@1234'
  ];

  for (const c of candidates) {
    const ok = await bcrypt.compare(c, u.password || '');
    console.log(`Password "${c}" matches? -> ${ok}`);
  }
}

check().catch(console.error).finally(() => prisma.$disconnect());
