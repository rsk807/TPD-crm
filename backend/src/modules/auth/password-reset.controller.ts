import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import prisma from '../../prisma/index.js';
import { BaseController } from '../../controllers/base.controller.js';
import { auditLog } from '../../utils/audit.js';
import { emailService } from '../../services/email.service.js';
import { isSuperRole } from '../../permissions/index.js';

import { NotificationService } from '../../services/notification.service.js';

export class PasswordResetController extends BaseController {
  // Step 1: User Requests Password Reset
  requestReset = this.handleRequest(async (req: Request) => {
    const { email } = req.body;
    if (!email) throw { status: 400, message: 'Email is required' };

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
  listRequests = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || (activeUser.roles || []).some((r: string) => r.toLowerCase().includes('admin'));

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
  approveReset = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || (activeUser.roles || []).some((r: string) => r.toLowerCase().includes('admin'));

    if (!isAdmin) {
      throw { status: 403, message: 'Only Admins can approve password reset requests' };
    }

    const resetReq = await prisma.passwordResetRequest.findUnique({
      where: { id: req.params.id }
    });

    if (!resetReq) throw { status: 404, message: 'Password reset request not found' };
    if (resetReq.status !== 'Pending') {
      throw { status: 400, message: `Request has already been ${resetReq.status.toLowerCase()}` };
    }

    if (!isSuper && activeUser.id === resetReq.userId) {
      throw { status: 403, message: 'Users cannot approve their own password reset requests' };
    }

    const { newPassword } = req.body;
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      throw { status: 400, message: 'Password must be at least 8 characters long' };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update user password
    await prisma.user.update({
      where: { id: resetReq.userId },
      data: { password: hashedPassword }
    });

    // Update request status
    const updatedRequest = await prisma.passwordResetRequest.update({
      where: { id: resetReq.id },
      data: {
        status: 'Approved',
        approverId: activeUser.id,
        approvedAt: new Date()
      }
    });

    // Completely delete/resolve all admin notifications for this request
    await prisma.notification.deleteMany({
      where: {
        OR: [
          { requestId: resetReq.id },
          { AND: [{ type: 'password_reset' }, { message: { contains: resetReq.userEmail } }] }
        ]
      }
    });

    // Notify user
    await NotificationService.createNotification({
      userId: resetReq.userId,
      title: 'Password Reset Approved',
      message: 'Your password reset request has been approved. Please use the temporary password provided by your administrator.',
      type: 'password_reset_approved',
      requestId: resetReq.id
    });

    await auditLog(activeUser.id, 'PASSWORD_RESET_APPROVED', 'auth', `Approved password reset request for user ${resetReq.userEmail}`, req.ip);
    await emailService.sendPasswordReset(resetReq.userEmail, resetReq.userName, true, newPassword, { userId: resetReq.userId, actorId: activeUser.id, recordId: resetReq.id });

    return { message: 'Password reset request approved successfully', data: updatedRequest };
  });

  // Step 4: Admin Rejection
  rejectReset = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || (activeUser.roles || []).some((r: string) => r.toLowerCase().includes('admin'));

    if (!isAdmin) {
      throw { status: 403, message: 'Only Admins can reject password reset requests' };
    }

    const resetReq = await prisma.passwordResetRequest.findUnique({
      where: { id: req.params.id }
    });

    if (!resetReq) throw { status: 404, message: 'Password reset request not found' };
    if (resetReq.status !== 'Pending') {
      throw { status: 400, message: `Request has already been ${resetReq.status.toLowerCase()}` };
    }

    if (!isSuper && activeUser.id === resetReq.userId) {
      throw { status: 403, message: 'Users cannot reject their own password reset requests' };
    }

    const updatedRequest = await prisma.passwordResetRequest.update({
      where: { id: resetReq.id },
      data: {
        status: 'Rejected',
        approverId: activeUser.id,
        approvedAt: new Date()
      }
    });

