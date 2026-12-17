import { Request } from 'express';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import prisma from '../../prisma/index.js';
import { BaseController } from '../../controllers/base.controller.js';
import { AuthRequest } from '../../middleware/auth.middleware.js';
import { auditLog } from '../../utils/audit.js';
import { emailService } from '../../services/email.service.js';
import { isSuperRole, isAdminRole, SUPER_ROLES } from '../../permissions/index.js';

import { NotificationService } from '../../services/notification.service.js';

export class PasswordResetController extends BaseController {
  // Step 1: User Requests Password Reset
  requestReset = this.handleRequest(async (req: Request) => {
    const { email } = req.body || {};
    if (typeof email !== 'string' || !email.trim()) {
      throw { status: 400, message: 'Email is required' };
    }

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user || user.isActive === false || user.deletedAt) {
      return { message: 'If your email exists, a password reset request has been submitted.' };
    }

    // Check if there is already a pending request
    const existingPending = await prisma.passwordResetRequest.findFirst({
      where: { userId: user.id, status: 'Pending' }
    });

    if (existingPending) {
      return { message: 'A pending password reset request already exists for this account.' };
    }

    const resetReq = await prisma.passwordResetRequest.create({
      data: {
        userId: user.id,
        userName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
        userEmail: user.email,
        status: 'Pending'
      }
    });

    const dateFormatted = new Date().toLocaleString('en-US', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });

    // Notify Super Admin and Admin via NotificationService
    await NotificationService.createNotification({
      targetRole: 'admin',
      title: 'Password Reset Request',
      message: `${user.firstName || ''} ${user.lastName || ''} has requested a password reset.\nRequested at: ${dateFormatted}`.trim(),
      type: 'password_reset',
      requestId: resetReq.id
    });

    await auditLog(user.id, 'PASSWORD_RESET_REQUESTED', 'auth', `Requested password reset for ${user.email}`, req.ip);

