import prisma from '../backend/src/prisma/index.js';

async function check() {
  const roles = await prisma.role.findMany({ select: { id: true, name: true, description: true } });
  console.log('ROLES IN DB:', roles);
  const locations = await prisma.location.findMany();
  console.log('LOCATIONS IN DB:', locations);
  const departments = await prisma.department.findMany();
  console.log('DEPARTMENTS IN DB:', departments);
  await prisma.$disconnect();
}

check();
