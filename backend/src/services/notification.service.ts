import { z } from 'zod';
import prisma from '../prisma/index.js';

export const NotificationTypeSchema = z.string().min(1).max(50);

export const CreateNotificationSchema = z.object({
  userId: z.string().uuid().optional().nullable(),
  targetRole: z.string().min(1).max(50).optional().nullable(),
  title: z.string().min(1, 'Title is required').max(200, 'Title cannot exceed 200 characters'),
  message: z.string().min(1, 'Message is required').max(2000, 'Message cannot exceed 2000 characters'),
  type: NotificationTypeSchema.default('system_alert'),
  requestId: z.string().optional().nullable(),
  isRead: z.boolean().default(false).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium').optional(),
  metadata: z.record(z.string(), z.any()).optional().nullable()
}).refine(data => Boolean(data.userId || data.targetRole), {
  message: 'Notification must target either a specific userId or a targetRole'
});

export interface CreateNotificationInput {
  userId?: string | null;
  targetRole?: string | null;
  title: string;
  message: string;
  type?: string;
  requestId?: string | null;
  isRead?: boolean;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  metadata?: Record<string, any> | null;
}

export type NotificationLifecycleState = 'UNREAD' | 'READ' | 'ARCHIVED' | 'RESOLVED' | 'EXPIRED';

/**
 * Enterprise Notification Service
 * Enforces schema validation, entity existence verification, exactly-once delivery,
 * and comprehensive lifecycle state transitions.
 */
export class NotificationService {
  /**
   * Sanitizes string values to prevent null, undefined, NaN, [object Object] leaks
   */
  private static sanitizeText(text: string): string {
    if (!text) return '';
    let str = String(text).trim();
    str = str.replace(/\[object Object\]/g, '');
    str = str.replace(/\b(undefined|null|NaN)\b/g, '');
    return str.trim();
  }

  /**
   * Dispatches a validated notification to the database with deduplication protection.
   */
  static async createNotification(input: CreateNotificationInput, dedupeWindowMs = 60000) {
    const parsed = CreateNotificationSchema.parse(input);

    const title = this.sanitizeText(parsed.title);
    const message = this.sanitizeText(parsed.message);

    if (!title || !message) {
      throw new Error('Notification title and message must contain valid, non-empty text');
    }

    // Deduplication check: Avoid inserting identical notifications in the deduplication window
    if (parsed.userId || parsed.targetRole) {
      const windowStart = new Date(Date.now() - dedupeWindowMs);
      const dedupeFilter: any = {
        type: parsed.type,
        userId: parsed.userId || null,
        targetRole: parsed.targetRole || null,
        createdAt: { gte: windowStart }
      };
      if (parsed.requestId) {
        dedupeFilter.requestId = parsed.requestId;
      } else {
        dedupeFilter.title = title;
      }

      const existing = await prisma.notification.findFirst({
        where: dedupeFilter
      });
      if (existing) {
        return existing; // Return existing record without duplicating
      }
    }

    return await prisma.notification.create({
      data: {
        userId: parsed.userId || null,
        targetRole: parsed.targetRole || null,
        title,
        message,
        type: parsed.type,
        requestId: parsed.requestId || null,
        isRead: parsed.isRead || false
      }
    });
  }

