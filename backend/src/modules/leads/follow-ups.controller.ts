import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { resetFollowUpReminderLogs } from '../../services/follow-up-reminder.service.js';
import { getOwnershipFilter, findScopedOrThrow, isUnrestrictedScope } from '../../utils/auth-helper.js';

export function computeFollowUpDynamicStatus(followUp: { scheduledAt: Date | string; completedAt?: Date | string | null; status: string }): 'PENDING' | 'DUE_TODAY' | 'OVERDUE' | 'COMPLETED' | 'CANCELLED' {
  if (followUp.status === 'COMPLETED') return 'COMPLETED';
  if (followUp.status === 'CANCELLED') return 'CANCELLED';

  const scheduled = new Date(followUp.scheduledAt);
  const now = new Date();

  // Check if overdue (scheduled in the past, earlier than start of today)
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (scheduled.getTime() < startOfToday.getTime()) {
    return 'OVERDUE';
  } else if (scheduled.getTime() >= startOfToday.getTime() && scheduled.getTime() <= endOfToday.getTime()) {
    return 'DUE_TODAY';
  }

  return 'PENDING';
}

export async function syncLeadNextFollowUpAt(tx: any, leadId: string) {
  const nextFollowUp = await tx.followUp.findFirst({
    where: {
      leadId,
      status: 'PENDING'
    },
    orderBy: { scheduledAt: 'asc' }
  });

  await tx.lead.update({
    where: { id: leadId },
    data: {
      nextFollowUpAt: nextFollowUp ? nextFollowUp.scheduledAt : null
    }
  });
}

export async function getOrCreateFollowUpTodoGroup(tx: any) {
  let group = await tx.todoGroup.findFirst({
    where: { name: { equals: 'Lead Follow-Ups', mode: 'insensitive' } }
  });

  if (!group) {
    group = await tx.todoGroup.create({
      data: {
        name: 'Lead Follow-Ups',
        description: 'Tasks automatically synchronized with Lead follow-up activities',
        color: 'emerald'
      }
    });
  }

  return group;
}

