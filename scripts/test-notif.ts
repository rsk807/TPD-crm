import prisma from '../backend/src/prisma/index.js';

async function testNotif() {
  console.log('Testing notification create...');
  const notif = await prisma.notification.create({
    data: {
      userId: "24bb2d4f-e2c3-40f4-be1d-c8169e8484a8",
      title: 'New Follow-Up Assigned',
      message: `Lead:\nTest Lead\n\nTask:\nFollow-Up Call\n\nDue:\nAug 19, 2026, 3:50 PM\n\nPriority:\nMedium`,
      type: 'followup_assigned',
      requestId: "b3c6e8fc-229b-46fe-9b84-d0abaf29d1cc"
    }
  });
  console.log('Created notif:', notif);

  // Now test querying it via password-reset.controller logic
  const activeUserId = "24bb2d4f-e2c3-40f4-be1d-c8169e8484a8";
  const where: any = {
    deletedAt: null,
    archivedAt: null,
    OR: [
      { userId: activeUserId }
    ],
    isRead: false
  };

  const results = await prisma.notification.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 50
  });
  console.log('Query results for Shlok (unread):', results);
}

testNotif().finally(() => prisma.$disconnect());
