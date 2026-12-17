import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { PERMISSIONS, ROLE_PRESETS } from '../permissions/index.js';
import { bootstrapAdminUser } from '../services/bootstrap.service.js';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding roles, permissions and users...');

  // 1. Permissions (catalog is the source of truth)
  const permissionByName = new Map<string, string>();
  for (const p of PERMISSIONS) {
    const permission = await prisma.permission.upsert({
      where: { name: p.name },
      update: { module: p.module, description: p.description },
      create: { name: p.name, module: p.module, description: p.description },
    });
    permissionByName.set(permission.name, permission.id);
  }
  console.log(`  ${permissionByName.size} permissions`);

  // 2. Roles + their preset permissions.
  //    Presets are only applied to roles that have no permissions yet, so
  //    re-seeding never wipes rights an admin has tuned in the UI.
  for (const [name, preset] of Object.entries(ROLE_PRESETS)) {
    const role = await prisma.role.upsert({
      where: { name },
      update: { description: preset.description },
      create: { name, description: preset.description },
    });

    const existing = await prisma.rolePermission.count({ where: { roleId: role.id } });
    if (existing > 0 && name !== 'super admin') {
      console.log(`  role "${name}" already has ${existing} permissions — left untouched`);
      continue;
    }

    await prisma.rolePermission.createMany({
      data: preset.permissions
        .map(p => permissionByName.get(p))
        .filter((id): id is string => Boolean(id))
        .map(permissionId => ({ roleId: role.id, permissionId })),
      skipDuplicates: true,
    });
    console.log(`  role "${name}" synced with ${preset.permissions.length} permissions`);
  }

  // 3. Accounts (Robust Administrator Bootstrap; reset only outside production)
  const bootstrapRes = await bootstrapAdminUser({ resetPasswordIfMismatched: process.env.NODE_ENV !== 'production' });
  console.log(`  Administrator (${bootstrapRes.email}): ${bootstrapRes.action} - ${bootstrapRes.details.join(', ')}`);

  console.log('Seeding completed.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
