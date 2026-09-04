import { Request, Response } from 'express';
import prisma from '../../prisma/index.js';
import { BaseController } from '../../controllers/base.controller.js';
import { getScopedRecords } from '../../utils/auth-helper.js';
import { isSuperRole } from '../../permissions/index.js';
import { emailService } from '../../services/email.service.js';
import { syncLeadNextFollowUpAt } from '../leads/follow-ups.controller.js';

export class TodosController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { status, priority, groupId, assigneeId, search } = req.query;
    
    await prisma.todo.updateMany({
      where: { dueDate: { lt: new Date() }, progress: { lt: 100 }, status: { notIn: ['Completed', 'Cancelled', 'Overdue'] } },
      data: { status: 'Overdue' },
    });
    const user = (req as any).user;
    const todoScope = await getScopedRecords(user, 'todos');
    const where: any = { ...todoScope };
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (groupId) where.groupId = groupId;
    if (!todoScope.assignees && assigneeId) {
      where.assignees = {
        some: { id: assigneeId as string }
      };
    }
    if (search) {
      where.OR = [
        { title: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } }
      ];
    }

    return await prisma.todo.findMany({
      where,
      include: {
        group: true,
        lead: {
          select: { id: true, title: true, companyName: true, contactPerson: true }
        },
        assignees: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  getById = this.handleRequest(async (req: Request) => {
    return await prisma.todo.findUnique({
      where: { id: req.params.id },
      include: {
        group: true,
        lead: {
          select: { id: true, title: true, companyName: true, contactPerson: true }
        },
        assignees: true,
        followUp: true
      }
    });
  });

  create = this.handleRequest(async (req: Request) => {
    const { id, assigneeIds, ...data } = req.body;
    const creatorId = (req as any).user?.id;
    if (!creatorId) throw { status: 401, message: 'Unauthorized' };
    const assignees = Array.isArray(assigneeIds) ? assigneeIds : [];
    const todo = await prisma.todo.create({
      data: {
        ...data,
        creatorId,
        status: data.status || 'Pending',
        assignees: assignees.length ? { connect: assignees.map((id: string) => ({ id })) } : undefined
      },
      include: {
        group: true,
        assignees: true
      }
    });
    if (assignees.length) await prisma.notification.createMany({ data: assignees.map((userId: string) => ({
      userId, title: 'Task assigned', message: todo.title, type: 'task_assigned', requestId: todo.id,
    })) });
    await Promise.all(todo.assignees.map(assignee => emailService.sendTaskAssignment(assignee.email, todo.title, {
      userId: assignee.id, actorId: creatorId, recordId: todo.id,
    })));
    return todo;
  });

  update = this.handleRequest(async (req: Request) => {
    const existing = await prisma.todo.findUnique({
      where: { id: req.params.id },
      include: { assignees: true }
    });
    if (!existing) throw { status: 404, message: 'Todo not found' };

    const activeUser = (req as any).user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };

    const isAssigned = existing.assignees.some(a => a.id === activeUser.id);
    const hasAdminPerm = isSuperRole(activeUser.roles || []) || 
      ((activeUser.permissions || []).some((p: string) => ['todo.update', 'todo.manage'].includes(p)));

    if (!isAssigned && !hasAdminPerm) {
      throw { status: 403, message: 'You do not have access to update this todo' };
    }

    const { id, assigneeIds, progress, ...data } = req.body;

    if (assigneeIds !== undefined && !hasAdminPerm) {
      const currentAssigneeIds = existing.assignees.map(a => a.id).sort();
      const newAssigneeIds = [...assigneeIds].sort();
      if (JSON.stringify(currentAssigneeIds) !== JSON.stringify(newAssigneeIds)) {
        throw { status: 403, message: 'Reassigning todos requires administrative permissions' };
      }
    }

    const normalizedProgress = progress === undefined ? existing.progress : Math.max(0, Math.min(100, Number(progress)));
    const status = data.status === 'Cancelled' ? 'Cancelled'
      : (data.status === 'Completed' || normalizedProgress === 100) ? 'Completed'
      : data.status === 'In Progress' ? 'In Progress'
      : data.status === 'Pending' ? 'Pending'
      : normalizedProgress > 0 ? 'In Progress'
      : data.status || existing.status || 'Pending';

    const todo = await prisma.todo.update({
      where: { id: req.params.id },
      data: {
        ...data,
        progress: normalizedProgress,
        status,
        assignees: (assigneeIds && hasAdminPerm) ? {
          set: [],
          connect: assigneeIds.map((id: string) => ({ id }))
        } : undefined
      },
      include: {
        group: true,
        assignees: true
      }
    });

    // Bidirectional sync with linked FollowUp
    try {
      const linkedFollowUp = await prisma.followUp.findFirst({
        where: {
          OR: [
            { linkedTodoId: req.params.id },
            ...(existing.sourceId ? [{ id: existing.sourceId }] : [])
          ]
        }
      });

      if (linkedFollowUp) {
        if (status === 'Completed' && linkedFollowUp.status !== 'COMPLETED') {
          await prisma.followUp.update({
            where: { id: linkedFollowUp.id },
            data: { status: 'COMPLETED', completedAt: new Date(), updatedBy: activeUser.id }
          });
          await syncLeadNextFollowUpAt(prisma, linkedFollowUp.leadId);
          await prisma.crmActivity.create({
            data: {
              leadId: linkedFollowUp.leadId,
              actorId: activeUser.id,
              type: 'FOLLOW_UP_COMPLETED',
              message: `Completed Follow-Up from synchronized Task: "${todo.title}"`,
              metadata: { followUpId: linkedFollowUp.id, todoId: todo.id }
            }
          });
        } else if (status === 'Cancelled' && linkedFollowUp.status !== 'CANCELLED') {
          await prisma.followUp.update({
            where: { id: linkedFollowUp.id },
            data: { status: 'CANCELLED', updatedBy: activeUser.id }
          });
          await syncLeadNextFollowUpAt(prisma, linkedFollowUp.leadId);
          await prisma.crmActivity.create({
            data: {
              leadId: linkedFollowUp.leadId,
              actorId: activeUser.id,
              type: 'FOLLOW_UP_CANCELLED',
              message: `Cancelled Follow-Up from synchronized Task: "${todo.title}"`,
              metadata: { followUpId: linkedFollowUp.id, todoId: todo.id }
            }
          });
        } else if (status === 'In Progress' && linkedFollowUp.status !== 'IN_PROGRESS') {
          await prisma.followUp.update({
            where: { id: linkedFollowUp.id },
            data: { status: 'IN_PROGRESS', updatedBy: activeUser.id }
          });
          await syncLeadNextFollowUpAt(prisma, linkedFollowUp.leadId);
        } else if (status === 'Pending' && linkedFollowUp.status !== 'PENDING') {
          await prisma.followUp.update({
            where: { id: linkedFollowUp.id },
            data: { status: 'PENDING', completedAt: null, updatedBy: activeUser.id }
          });
          await syncLeadNextFollowUpAt(prisma, linkedFollowUp.leadId);
        } else if (data.dueDate && new Date(data.dueDate).getTime() !== new Date(linkedFollowUp.scheduledAt).getTime()) {
          await prisma.followUp.update({
            where: { id: linkedFollowUp.id },
            data: { scheduledAt: new Date(data.dueDate), updatedBy: activeUser.id }
          });
          await syncLeadNextFollowUpAt(prisma, linkedFollowUp.leadId);
        }
      }
    } catch (syncErr) {
      console.error("Error during Todo -> FollowUp sync:", syncErr);
    }

    if (status === 'Completed' && existing.status !== 'Completed' && existing.creatorId) await prisma.notification.create({ data: {
      userId: existing.creatorId, title: 'Task completed', message: existing.title,
      type: 'task_completed', requestId: existing.id,
    } });
    return todo;
  });

  delete = this.handleRequest(async (req: Request) => {
    return await prisma.todo.delete({
      where: { id: req.params.id }
    });
  });
}