export class FollowUpsController extends BaseController {
  getByLeadId = this.handleRequest(async (req: Request) => {
    const leadId = this.getParam(req, 'leadId');
    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    await findScopedOrThrow(prisma.lead, leadId, ownershipFilter, 'Lead');

    const followUps = await prisma.followUp.findMany({
      where: { leadId },
      include: {
        assignee: {
          select: { id: true, firstName: true, lastName: true, email: true }
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true }
        },
        linkedTodo: {
          select: { id: true, status: true, progress: true, dueDate: true, priority: true }
        }
      },
      orderBy: { scheduledAt: 'desc' }
    });

    return followUps.map(f => ({
      ...f,
      dynamicStatus: computeFollowUpDynamicStatus(f)
    }));
  });

  create = this.handleRequest(async (req: Request) => {
    const leadId = this.getParam(req, 'leadId');
    const { title, comment, scheduledAt, assignedTo, priority = 'Medium', reminderNotes } = req.body;

    if (!title || !title.trim()) {
      throw { status: 400, message: 'Follow-Up Title is required' };
    }
    if (!scheduledAt) {
      throw { status: 400, message: 'Scheduled Date & Time is required' };
    }

    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    await findScopedOrThrow(prisma.lead, leadId, ownershipFilter, 'Lead');

    const activeUser = (req as any).user;
    const scheduledDate = new Date(scheduledAt);
    if (isNaN(scheduledDate.getTime())) {
      throw { status: 400, message: 'Invalid Scheduled Date & Time' };
    }

    // Duplicate protection check within 15-minute window
    const windowMs = 15 * 60 * 1000;
    const minTime = new Date(scheduledDate.getTime() - windowMs);
    const maxTime = new Date(scheduledDate.getTime() + windowMs);

    const existingDuplicate = await prisma.followUp.findFirst({
      where: {
        leadId,
        title: { equals: title.trim(), mode: 'insensitive' },
        status: 'PENDING',
        assignedTo: assignedTo || undefined,
        scheduledAt: { gte: minTime, lte: maxTime }
      }
    });

    if (existingDuplicate) {
      throw {
        status: 400,
        message: `A duplicate follow-up ("${existingDuplicate.title}") is already pending around this time.`
      };
    }

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: { id: true, title: true, companyName: true, contactPerson: true }
    });
    if (!lead) throw { status: 404, message: 'Lead not found' };

    const leadName = lead.contactPerson || lead.companyName || lead.title || 'Lead';

    const result = await prisma.$transaction(async (tx) => {
      const todoGroup = await getOrCreateFollowUpTodoGroup(tx);

      // 1. Create linked Todo
      const fullDescription = [
        comment?.trim() || '',
        reminderNotes ? `Reminder Notes: ${reminderNotes.trim()}` : ''
      ].filter(Boolean).join('\n\n') || `Follow-up with ${leadName}`;

      const todo = await tx.todo.create({
        data: {
          title: `Follow-Up: ${leadName} - ${title.trim()}`,
          description: fullDescription,
          dueDate: scheduledDate,
          priority: priority || 'Medium',
          status: 'Pending',
          progress: 0,
          groupId: todoGroup.id,
          creatorId: activeUser?.id || null,
          leadId: lead.id,
          source: 'LEAD_FOLLOWUP',
          assignees: assignedTo ? { connect: [{ id: assignedTo }] } : undefined
        }
      });

      // 2. Create FollowUp
      const followUp = await tx.followUp.create({
        data: {
          leadId: lead.id,
          title: title.trim(),
          comment: comment?.trim() || null,
          scheduledAt: scheduledDate,
          status: 'PENDING',
          priority: priority || 'Medium',
          assignedTo: assignedTo || null,
          linkedTodoId: todo.id,
          createdBy: activeUser?.id || null
        },
        include: {
          assignee: { select: { id: true, firstName: true, lastName: true, email: true } },
          creator: { select: { id: true, firstName: true, lastName: true, email: true } },
          linkedTodo: true
        }
      });

      // 3. Link Todo.sourceId to FollowUp.id
      await tx.todo.update({
        where: { id: todo.id },
        data: { sourceId: followUp.id }
      });

      // 4. Update Lead.nextFollowUpAt
      await syncLeadNextFollowUpAt(tx, lead.id);

      // 5. Activity log
      let assigneeName = 'Unassigned';
      if (assignedTo) {
        const u = await tx.user.findUnique({ where: { id: assignedTo }, select: { firstName: true, lastName: true } });
        if (u) assigneeName = `${u.firstName || ''} ${u.lastName || ''}`.trim();
      }

      await tx.crmActivity.create({
        data: {
          leadId: lead.id,
          actorId: activeUser?.id || null,
          type: 'FOLLOW_UP_SCHEDULED',
          message: `Created Follow-Up: "${title.trim()}" scheduled for ${scheduledDate.toLocaleString()}`,
          metadata: {
            followUpId: followUp.id,
            title: title.trim(),
            scheduledAt: scheduledDate.toISOString(),
            assignedTo,
            assigneeName,
            priority
          }
        }
      });

      // 6. Notification for assigned user (Suppressed on self-assignment)
      if (assignedTo && assignedTo !== activeUser?.id) {
        const scheduledStr = scheduledDate.toLocaleString('en-US', {
          dateStyle: 'medium',
          timeStyle: 'short'
        });
        await tx.notification.create({
          data: {
            userId: assignedTo,
            title: 'New Follow-Up Assigned',
            message: `Lead:\n${leadName}\n\nTask:\n${title.trim()}\n\nDue:\n${scheduledStr}\n\nPriority:\n${priority || 'Medium'}`,
            type: 'followup_assigned',
            requestId: followUp.id
          }
        });
      }

      return {
        ...followUp,
        dynamicStatus: computeFollowUpDynamicStatus(followUp)
      };
    });

    return result;
  });

  update = this.handleRequest(async (req: Request) => {
    const leadId = this.getParam(req, 'leadId');
    const id = this.getParam(req, 'id');
    const { title, comment, scheduledAt, assignedTo, priority } = req.body;

    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    const lead = await findScopedOrThrow<any>(prisma.lead, leadId, ownershipFilter, 'Lead');

    const existing = await prisma.followUp.findUnique({
      where: { id },
      include: { linkedTodo: true }
    });
    if (!existing || existing.leadId !== leadId) {
      throw { status: 404, message: 'Follow-Up not found' };
    }

    const activeUser = (req as any).user;
    if (
      !isUnrestrictedScope(ownershipFilter) &&
      existing.assignedTo !== activeUser?.id &&
      existing.createdBy !== activeUser?.id &&
      lead.assignedUserId !== activeUser?.id
    ) {
      throw { status: 403, message: 'You do not have permission to update this follow-up' };
    }
    const scheduledDate = scheduledAt ? new Date(scheduledAt) : existing.scheduledAt;

    const result = await prisma.$transaction(async (tx) => {
      const followUp = await tx.followUp.update({
        where: { id },
        data: {
          title: title !== undefined ? title.trim() : existing.title,
          comment: comment !== undefined ? comment?.trim() : existing.comment,
          scheduledAt: scheduledDate,
          assignedTo: assignedTo !== undefined ? assignedTo : existing.assignedTo,
          priority: priority || existing.priority,
          updatedBy: activeUser?.id || null
        },
        include: {
          assignee: { select: { id: true, firstName: true, lastName: true, email: true } },
          creator: { select: { id: true, firstName: true, lastName: true, email: true } },
          linkedTodo: true
        }
      });

      // Synchronize linked Todo / Recover legacy follow-ups
      if (existing.linkedTodoId) {
        await tx.todo.update({
          where: { id: existing.linkedTodoId },
          data: {
            title: title ? `Follow-Up: ${title.trim()}` : undefined,
            description: comment !== undefined ? comment?.trim() : undefined,
            dueDate: scheduledDate,
            priority: priority || undefined,
            assignees: assignedTo ? {
              set: [],
              connect: [{ id: assignedTo }]
            } : assignedTo === null ? {
              set: []
            } : undefined
          }
        });
      } else {
        // Legacy Follow-Up Recovery: Automatically and silently create and link Todo
        const recoveredTodo = await tx.todo.create({
          data: {
            title: `Follow-Up: ${followUp.title}`,
            description: followUp.comment || undefined,
            dueDate: scheduledDate,
            priority: followUp.priority || 'Medium',
            status: followUp.status === 'COMPLETED' ? 'Completed' : followUp.status === 'CANCELLED' ? 'Cancelled' : followUp.status === 'IN_PROGRESS' ? 'In Progress' : 'Pending',
            source: 'LEAD_FOLLOWUP',
            creatorId: followUp.createdBy || activeUser?.id || undefined,
            assignees: followUp.assignedTo ? { connect: [{ id: followUp.assignedTo }] } : undefined
          }
        });
        await tx.followUp.update({
          where: { id: followUp.id },
          data: { linkedTodoId: recoveredTodo.id }
        });
      }

      await syncLeadNextFollowUpAt(tx, leadId);

      await tx.crmActivity.create({
        data: {
          leadId,
          actorId: activeUser?.id || null,
          type: 'FOLLOW_UP_UPDATED',
          message: `Updated Follow-Up: "${followUp.title}" (Scheduled: ${scheduledDate.toLocaleString()})`,
          metadata: {
            followUpId: followUp.id,
            title: followUp.title,
            scheduledAt: scheduledDate.toISOString(),
            assignedTo: followUp.assignedTo
          }
        }
      });

      // Notification on reschedule or reassignment
      const isRescheduled = scheduledAt && new Date(scheduledAt).getTime() !== new Date(existing.scheduledAt).getTime();
      const isReassigned = assignedTo !== undefined && assignedTo !== existing.assignedTo;
      const targetUser = assignedTo || existing.assignedTo;

      if (isRescheduled || isReassigned) {
        await resetFollowUpReminderLogs(tx, id);
      }

      if (targetUser) {
        const lead = await tx.lead.findUnique({ where: { id: leadId }, select: { contactPerson: true, companyName: true, title: true } });
        const leadName = lead?.contactPerson || lead?.companyName || lead?.title || 'Lead';
        const newScheduledStr = scheduledDate.toLocaleString('en-US', {
          dateStyle: 'medium',
          timeStyle: 'short'
        });

        if (isReassigned && assignedTo && assignedTo !== activeUser?.id) {
          await tx.notification.create({
            data: {
              userId: assignedTo,
              title: 'New Follow-Up Assigned',
              message: `Lead:\n${leadName}\n\nTask:\n${followUp.title}\n\nDue:\n${newScheduledStr}\n\nPriority:\n${followUp.priority || 'Medium'}`,
              type: 'followup_assigned',
              requestId: followUp.id
            }
          });
        } else if (isRescheduled && targetUser !== activeUser?.id) {
          await tx.notification.create({
            data: {
              userId: targetUser,
              title: 'Follow-Up Rescheduled',
              message: `Lead:\n${leadName}\n\nTask:\n${followUp.title}\n\nNew Due:\n${newScheduledStr}\n\nPriority:\n${followUp.priority || 'Medium'}`,
              type: 'followup_rescheduled',
              requestId: followUp.id
            }
          });
        }
      }

      return {
        ...followUp,
        dynamicStatus: computeFollowUpDynamicStatus(followUp)
      };
    });

    return result;
  });

  markComplete = this.handleRequest(async (req: Request) => {
    const leadId = this.getParam(req, 'leadId');
    const id = this.getParam(req, 'id');

    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    const lead = await findScopedOrThrow<any>(prisma.lead, leadId, ownershipFilter, 'Lead');

    const existing = await prisma.followUp.findUnique({
      where: { id },
      include: { linkedTodo: true }
    });
    if (!existing || existing.leadId !== leadId) {
      throw { status: 404, message: 'Follow-Up not found' };
    }

    const activeUser = (req as any).user;
    if (
      !isUnrestrictedScope(ownershipFilter) &&
      existing.assignedTo !== activeUser?.id &&
      existing.createdBy !== activeUser?.id &&
      lead.assignedUserId !== activeUser?.id
    ) {
      throw { status: 403, message: 'You do not have permission to complete this follow-up' };
    }
    const completedAt = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const followUp = await tx.followUp.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedAt,
          updatedBy: activeUser?.id || null
        },
        include: {
          assignee: { select: { id: true, firstName: true, lastName: true, email: true } },
          creator: { select: { id: true, firstName: true, lastName: true, email: true } },
          linkedTodo: true
        }
      });

      if (existing.linkedTodoId) {
        await tx.todo.update({
          where: { id: existing.linkedTodoId },
          data: {
            status: 'Completed',
            progress: 100
          }
        });
      }

      await syncLeadNextFollowUpAt(tx, leadId);

      await tx.crmActivity.create({
        data: {
          leadId,
          actorId: activeUser?.id || null,
          type: 'FOLLOW_UP_COMPLETED',
          message: `Completed Follow-Up: "${followUp.title}"`,
          metadata: {
            followUpId: followUp.id,
            completedAt: completedAt.toISOString()
          }
        }
      });

      // Notification on completion
      const notifyUsers = new Set<string>();
      if (existing.createdBy && existing.createdBy !== activeUser?.id) notifyUsers.add(existing.createdBy);
      if (existing.assignedTo && existing.assignedTo !== activeUser?.id) notifyUsers.add(existing.assignedTo);
      const lead = await tx.lead.findUnique({ where: { id: leadId }, select: { contactPerson: true, companyName: true, title: true } });
      const leadName = lead?.contactPerson || lead?.companyName || lead?.title || 'Lead';

      for (const uid of notifyUsers) {
        await tx.notification.create({
          data: {
            userId: uid,
            title: 'Follow-Up Completed',
            message: `"${followUp.title}" - Lead: ${leadName}`,
            type: 'followup_completed',
            requestId: followUp.id
          }
        });
      }

      return {
        ...followUp,
        dynamicStatus: 'COMPLETED'
      };
    });

    return result;
  });

  cancel = this.handleRequest(async (req: Request) => {
    const leadId = this.getParam(req, 'leadId');
    const id = this.getParam(req, 'id');

    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    const lead = await findScopedOrThrow<any>(prisma.lead, leadId, ownershipFilter, 'Lead');

    const existing = await prisma.followUp.findUnique({
      where: { id },
      include: { linkedTodo: true }
    });
    if (!existing || existing.leadId !== leadId) {
      throw { status: 404, message: 'Follow-Up not found' };
    }

    const activeUser = (req as any).user;
    if (
      !isUnrestrictedScope(ownershipFilter) &&
      existing.assignedTo !== activeUser?.id &&
      existing.createdBy !== activeUser?.id &&
      lead.assignedUserId !== activeUser?.id
    ) {
      throw { status: 403, message: 'You do not have permission to cancel this follow-up' };
    }

    const result = await prisma.$transaction(async (tx) => {
      const followUp = await tx.followUp.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          updatedBy: activeUser?.id || null
        },
        include: {
          assignee: { select: { id: true, firstName: true, lastName: true, email: true } },
          creator: { select: { id: true, firstName: true, lastName: true, email: true } },
          linkedTodo: true
        }
      });

      if (existing.linkedTodoId) {
        await tx.todo.update({
          where: { id: existing.linkedTodoId },
          data: {
            status: 'Cancelled'
          }
        });
      }

      await syncLeadNextFollowUpAt(tx, leadId);

      await tx.crmActivity.create({
        data: {
          leadId,
          actorId: activeUser?.id || null,
          type: 'FOLLOW_UP_CANCELLED',
          message: `Cancelled Follow-Up: "${followUp.title}"`,
          metadata: {
            followUpId: followUp.id
          }
        }
      });

      // Notification on cancellation
      const notifyUsers = new Set<string>();
      if (existing.createdBy && existing.createdBy !== activeUser?.id) notifyUsers.add(existing.createdBy);
      if (existing.assignedTo && existing.assignedTo !== activeUser?.id) notifyUsers.add(existing.assignedTo);
      const lead = await tx.lead.findUnique({ where: { id: leadId }, select: { contactPerson: true, companyName: true, title: true } });
      const leadName = lead?.contactPerson || lead?.companyName || lead?.title || 'Lead';

      for (const uid of notifyUsers) {
        await tx.notification.create({
          data: {
            userId: uid,
            title: 'Follow-Up Cancelled',
            message: `"${followUp.title}" - Lead: ${leadName}`,
            type: 'followup_cancelled',
            requestId: followUp.id
          }
        });
      }

      return {
        ...followUp,
        dynamicStatus: 'CANCELLED'
      };
    });

    return result;
  });
}