    return { 
      message: 'Password reset request submitted successfully',
      data: { requestId: resetReq.id }
    };
  });

  // Step 2: List Reset Requests (Admin/Super Admin only)
  listRequests = this.handleRequest(async (req: AuthRequest) => {
    const activeUser = req.user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };
    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || isAdminRole(activeUser.roles || []);

    if (!isAdmin) {
      throw { status: 403, message: 'Administrative access required' };
    }

    return await prisma.passwordResetRequest.findMany({
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        approver: { select: { id: true, firstName: true, lastName: true, email: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  // Step 3: Admin Approval
  approveReset = this.handleRequest(async (req: AuthRequest) => {
    const activeUser = req.user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };
    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || isAdminRole(activeUser.roles || []);

    if (!isAdmin) {
      throw { status: 403, message: 'Only Admins can approve password reset requests' };
    }

    const resetReq = await prisma.passwordResetRequest.findUnique({
      where: { id: this.getParam(req, 'id') },
      include: {
        user: { include: { roles: { select: { name: true } } } },
      },
    });

    if (!resetReq) throw { status: 404, message: 'Password reset request not found' };
    if (resetReq.status !== 'Pending') {
      throw { status: 400, message: `Request has already been ${resetReq.status.toLowerCase()}` };
    }

    const targetIsSuperAdmin = (resetReq.user?.roles || []).some(r => SUPER_ROLES.includes(r.name.toLowerCase()));
    if (targetIsSuperAdmin && !isSuper) {
      throw { status: 403, message: 'Only a Super Admin can approve a Super Admin password reset request.' };
    }

    if (!isSuper && activeUser.id === resetReq.userId) {
      throw { status: 403, message: 'Users cannot approve their own password reset requests' };
    }

    const { newPassword } = req.body;
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      throw { status: 400, message: 'Password must be at least 8 characters long' };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    const updatedRequest = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: resetReq.userId },
        data: { password: hashedPassword }
      });

      const updated = await tx.passwordResetRequest.update({
        where: { id: resetReq.id },
        data: {
          status: 'Approved',
          approverId: activeUser.id,
          approvedAt: new Date()
        }
      });

      await tx.notification.deleteMany({
        where: {
          OR: [
            { requestId: resetReq.id },
            { AND: [{ type: 'password_reset' }, { message: { contains: resetReq.userEmail } }] }
          ]
        }
      });

      return updated;
    });

    // Notify user
    await NotificationService.createNotification({
      userId: resetReq.userId,
      title: 'Password Reset Approved',
      message: 'Your password reset request has been approved. Please change your temporary password immediately after signing in.',
      type: 'password_reset_approved',
      requestId: resetReq.id
    });

    await auditLog(activeUser.id, 'PASSWORD_RESET_APPROVED', 'auth', `Approved password reset request for user ${resetReq.userEmail}`, req.ip);
    await emailService.sendPasswordReset(resetReq.userEmail, resetReq.userName, true, newPassword, { userId: resetReq.userId, actorId: activeUser.id, recordId: resetReq.id });

    return { message: 'Password reset request approved successfully', data: updatedRequest };
  });

  // Step 4: Admin Rejection
  rejectReset = this.handleRequest(async (req: AuthRequest) => {
    const activeUser = req.user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };
    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || isAdminRole(activeUser.roles || []);

    if (!isAdmin) {
      throw { status: 403, message: 'Only Admins can reject password reset requests' };
    }

    const resetReq = await prisma.passwordResetRequest.findUnique({
      where: { id: this.getParam(req, 'id') },
      include: {
        user: { include: { roles: { select: { name: true } } } },
      },
    });

    if (!resetReq) throw { status: 404, message: 'Password reset request not found' };
    if (resetReq.status !== 'Pending') {
      throw { status: 400, message: `Request has already been ${resetReq.status.toLowerCase()}` };
    }

    const targetIsSuperAdmin = (resetReq.user?.roles || []).some(r => SUPER_ROLES.includes(r.name.toLowerCase()));
    if (targetIsSuperAdmin && !isSuper) {
      throw { status: 403, message: 'Only a Super Admin can reject a Super Admin password reset request.' };
    }

    if (!isSuper && activeUser.id === resetReq.userId) {
      throw { status: 403, message: 'Users cannot reject their own password reset requests' };
    }

    const updatedRequest = await prisma.$transaction(async (tx) => {
      const updated = await tx.passwordResetRequest.update({
        where: { id: resetReq.id },
        data: {
          status: 'Rejected',
          approverId: activeUser.id,
          approvedAt: new Date()
        }
      });

      await tx.notification.deleteMany({
        where: {
          OR: [
            { requestId: resetReq.id },
            { AND: [{ type: 'password_reset' }, { message: { contains: resetReq.userEmail } }] }
          ]
        }
      });

      return updated;
    });

    // Notify user
    await NotificationService.createNotification({
      userId: resetReq.userId,
      title: 'Password Reset Rejected',
      message: 'Your password reset request has been rejected.',
      type: 'password_reset_rejected',
      requestId: resetReq.id
    });

    await auditLog(activeUser.id, 'PASSWORD_RESET_REJECTED', 'auth', `Rejected password reset request for user ${resetReq.userEmail}`, req.ip);
    await emailService.sendPasswordReset(resetReq.userEmail, resetReq.userName, false, '', { userId: resetReq.userId, actorId: activeUser.id, recordId: resetReq.id });

    return { message: 'Password reset request rejected', data: updatedRequest };
  });

  // Step 5: Get Notifications for user/admin (read-only query; scheduled alerts run in background worker)
  getNotifications = this.handleRequest(async (req: AuthRequest) => {
    const activeUser = req.user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };

    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || isAdminRole(activeUser.roles || []);

    const orClauses: Prisma.NotificationWhereInput[] = [{ userId: activeUser.id }];
    if (isAdmin) {
      orClauses.push({ targetRole: 'admin', userId: null });
      orClauses.push({ targetRole: 'super admin', userId: null });
    }

    const where: Prisma.NotificationWhereInput = {
      deletedAt: null,
      archivedAt: req.query.archived === 'true' ? { not: null } : null,
      ...(req.query.unreadOnly === 'true' ? { isRead: false } : {}),
      OR: orClauses,
    };

    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const rawNotifs = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit
    });

    const enriched = await Promise.all(
      rawNotifs.map(async (n) => {
        const validation = await NotificationService.validateNotificationEntity(n);
        return {
          ...n,
          isValidEntity: validation.isValid,
          targetRoute: validation.targetRoute,
          entityType: validation.entityType,
          lifecycleState: validation.status
        };
      })
    );

    return enriched;
  });

  getUnreadCount = this.handleRequest(async (req: AuthRequest) => {
    const activeUser = req.user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };

    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || isAdminRole(activeUser.roles || []);

    const orClauses: Prisma.NotificationWhereInput[] = [{ userId: activeUser.id }];
    if (isAdmin) {
      orClauses.push({ targetRole: 'admin', userId: null });
      orClauses.push({ targetRole: 'super admin', userId: null });
    }

    const where: Prisma.NotificationWhereInput = {
      isRead: false,
      archivedAt: null,
      deletedAt: null,
      OR: orClauses,
    };

    if (isAdmin) {
      where.OR.push({ targetRole: 'admin', userId: null });
      where.OR.push({ targetRole: 'super admin', userId: null });
    }

    const notifCount = await prisma.notification.count({ where });

    let pendingResets = 0;
    if (isAdmin) {
      pendingResets = await prisma.passwordResetRequest.count({ where: { status: 'Pending' } });
    }

    return { count: notifCount + pendingResets, notifications: notifCount, passwordResets: pendingResets };
  });

  updateNotification = this.handleRequest(async (req: AuthRequest) => {
    const activeUser = req.user;
    if (!activeUser?.id) throw { status: 401, message: 'Unauthorized' };

    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || isAdminRole(activeUser.roles || []);

    const action = req.body.action;
    const data = action === 'read' ? { isRead: true }
      : action === 'archive' ? { archivedAt: new Date(), isRead: true }
      : action === 'resolve' ? { archivedAt: new Date(), isRead: true }
      : action === 'delete' ? { deletedAt: new Date() }
      : null;
    if (!data) throw { status: 400, message: 'Action must be read, archive, resolve, or delete' };

    const whereOr: Prisma.NotificationWhereInput[] = [{ userId: activeUser.id }];
    if (isAdmin) {
      whereOr.push({ targetRole: 'admin', userId: null });
      whereOr.push({ targetRole: 'super admin', userId: null });
    }

    const result = await prisma.notification.updateMany({
      where: {
        id: this.getParam(req, 'id'),
        deletedAt: null,
        OR: whereOr
      },
      data
    });

    if (!result.count) throw { status: 404, message: 'Notification not found' };
    return { success: true };
  });

  // Step 6: Mark Notifications as Read
  markAllRead = this.handleRequest(async (req: AuthRequest) => {
    const activeUser = req.user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };

    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || isAdminRole(activeUser.roles || []);

    const orClauses: Prisma.NotificationWhereInput[] = [{ userId: activeUser.id }];
    if (isAdmin) {
      orClauses.push({ targetRole: 'admin', userId: null });
      orClauses.push({ targetRole: 'super admin', userId: null });
    }

    const where: Prisma.NotificationWhereInput = {
      isRead: false,
      archivedAt: null,
      deletedAt: null,
      OR: orClauses,
    };

    if (isAdmin) {
      where.OR.push({ targetRole: 'admin', userId: null });
      where.OR.push({ targetRole: 'super admin', userId: null });
    }

    await prisma.notification.updateMany({
      where,
      data: { isRead: true }
    });

    return { message: 'All notifications marked as read' };
  });
}