    // Completely delete/resolve all admin notifications for this request
    await prisma.notification.deleteMany({
      where: {
        OR: [
          { requestId: resetReq.id },
          { AND: [{ type: 'password_reset' }, { message: { contains: resetReq.userEmail } }] }
        ]
      }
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

  // Step 5: Get Notifications for user/admin
  getNotifications = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };

    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || (activeUser.roles || []).some((r: string) => r.toLowerCase().includes('admin'));

    const where: any = {
      deletedAt: null,
      archivedAt: req.query.archived === 'true' ? { not: null } : null,
      OR: [
        { userId: activeUser.id }
      ]
    };

    if (req.query.unreadOnly === 'true') {
      where.isRead = false;
    }

    if (isAdmin) {
      where.OR.push({ targetRole: 'admin', userId: null });
      where.OR.push({ targetRole: 'super admin', userId: null });
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    try {
      // 1. Due Today FollowUps
      const dueTodayFollowUps = await prisma.followUp.findMany({
        where: {
          assignedTo: activeUser.id,
          status: { in: ['PENDING', 'IN_PROGRESS', 'DUE_TODAY'] },
          scheduledAt: { gte: startOfToday, lte: endOfToday }
        },
        include: { lead: { select: { contactPerson: true, companyName: true, title: true } } }
      });

      for (const f of dueTodayFollowUps) {
        const leadName = f.lead ? (f.lead.contactPerson || f.lead.companyName || f.lead.title) : 'Lead';
        await NotificationService.createNotification({
          userId: activeUser.id,
          title: 'Follow-Up Due Today',
          message: `"${f.title}" - Lead: ${leadName}`,
          type: 'followup_due_today',
          requestId: f.id
        });
      }

      // 2. Overdue FollowUps
      const overdueFollowUps = await prisma.followUp.findMany({
        where: {
          assignedTo: activeUser.id,
          status: { in: ['PENDING', 'IN_PROGRESS', 'OVERDUE'] },
          scheduledAt: { lt: startOfToday }
        },
        include: { lead: { select: { contactPerson: true, companyName: true, title: true } } }
      });

      for (const f of overdueFollowUps) {
        const leadName = f.lead ? (f.lead.contactPerson || f.lead.companyName || f.lead.title) : 'Lead';
        await NotificationService.createNotification({
          userId: activeUser.id,
          title: 'Follow-Up Overdue',
          message: `"${f.title}" - Lead: ${leadName}`,
          type: 'followup_overdue',
          requestId: f.id
        });
      }
    } catch (alertErr) {
      console.warn("Notification background check warning:", alertErr);
    }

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

  getUnreadCount = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };

    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || (activeUser.roles || []).some((r: string) => r.toLowerCase().includes('admin'));

    const where: any = {
      isRead: false,
      archivedAt: null,
      deletedAt: null,
      OR: [
        { userId: activeUser.id }
      ]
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

  updateNotification = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    if (!activeUser?.id) throw { status: 401, message: 'Unauthorized' };

    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || (activeUser.roles || []).some((r: string) => r.toLowerCase().includes('admin'));

    const action = req.body.action;
    const data = action === 'read' ? { isRead: true }
      : action === 'archive' ? { archivedAt: new Date(), isRead: true }
      : action === 'resolve' ? { archivedAt: new Date(), isRead: true }
      : action === 'delete' ? { deletedAt: new Date() }
      : null;
    if (!data) throw { status: 400, message: 'Action must be read, archive, resolve, or delete' };

    const whereOr: any[] = [{ userId: activeUser.id }];
    if (isAdmin) {
      whereOr.push({ targetRole: 'admin', userId: null });
      whereOr.push({ targetRole: 'super admin', userId: null });
    }

    const result = await prisma.notification.updateMany({
      where: {
        id: req.params.id,
        deletedAt: null,
        OR: whereOr
      },
      data
    });

    if (!result.count) throw { status: 404, message: 'Notification not found' };
    return { success: true };
  });

  // Step 6: Mark Notifications as Read
  markAllRead = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };

    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || (activeUser.roles || []).some((r: string) => r.toLowerCase().includes('admin'));

    const where: any = {
      isRead: false,
      archivedAt: null,
      deletedAt: null,
      OR: [
        { userId: activeUser.id }
      ]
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

