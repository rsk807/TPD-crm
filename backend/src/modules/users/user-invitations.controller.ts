import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import crypto from 'node:crypto';
import { emailService } from '../../services/email.service.js';
import { AuthRequest } from '../../middleware/auth.middleware.js';
import { PRIVILEGED_ROLES } from '../../permissions/index.js';
import { auditLog } from '../../utils/audit.js';

export class UserInvitationsController extends BaseController {
  getAll = this.handleRequest(async (_req: Request) => {
    return await prisma.userInvitation.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        departmentId: true,
        roleId: true,
        status: true,
        expiresAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  create = this.handleRequest(async (req: Request) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const departmentId = typeof req.body?.departmentId === 'string' && req.body.departmentId.trim() ? req.body.departmentId.trim() : null;
    const roleId = typeof req.body?.roleId === 'string' && req.body.roleId.trim() ? req.body.roleId.trim() : null;

    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      throw { status: 400, message: 'A valid email address is required' };
    }
    if (!name) {
      throw { status: 400, message: 'Invitee name is required' };
    }

    // Never invite an email that already belongs to an active user account
    const existingUser = await prisma.user.findUnique({ where: { email: rawEmail }, select: { id: true, deletedAt: true } });
    if (existingUser && !existingUser.deletedAt) {
      throw { status: 400, message: 'A user with this email already exists' };
    }

    // Verify role & enforce Super Admin boundary for privileged roles
    if (roleId) {
      const role = await prisma.role.findUnique({ where: { id: roleId }, select: { id: true, name: true } });
      if (!role) throw { status: 400, message: 'Selected role does not exist' };
      const isSuperAdminCaller = Boolean((req as AuthRequest).user?.isSuperAdmin);
      if (!isSuperAdminCaller && PRIVILEGED_ROLES.includes(role.name.toLowerCase())) {
        throw { status: 403, message: `Only a Super Admin can invite users with the "${role.name}" role.` };
      }
    }

    if (departmentId) {
      const dept = await prisma.department.findUnique({ where: { id: departmentId }, select: { id: true } });
      if (!dept) throw { status: 400, message: 'Selected department does not exist' };
    }

    // Check if an active pending invitation already exists
    const existing = await prisma.userInvitation.findUnique({
      where: { email: rawEmail }
    });

    if (existing && existing.status === 'Pending' && existing.expiresAt > new Date()) {
      throw { status: 400, message: 'An active invitation has already been sent to this email' };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry

    const invitation = await prisma.userInvitation.upsert({
      where: { email: rawEmail },
      create: {
        email: rawEmail,
        name,
        departmentId,
        roleId,
        token: tokenHash,
        expiresAt,
        status: 'Pending'
      },
      update: {
        name,
        departmentId,
        roleId,
        token: tokenHash,
        expiresAt,
        status: 'Pending'
      },
      select: {
        id: true,
        email: true,
        name: true,
        departmentId: true,
        roleId: true,
        status: true,
        expiresAt: true,
        createdAt: true,
      },
    });
    const actorId = (req as AuthRequest).user?.id;
    const appUrl = (process.env.APP_URL || 'http://localhost:3001').replace(/\/+$/, '');
    await emailService.sendUserInvitation(rawEmail, name, `${appUrl}/accept-invitation?token=${rawToken}`, { actorId, recordId: invitation.id });
    await auditLog(actorId || null, 'USER_INVITED', 'user', `Invited ${rawEmail}`, req.ip);
    return invitation;
  });

  delete = this.handleRequest(async (req: Request) => {
    const existing = await prisma.userInvitation.findUnique({ where: { id: req.params.id } });
    if (!existing) throw { status: 404, message: 'Invitation not found' };
    await prisma.userInvitation.delete({ where: { id: req.params.id } });
    await auditLog((req as AuthRequest).user?.id || null, 'INVITATION_REVOKED', 'user', `Revoked invitation for ${existing.email}`, req.ip);
    return { deleted: true, id: req.params.id };
  });
}
