import { PrismaClient } from '@prisma/client';

async function testUrl(url: string) {
  console.log(`Testing URL: ${url}`);
  const prisma = new PrismaClient({
    datasources: {
      db: { url }
    }
  });
  try {
    const result = await prisma.$queryRaw`SELECT 1 as connected`;
    console.log(`  ✅ SUCCESS with: ${url}`, result);
    return true;
  } catch (err: any) {
    console.log(`  ❌ FAILED with: ${url} -> ${err.message}`);
    return false;
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  await testUrl('postgresql://orbit_admin:@127.0.0.1:5432/crm_db?schema=public');
  await testUrl('postgresql://orbit_admin@127.0.0.1:5432/crm_db?schema=public');
  await testUrl('postgresql://orbit_admin:@localhost:5432/crm_db?schema=public');
  await testUrl('postgresql://orbit_admin@localhost:5432/crm_db?schema=public');
}

main();
