import prisma from '../../prisma/index.js';
import { SUPER_ROLES, PROTECTED_ROLES } from '../../permissions/index.js';
import { HttpStatus } from '../../utils/response.js';

const fail = (message: string) => {
  throw { status: HttpStatus.BAD_REQUEST, message };
};

/**
 * "admin" is protected from being renamed or deleted (it is the fallback operator role),
 * but a Super Admin CAN retune its permissions. Only "super admin" itself is frozen —
 * it always holds everything, so there is nothing to edit and no way to lock yourself out.
 */
async function assertEditable(roleId: string, what: string, lockedRoles: string[]) {
  const role = await prisma.role.findUnique({ where: { id: roleId } });
  if (!role) fail('Role not found');
  if (lockedRoles.includes(role!.name.toLowerCase())) {
    fail(`The "${role!.name}" role is protected and cannot be ${what}.`);
  }
  return role!;
}

export class RoleService {
  async getAll() {
    return await prisma.role.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { users: true, permissions: true }
        }
      }
    });
  }

  async getById(id: string) {
    return await prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: {
            permission: true
          }
        }
      }
    });
  }

  async create(data: { name?: unknown; description?: string }) {
    const name = (typeof data.name === 'string' ? data.name : '').trim().toLowerCase();
    if (!name) fail('Role name is required');

    const existing = await prisma.role.findUnique({ where: { name } });
    if (existing) fail(`A role named "${name}" already exists`);

    return await prisma.role.create({
      data: { name, description: data.description }
    });
  }

  async update(id: string, data: { name?: unknown; description?: string }) {
    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) fail('Role not found');

    let name = role.name;
    if (data.name !== undefined && data.name !== null && String(data.name).trim() !== '') {
      name = String(data.name).trim().toLowerCase();

      // A protected role may have its description edited, but never be renamed.
      if (PROTECTED_ROLES.includes(role.name.toLowerCase()) && name !== role.name.toLowerCase()) {
        fail(`The "${role.name}" role is protected and cannot be renamed.`);
      }

      const duplicate = await prisma.role.findFirst({ where: { name, id: { not: id } } });
      if (duplicate) fail(`A role named "${name}" already exists`);
    }

    const description = data.description !== undefined ? data.description : role.description;

    return await prisma.role.update({
      where: { id },
      data: { name, description }
    });
  }

  async delete(id: string) {
    await assertEditable(id, 'deleted', PROTECTED_ROLES);

    const userCount = await prisma.user.count({ where: { roles: { some: { id } } } });
    if (userCount > 0) {
      fail(`This role is still assigned to ${userCount} user(s). Reassign them before deleting it.`);
    }

    await prisma.rolePermission.deleteMany({ where: { roleId: id } });
    return await prisma.role.delete({ where: { id } });
  }

  async updatePermissions(roleId: string, permissionIds: string[]) {
    await assertEditable(roleId, 'edited — it always holds every permission', SUPER_ROLES);

    if (!Array.isArray(permissionIds)) fail('permissionIds must be an array');

    // Drop ids that no longer exist rather than blowing up on a foreign key error.
    const valid = await prisma.permission.findMany({
      where: { id: { in: permissionIds } },
      select: { id: true },
    });

    return await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId } }),
      prisma.rolePermission.createMany({
        data: valid.map(p => ({ roleId, permissionId: p.id })),
        skipDuplicates: true,
      }),
    ]);
  }
}