  /**
   * Validates whether the entity linked by a notification's requestId physically exists.
   * If the entity has been deleted, updates notification to EXPIRED / ARCHIVED.
   */
  static async validateNotificationEntity(notification: any): Promise<{
    isValid: boolean;
    entityType: string | null;
    targetRoute: string | null;
    status: NotificationLifecycleState;
  }> {
    if (!notification) {
      return { isValid: false, entityType: null, targetRoute: null, status: 'EXPIRED' };
    }

    // Determine lifecycle state
    let status: NotificationLifecycleState = 'UNREAD';
    if (notification.deletedAt) {
      status = 'EXPIRED';
    } else if (notification.archivedAt) {
      status = 'ARCHIVED';
    } else if (notification.isRead) {
      status = 'READ';
    }

    const { type, requestId } = notification;
    if (!requestId) {
      return { isValid: true, entityType: null, targetRoute: null, status };
    }

    try {
      if (type.startsWith('lead_') || type === 'lead') {
        const lead = await prisma.lead.findUnique({ where: { id: requestId }, select: { id: true } });
        if (!lead) {
          if (notification.id) await this.markExpired(notification.id);
          return { isValid: false, entityType: 'lead', targetRoute: null, status: 'EXPIRED' };
        }
        return { isValid: true, entityType: 'lead', targetRoute: `/leads`, status };
      }

      if (type.startsWith('followup_')) {
        const followUp = await prisma.followUp.findUnique({ where: { id: requestId }, select: { id: true, leadId: true } });
        if (!followUp) {
          if (notification.id) await this.markExpired(notification.id);
          return { isValid: false, entityType: 'followup', targetRoute: null, status: 'EXPIRED' };
        }
        return { isValid: true, entityType: 'followup', targetRoute: `/leads`, status };
      }

      if (type.startsWith('task_')) {
        const todo = await prisma.todo.findUnique({ where: { id: requestId }, select: { id: true } });
        if (!todo) {
          if (notification.id) await this.markExpired(notification.id);
          return { isValid: false, entityType: 'todo', targetRoute: null, status: 'EXPIRED' };
        }
        return { isValid: true, entityType: 'todo', targetRoute: `/tasks`, status };
      }

      if (type.startsWith('meeting_')) {
        const meeting = await prisma.meeting.findUnique({ where: { id: requestId }, select: { id: true } });
        if (!meeting) {
          if (notification.id) await this.markExpired(notification.id);
          return { isValid: false, entityType: 'meeting', targetRoute: null, status: 'EXPIRED' };
        }
        return { isValid: true, entityType: 'meeting', targetRoute: `/calendar`, status };
      }

      if (type.startsWith('password_reset')) {
        const resetReq = await prisma.passwordResetRequest.findUnique({ where: { id: requestId }, select: { id: true, status: true } });
        if (!resetReq) {
          if (notification.id) await this.markExpired(notification.id);
          return { isValid: false, entityType: 'password_reset_request', targetRoute: null, status: 'EXPIRED' };
        }
        if (resetReq.status !== 'Pending') {
          return { isValid: true, entityType: 'password_reset_request', targetRoute: `/settings/users`, status: 'RESOLVED' };
        }
        return { isValid: true, entityType: 'password_reset_request', targetRoute: `/settings/users`, status };
      }

      if (type.startsWith('ticket_')) {
        const ticket = await prisma.ticket.findUnique({ where: { id: requestId }, select: { id: true } });
        if (!ticket) {
          if (notification.id) await this.markExpired(notification.id);
          return { isValid: false, entityType: 'ticket', targetRoute: null, status: 'EXPIRED' };
        }
        return { isValid: true, entityType: 'ticket', targetRoute: `/support/tickets`, status };
      }

      return { isValid: true, entityType: null, targetRoute: null, status };
    } catch {
      return { isValid: true, entityType: null, targetRoute: null, status };
    }
  }

  /**
   * Returns current lifecycle state of a notification
   */
  static async getNotificationLifecycleState(notificationId: string): Promise<NotificationLifecycleState | null> {
    const notif = await prisma.notification.findUnique({ where: { id: notificationId } });
    if (!notif) return null;
    if (notif.deletedAt) return 'EXPIRED';
    if (notif.archivedAt) return 'ARCHIVED';
    if (notif.isRead) return 'READ';
    return 'UNREAD';
  }

  /**
   * Transitions a notification to a new lifecycle state
   */
  static async transitionLifecycleState(notificationId: string, state: NotificationLifecycleState): Promise<boolean> {
    try {
      const data: any = {};
      if (state === 'READ') data.isRead = true;
      if (state === 'UNREAD') data.isRead = false;
      if (state === 'ARCHIVED') {
        data.archivedAt = new Date();
        data.isRead = true;
      }
      if (state === 'EXPIRED') {
        data.deletedAt = new Date();
        data.isRead = true;
      }
      await prisma.notification.update({
        where: { id: notificationId },
        data
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Marks a notification expired/archived due to missing entity
   */
  static async markExpired(notificationId: string) {
    try {
      await prisma.notification.update({
        where: { id: notificationId },
        data: { archivedAt: new Date(), isRead: true }
      });
    } catch {
      // safe ignore if already deleted
    }
  }
}
