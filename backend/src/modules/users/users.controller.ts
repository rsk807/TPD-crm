import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import { SUPER_ROLES, PRIVILEGED_ROLES } from '../../permissions/index.js';
import { AuthRequest } from '../../middleware/auth.middleware.js';
import { HttpStatus } from '../../utils/response.js';

/** Fields a client is allowed to set on a user. Anything else in the body is ignored. */
const WRITABLE_FIELDS = [
  'email', 'firstName', 'lastName', 'employeeCode', 'mobile', 'designation',
  'avatar', 'timezone',
  'departmentId', 'locationId', 'reportingManagerId', 'approverId',
  'loginAccess', 'isActive', 'status',
] as const;

const RELATION_FIELDS = ['departmentId', 'locationId', 'reportingManagerId', 'approverId'];

const pickWritable = (body: any) => {
  const out: any = {};
  for (const f of WRITABLE_FIELDS) {
    if (body[f] === undefined) continue;
    out[f] = RELATION_FIELDS.includes(f) && (body[f] === 'none' || body[f] === '') ? null : body[f];
  }
  return out;
};

const fail = (status: HttpStatus, message: string) => {
  throw { status, message };
};

/**
 * Only a Super Admin may hand out a Super Admin / Admin role — otherwise anyone
 * holding user.manage could promote themselves to full control.
 */
async function assertMayAssign(req: Request, roleIds?: string[]) {
  if (!roleIds?.length) return;
  if ((req as AuthRequest).user?.isSuperAdmin) return;

  const roles = await prisma.role.findMany({ where: { id: { in: roleIds } }, select: { name: true } });
  const privileged = roles.filter(r => PRIVILEGED_ROLES.includes(r.name.toLowerCase()));
  if (privileged.length) {
    fail(HttpStatus.FORBIDDEN, `Only a Super Admin can assign the "${privileged[0].name}" role.`);
  }
}

/** Only a Super Admin may modify, reset password of, deactivate, or delete a Super Admin account. */
async function assertCanTouchTargetUser(req: Request, targetId: string) {
  const target = await prisma.user.findUnique({ where: { id: targetId }, include: { roles: true } });
  if (!target) fail(HttpStatus.NOT_FOUND, 'User not found');
  const isTargetSuper = target!.roles.some(r => SUPER_ROLES.includes(r.name.toLowerCase()));
  if (isTargetSuper && !(req as AuthRequest).user?.isSuperAdmin) {
    fail(HttpStatus.FORBIDDEN, 'Only a Super Admin can modify or delete a Super Admin account.');
  }
  return target!;
}

/** Never let the last remaining Super Admin be demoted, disabled or deleted. */
async function assertNotLastSuperAdmin(userId: string, action: string) {
  const target = await prisma.user.findUnique({ where: { id: userId }, include: { roles: true } });
  if (!target) fail(HttpStatus.NOT_FOUND, 'User not found');
  if (!target!.roles.some(r => SUPER_ROLES.includes(r.name.toLowerCase()))) return;

  const remaining = await prisma.user.count({
    where: {
      id: { not: userId },
      deletedAt: null,
      isActive: true,
      roles: {
        some: {
          OR: SUPER_ROLES.map(r => ({ name: { equals: r, mode: 'insensitive' as const } })),
        },
      },
    },
  });
  if (remaining === 0) {
    fail(HttpStatus.BAD_REQUEST, `This is the last active Super Admin and cannot be ${action}.`);
  }
}

const USER_SELECT = {
  id: true, email: true, firstName: true, lastName: true, employeeCode: true,
  mobile: true, designation: true, avatar: true, timezone: true, departmentId: true, locationId: true,
  reportingManagerId: true, approverId: true, loginAccess: true, isActive: true,
  status: true, lastLogin: true, createdAt: true, updatedAt: true,
} as const;

