import prisma from '../backend/src/prisma/index.js';

async function main() {
  console.log('=== FOLLOW-UPS TODAY ===');
  const followups = await prisma.followUp.findMany({
    where: {
      createdAt: { gte: new Date('2026-08-18T00:00:00.000Z') }
    },
    include: {
      assignee: { select: { id: true, email: true, firstName: true, lastName: true } },
      creator: { select: { id: true, email: true } },
      linkedTodo: { select: { id: true, title: true, status: true, source: true } }
    },
    orderBy: { createdAt: 'desc' }
  });
  console.log(JSON.stringify(followups, null, 2));

  console.log('=== NOTIFICATIONS TODAY ===');
  const notifs = await prisma.notification.findMany({
    where: {
      createdAt: { gte: new Date('2026-08-18T00:00:00.000Z') }
    },
    orderBy: { createdAt: 'desc' }
  });
  console.log(JSON.stringify(notifs, null, 2));
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
