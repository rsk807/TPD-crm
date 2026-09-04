import prisma from '../backend/src/prisma/index.js';

async function main() {
  const acts = await prisma.crmActivity.findMany({
    where: { leadId: '083d0878-79f1-40f9-9983-099b7705c92e' },
    orderBy: { createdAt: 'desc' }
  });
  console.log('CRM ACTIVITIES:', JSON.stringify(acts, null, 2));

  const audits = await prisma.auditLog.findMany({
    where: {
      createdAt: { gte: new Date('2026-08-18T10:00:00.000Z'), lte: new Date('2026-08-18T10:05:00.000Z') }
    },
    orderBy: { createdAt: 'desc' }
  });
  console.log('AUDITS:', JSON.stringify(audits, null, 2));
}

main().finally(() => prisma.$disconnect());