export class UsersController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { search, status, role, department, location, activeOnly } = req.query as any;

    const where: any = { deletedAt: null };
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { employeeCode: { contains: search, mode: 'insensitive' } },
        { mobile: { contains: search, mode: 'insensitive' } },
        { designation: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (status && status !== 'all') {
      where.status = { equals: status, mode: 'insensitive' };
      if (status.toLowerCase() === 'active') {
        where.isActive = true;
      }
    } else if (activeOnly === 'true' || activeOnly === true) {
      where.status = { not: 'Inactive' };
      where.isActive = true;
    }
    if (role && role !== 'all') {
      where.roles = { some: { id: role } };
    }
    if (department && department !== 'all') {
      where.departmentId = department;
    }
    if (location && location !== 'all') {
      where.locationId = location;
    }

    return await prisma.user.findMany({
      where,
      select: {
        ...USER_SELECT,
        roles: true,
        department: true,
        location: true,
        reportingManager: { select: { id: true, firstName: true, lastName: true } },
        approver: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  getById = this.handleRequest(async (req: Request) => {
    return await prisma.user.findUnique({
      where: { id: this.getParam(req, 'id') },
      select: {
        ...USER_SELECT,
        roles: true,
        department: true,
        location: true,
        reportingManager: { select: { id: true, firstName: true, lastName: true } },
        approver: { select: { id: true, firstName: true, lastName: true } },
      }
    });
  });

  create = this.handleRequest(async (req: Request) => {
    const { password, roleIds } = req.body;
    const data = pickWritable(req.body);

    if (!data.email || typeof data.email !== 'string') fail(HttpStatus.BAD_REQUEST, 'Email is required');
    data.email = data.email.trim().toLowerCase();
    if (!data.firstName || typeof data.firstName !== 'string') fail(HttpStatus.BAD_REQUEST, 'First name is required');
    if (password && (typeof password !== 'string' || password.length < 8)) {
      fail(HttpStatus.BAD_REQUEST, 'Password must be at least 8 characters');
    }
    const effectivePassword = password || crypto.randomBytes(18).toString('base64url');

    const cleanRoleIds = (Array.isArray(roleIds) ? roleIds : [])
      .filter((rid: any) => typeof rid === 'string' && rid.trim().length > 0);

    await assertMayAssign(req, cleanRoleIds);

    let connectRoles: { id: string }[] = [];
    if (cleanRoleIds.length > 0) {
      const existingRoles = await prisma.role.findMany({
        where: { id: { in: cleanRoleIds } },
        select: { id: true }
      });
      connectRoles = existingRoles.map(r => ({ id: r.id }));
    }

    if (data.departmentId) {
      const dept = await prisma.department.findUnique({ where: { id: data.departmentId }, select: { id: true } });
      if (!dept) data.departmentId = null;
    }
    if (data.locationId) {
      const loc = await prisma.location.findUnique({ where: { id: data.locationId }, select: { id: true } });
      if (!loc) data.locationId = null;
    }
    if (data.reportingManagerId) {
      const mgr = await prisma.user.findUnique({ where: { id: data.reportingManagerId }, select: { id: true } });
      if (!mgr) data.reportingManagerId = null;
    }
    if (data.approverId) {
      const appr = await prisma.user.findUnique({ where: { id: data.approverId }, select: { id: true } });
      if (!appr) data.approverId = null;
    }

    const user = await prisma.user.create({
      data: {
        ...data,
        password: await bcrypt.hash(effectivePassword, 10),
        roles: { connect: connectRoles }
      },
      select: { ...USER_SELECT, roles: true }
    });
    await prisma.notification.create({ data: {
      userId: user.id, title: 'Account created',
      message: 'Your CRM account has been created.', type: 'user_created', requestId: user.id,
    } });
    return user;
  });

  update = this.handleRequest(async (req: Request) => {
    const { password, roleIds } = req.body;
    const targetId = this.getParam(req, 'id');
    await assertCanTouchTargetUser(req, targetId);
    const updateData: any = pickWritable(req.body);
    if (typeof updateData.email === 'string') {
      updateData.email = updateData.email.trim().toLowerCase();
    }

    if (password) {
      if (typeof password !== 'string' || password.length < 8) {
        fail(HttpStatus.BAD_REQUEST, 'Password must be at least 8 characters');
      }
      updateData.password = await bcrypt.hash(password, 10);
    }

    if (updateData.departmentId) {
      const dept = await prisma.department.findUnique({ where: { id: updateData.departmentId }, select: { id: true } });
      if (!dept) updateData.departmentId = null;
    }
    if (updateData.locationId) {
      const loc = await prisma.location.findUnique({ where: { id: updateData.locationId }, select: { id: true } });
      if (!loc) updateData.locationId = null;
    }
    if (updateData.reportingManagerId) {
      const mgr = await prisma.user.findUnique({ where: { id: updateData.reportingManagerId }, select: { id: true } });
      if (!mgr) updateData.reportingManagerId = null;
    }
    if (updateData.approverId) {
      const appr = await prisma.user.findUnique({ where: { id: updateData.approverId }, select: { id: true } });
      if (!appr) updateData.approverId = null;
    }

    if (roleIds) {
      const cleanRoleIds = (Array.isArray(roleIds) ? roleIds : [])
        .filter((rid: any) => typeof rid === 'string' && rid.trim().length > 0);

      await assertMayAssign(req, cleanRoleIds);

      // Demoting away from Super Admin, or disabling the account, must not lock everyone out.
      const keepsSuperAdmin = (await prisma.role.findMany({
        where: { id: { in: cleanRoleIds } }, select: { name: true },
      })).some(r => SUPER_ROLES.includes(r.name.toLowerCase()));

      if (!keepsSuperAdmin) await assertNotLastSuperAdmin(targetId, 'demoted');
      const existingRoles = await prisma.role.findMany({
        where: { id: { in: cleanRoleIds } },
        select: { id: true }
      });
      updateData.roles = { set: existingRoles.map(r => ({ id: r.id })) };
    }

    if (updateData.isActive === false || updateData.loginAccess === false) {
      await assertNotLastSuperAdmin(targetId, 'deactivated');
    }

    return await prisma.user.update({
      where: { id: targetId },
      data: updateData,
      select: { ...USER_SELECT, roles: true }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    const targetId = this.getParam(req, 'id');
    if ((req as AuthRequest).user?.id === targetId) {
      fail(HttpStatus.BAD_REQUEST, 'You cannot delete your own account.');
    }
    await assertCanTouchTargetUser(req, targetId);
    await assertNotLastSuperAdmin(targetId, 'deleted');

    return await prisma.user.update({
      where: { id: targetId },
      data: { deletedAt: new Date(), status: 'Inactive', isActive: false },
      select: USER_SELECT
    });
  });
}
