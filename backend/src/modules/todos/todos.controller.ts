import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { AuthRequest } from '../../middleware/auth.middleware.js';
import { getScopedRecords, SAFE_USER_SELECT, findScopedOrThrow } from '../../utils/auth-helper.js';
import { isSuperRole } from '../../permissions/index.js';
import { emailService } from '../../services/email.service.js';
import { syncLeadNextFollowUpAt } from '../leads/follow-ups.controller.js';

const pickTodoFields = (body: Record<string, any>) => {
  const out: Record<string, any> = {};
  if (typeof body.title === 'string') out.title = body.title.trim();
  if (typeof body.description === 'string' || body.description === null) out.description = body.description;
  if (typeof body.status === 'string') out.status = body.status;
  if (typeof body.priority === 'string') out.priority = body.priority;
  if (body.dueDate !== undefined) {
    if (!body.dueDate) {
      out.dueDate = null;
    } else {
      const d = new Date(body.dueDate);
      if (Number.isNaN(d.getTime())) throw { status: 400, message: 'Invalid dueDate' };
      out.dueDate = d;
    }
  }
  if (typeof body.groupId === 'string' || body.groupId === null) out.groupId = body.groupId || null;
  if (typeof body.leadId === 'string' || body.leadId === null) out.leadId = body.leadId || null;
  if (typeof body.customerId === 'string' || body.customerId === null) out.customerId = body.customerId || null;
  return out;
};

export class TodosController extends BaseController {
  getAll = this.handleRequest(async (req: AuthRequest) => {
    const { status, priority, groupId, assigneeId, search } = req.query;

    await prisma.todo.updateMany({
      where: { dueDate: { lt: new Date() }, progress: { lt: 100 }, status: { notIn: ['Completed', 'Cancelled', 'Overdue'] } },
      data: { status: 'Overdue' },
    });
    const user = req.user;
    const todoScope = await getScopedRecords(user, 'todos');
    const andClauses: Record<string, unknown>[] = [];
    if (todoScope && Object.keys(todoScope).length > 0) andClauses.push(todoScope);
    if (status) andClauses.push({ status });
    if (priority) andClauses.push({ priority });
    if (groupId) andClauses.push({ groupId });
    if (!todoScope.OR && assigneeId) {
      andClauses.push({ assignees: { some: { id: assigneeId as string } } });
    }
    if (search) {
      andClauses.push({
        OR: [
          { title: { contains: search as string, mode: 'insensitive' } },
          { description: { contains: search as string, mode: 'insensitive' } }
        ]
      });
    }
    const where = andClauses.length > 0 ? { AND: andClauses } : {};

    return await prisma.todo.findMany({
      where,
      include: {
        group: true,
        lead: {
          select: { id: true, title: true, companyName: true, contactPerson: true }
        },
        assignees: {
          select: SAFE_USER_SELECT,
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  getById = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    const user = req.user;
    const todoScope = await getScopedRecords(user, 'todos');
    return await findScopedOrThrow(
      prisma.todo,
      id,
      todoScope,
      'Todo',
      {
        include: {
          group: true,
          lead: {
            select: { id: true, title: true, companyName: true, contactPerson: true }
          },
          assignees: { select: SAFE_USER_SELECT },
          followUp: true
        }
      }
    );
  });

  create = this.handleRequest(async (req: AuthRequest) => {
    const { assigneeIds } = req.body || {};
    const data = pickTodoFields(req.body || {});
    if (!data.title) throw { status: 400, message: 'Todo title is required' };
    const creatorId = req.user?.id;
    if (!creatorId) throw { status: 401, message: 'Unauthorized' };
    const assignees: string[] = Array.isArray(assigneeIds)
      ? assigneeIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
    const todo = await prisma.todo.create({
      data: {
        title: data.title,
        description: data.description,
        priority: data.priority,
        dueDate: data.dueDate,
        groupId: data.groupId,
        leadId: data.leadId,
        customerId: data.customerId,
        creatorId,
        status: data.status || 'Pending',
        assignees: assignees.length ? { connect: assignees.map((id) => ({ id })) } : undefined
      },
      include: {
        group: true,
        assignees: { select: SAFE_USER_SELECT }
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

  update = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    const activeUser = req.user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };

    const existing = await prisma.todo.findUnique({
      where: { id },
      include: { assignees: { select: { id: true } } }
    });
    if (!existing) throw { status: 404, message: 'Todo not found' };

    const isAssigned = existing.assignees.some(a => a.id === activeUser.id) || existing.creatorId === activeUser.id;
    const isGlobalTodoAdmin = isSuperRole(activeUser.roles || []) ||
      ((activeUser.permissions || []).includes('todo.manage'));

    if (!isAssigned && !isGlobalTodoAdmin) {
      throw { status: 403, message: 'You do not have access to update this todo' };
    }

    const { assigneeIds, progress } = req.body || {};
    const data = pickTodoFields(req.body || {});

    if (assigneeIds !== undefined && !isGlobalTodoAdmin) {
      const currentAssigneeIds = existing.assignees.map(a => a.id).sort();
      const newAssigneeIds = [...(Array.isArray(assigneeIds) ? assigneeIds : [])].sort();
      if (JSON.stringify(currentAssigneeIds) !== JSON.stringify(newAssigneeIds)) {
        throw { status: 403, message: 'Reassigning todos requires todo management permissions' };
      }
    }

    const normalizedProgress = progress === undefined ? existing.progress : Math.max(0, Math.min(100, Number(progress)));
    const status = data.status === 'Cancelled' ? 'Cancelled'
      : (data.status === 'Completed' || normalizedProgress === 100) ? 'Completed'
      : data.status === 'In Progress' ? 'In Progress'
      : data.status === 'Pending' ? 'Pending'
      : normalizedProgress > 0 ? 'In Progress'
      : data.status || existing.status || 'Pending';

    const cleanAssignees: string[] | undefined = Array.isArray(assigneeIds)
      ? assigneeIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : undefined;

    const todo = await prisma.todo.update({
      where: { id },
      data: {
        ...data,
        progress: normalizedProgress,
        status,
        assignees: (cleanAssignees && isGlobalTodoAdmin) ? {
          set: [],
          connect: cleanAssignees.map((assigneeId) => ({ id: assigneeId }))
        } : undefined
      },
      include: {
        group: true,
        assignees: { select: SAFE_USER_SELECT }
      }
    });

    // Bidirectional sync with linked FollowUp
    try {
      const linkedFollowUp = await prisma.followUp.findFirst({
        where: {
          OR: [
            { linkedTodoId: id },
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

  delete = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    const user = req.user;
    const todoScope = await getScopedRecords(user, 'todos');
    await findScopedOrThrow(prisma.todo, id, todoScope, 'Todo');
    return await prisma.todo.delete({
      where: { id }
    });
  });
}
