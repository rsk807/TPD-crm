import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { isSuperRole, isAdminRole } from '../../permissions/index.js';

export class CalendarController extends BaseController {
  getEvents = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };

    const { start, end, type } = req.query;

    const startDate = start ? new Date(start as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    let endDate = end ? new Date(end as string) : new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw { status: 400, message: 'Invalid calendar date filter' };
    }

    // Safeguard: Limit maximum calendar query span to 120 days to protect DB from unbounded table scans
    const MAX_RANGE_MS = 120 * 24 * 60 * 60 * 1000;
    if (endDate.getTime() - startDate.getTime() > MAX_RANGE_MS) {
      endDate = new Date(startDate.getTime() + MAX_RANGE_MS);
    }

    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || isAdminRole(activeUser.roles || []);

    const events: any[] = [];

    // 1. Follow-Ups (strictly scoped to owner/assignee/lead-owner unless Admin)
    if (!type || type === 'ALL' || type === 'FOLLOW_UP') {
      const followUps = await prisma.followUp.findMany({
        where: {
          scheduledAt: { gte: startDate, lte: endDate },
          ...(isAdmin ? {} : {
            OR: [
              { assignedTo: activeUser.id },
              { createdBy: activeUser.id },
              { lead: { assignedUserId: activeUser.id } },
            ],
          }),
        },
        include: {
          lead: { select: { id: true, title: true, companyName: true, contactPerson: true, assignedUserId: true } },
          assignee: { select: { id: true, firstName: true, lastName: true } },
          creator: { select: { id: true, firstName: true, lastName: true } }
        },
        orderBy: { scheduledAt: 'asc' }
      });

      for (const f of followUps) {
        const leadDisplayName = f.lead ? (f.lead.companyName || f.lead.contactPerson || f.lead.title) : 'Lead';
        events.push({
          id: `followup-${f.id}`,
          originalId: f.id,
          type: 'FOLLOW_UP',
          title: `${f.title} (${leadDisplayName})`,
          startTime: f.scheduledAt.toISOString(),
          endTime: new Date(new Date(f.scheduledAt).getTime() + 30 * 60 * 1000).toISOString(),
          status: f.status,
          priority: f.priority,
          description: f.comment || 'No notes attached',
          relatedEntity: {
            type: 'LEAD',
            id: f.leadId,
            name: leadDisplayName
          },
          assigneeName: f.assignee ? `${f.assignee.firstName || ''} ${f.assignee.lastName || ''}`.trim() : 'Team Member',
          isOwner: true
        });
      }
    }

    // 2. Meetings (strictly scoped to creator or attendee unless Admin)
    if (!type || type === 'ALL' || type === 'MEETING') {
      const meetings = await prisma.meeting.findMany({
        where: {
          startsAt: { gte: startDate, lte: endDate },
          ...(isAdmin ? {} : {
            OR: [
              { creatorId: activeUser.id },
              { attendees: { some: { id: activeUser.id } } },
            ],
          }),
        },
        include: {
          creator: { select: { id: true, firstName: true, lastName: true } },
          customer: { select: { id: true, name: true } },
          lead: { select: { id: true, title: true, companyName: true, contactPerson: true } },
          attendees: { select: { id: true, firstName: true, lastName: true } }
        },
        orderBy: { startsAt: 'asc' }
      });

      for (const m of meetings) {
        const relatedName = m.customer?.name || m.lead?.companyName || m.lead?.contactPerson || 'General';
        events.push({
          id: `meeting-${m.id}`,
          originalId: m.id,
          type: 'MEETING',
          title: m.title,
          startTime: m.startsAt.toISOString(),
          endTime: m.endsAt ? m.endsAt.toISOString() : new Date(new Date(m.startsAt).getTime() + 60 * 60 * 1000).toISOString(),
          status: m.status || 'Scheduled',
          priority: 'High',
          description: m.description || 'No description provided',
          relatedEntity: {
            type: m.customerId ? 'CUSTOMER' : m.leadId ? 'LEAD' : 'GENERAL',
            id: m.customerId || m.leadId || undefined,
            name: relatedName
          },
          assigneeName: m.creator ? `${m.creator.firstName || ''} ${m.creator.lastName || ''}`.trim() : 'Organization',
          isOwner: true
        });
      }
    }

    // 3. Reminders (strictly scoped via parent meeting unless Admin)
    if (!type || type === 'ALL' || type === 'REMINDER') {
      const reminders = await prisma.reminder.findMany({
        where: {
          remindAt: { gte: startDate, lte: endDate },
          ...(isAdmin ? {} : {
            meeting: {
              OR: [
                { creatorId: activeUser.id },
                { attendees: { some: { id: activeUser.id } } },
              ],
            },
          }),
        },
        include: {
          meeting: {
            select: { id: true, title: true, creatorId: true, attendees: { select: { id: true } } }
          }
        },
        orderBy: { remindAt: 'asc' }
      });

      for (const r of reminders) {
        events.push({
          id: `reminder-${r.id}`,
          originalId: r.id,
          type: 'REMINDER',
          title: `Reminder: ${r.meeting?.title || 'Meeting'}`,
          startTime: r.remindAt.toISOString(),
          endTime: new Date(new Date(r.remindAt).getTime() + 15 * 60 * 1000).toISOString(),
          status: r.sentAt ? 'Sent' : 'Pending',
          priority: 'Medium',
          description: 'Automated meeting reminder',
          isOwner: true
        });
      }
    }

    // 4. Tasks (Todos) - Include NULL source todos while excluding mirrored LEAD_FOLLOWUP entries
    if (!type || type === 'ALL' || type === 'TASK') {
      const todos = await prisma.todo.findMany({
        where: {
          dueDate: { gte: startDate, lte: endDate },
          AND: [
            {
              OR: [
                { source: null },
                { source: { not: 'LEAD_FOLLOWUP' } },
              ],
            },
            ...(isAdmin ? [] : [{
              OR: [
                { creatorId: activeUser.id },
                { assignees: { some: { id: activeUser.id } } },
              ],
            }]),
          ],
        },
        include: {
          assignees: { select: { id: true, firstName: true, lastName: true } },
          group: { select: { id: true, name: true, color: true } }
        },
        orderBy: { dueDate: 'asc' }
      });

      for (const t of todos) {
        events.push({
          id: `todo-${t.id}`,
          originalId: t.id,
          type: 'TASK',
          title: t.title,
          startTime: t.dueDate ? t.dueDate.toISOString() : new Date().toISOString(),
          endTime: t.dueDate ? new Date(new Date(t.dueDate).getTime() + 60 * 60 * 1000).toISOString() : new Date().toISOString(),
          status: t.status,
          priority: t.priority || 'Medium',
          description: t.description || 'No description provided',
          assigneeName: t.assignees.length > 0 ? t.assignees.map((a: any) => `${a.firstName || ''} ${a.lastName || ''}`.trim()).join(', ') : 'Team Member',
          isOwner: true
        });
      }
    }

    return events;
  });
}
