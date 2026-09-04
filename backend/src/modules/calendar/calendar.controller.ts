import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { isSuperRole } from '../../permissions/index.js';

export class CalendarController extends BaseController {
  getEvents = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    if (!activeUser) throw { status: 401, message: 'Unauthorized' };

    const { start, end, type } = req.query;

    let startDate = start ? new Date(start as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    let endDate = end ? new Date(end as string) : new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);

    // Safeguard: Limit maximum calendar query span to 120 days to protect DB from unbounded table scans
    const MAX_RANGE_MS = 120 * 24 * 60 * 60 * 1000;
    if (endDate.getTime() - startDate.getTime() > MAX_RANGE_MS) {
      endDate = new Date(startDate.getTime() + MAX_RANGE_MS);
    }

    const isSuper = isSuperRole(activeUser.roles || []);
    const isAdmin = isSuper || (activeUser.roles || []).some((r: string) => r.toLowerCase().includes('admin'));

    const events: any[] = [];

    // 1. Follow-Ups
    if (!type || type === 'ALL' || type === 'FOLLOW_UP') {
      const followUps = await prisma.followUp.findMany({
        where: {
          scheduledAt: { gte: startDate, lte: endDate }
        },
        include: {
          lead: { select: { id: true, title: true, companyName: true, contactPerson: true, assignedUserId: true } },
          assignee: { select: { id: true, firstName: true, lastName: true } },
          creator: { select: { id: true, firstName: true, lastName: true } }
        },
        orderBy: { scheduledAt: 'asc' }
      });

      for (const f of followUps) {
        const isOwner = isAdmin || f.assignedTo === activeUser.id || f.createdBy === activeUser.id || f.lead?.assignedUserId === activeUser.id;
        const leadDisplayName = f.lead ? (f.lead.companyName || f.lead.contactPerson || f.lead.title) : 'Lead';

        events.push({
          id: `followup-${f.id}`,
          originalId: f.id,
          type: 'FOLLOW_UP',
          title: isOwner ? `${f.title} (${leadDisplayName})` : `Follow-Up Activity (${leadDisplayName})`,
          startTime: f.scheduledAt.toISOString(),
          endTime: new Date(new Date(f.scheduledAt).getTime() + 30 * 60 * 1000).toISOString(),
          status: f.status,
          priority: f.priority,
          description: isOwner ? (f.comment || 'No notes attached') : 'Organization activity schedule',
          relatedEntity: {
            type: 'LEAD',
            id: isOwner ? f.leadId : undefined,
            name: leadDisplayName
          },
          assigneeName: isOwner && f.assignee ? `${f.assignee.firstName || ''} ${f.assignee.lastName || ''}`.trim() : (isAdmin ? 'Assigned' : 'Team Member'),
          isOwner
        });
      }
    }

    // 2. Meetings
    if (!type || type === 'ALL' || type === 'MEETING') {
      const meetings = await prisma.meeting.findMany({
        where: {
          startsAt: { gte: startDate, lte: endDate }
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
        const isAttendee = m.attendees.some((a: any) => a.id === activeUser.id);
        const isOwner = isAdmin || m.creatorId === activeUser.id || isAttendee;
        const relatedName = m.customer?.name || m.lead?.companyName || m.lead?.contactPerson || 'General';

        events.push({
          id: `meeting-${m.id}`,
          originalId: m.id,
          type: 'MEETING',
          title: isOwner ? m.title : `Scheduled Meeting (${relatedName})`,
          startTime: m.startsAt.toISOString(),
          endTime: m.endsAt ? m.endsAt.toISOString() : new Date(new Date(m.startsAt).getTime() + 60 * 60 * 1000).toISOString(),
          status: m.status || 'Scheduled',
          priority: 'High',
          description: isOwner ? (m.description || 'No description provided') : 'Scheduled organizational meeting',
          location: isOwner ? m.location : undefined,
          meetingLink: isOwner ? m.meetingLink : undefined,
          relatedEntity: {
            type: m.customerId ? 'CUSTOMER' : m.leadId ? 'LEAD' : 'GENERAL',
            id: isOwner ? (m.customerId || m.leadId) : undefined,
            name: relatedName
          },
          assigneeName: isOwner && m.creator ? `${m.creator.firstName || ''} ${m.creator.lastName || ''}`.trim() : 'Organization',
          isOwner
        });
      }
    }

    // 3. Reminders
    if (!type || type === 'ALL' || type === 'REMINDER') {
      const reminders = await prisma.reminder.findMany({
        where: {
          remindAt: { gte: startDate, lte: endDate }
        },
        include: {
          meeting: {
            select: { id: true, title: true, creatorId: true, attendees: { select: { id: true } } }
          }
        },
        orderBy: { remindAt: 'asc' }
      });

      for (const r of reminders) {
        const isOwner = isAdmin || r.meeting?.creatorId === activeUser.id || r.meeting?.attendees.some((a: any) => a.id === activeUser.id);
        events.push({
          id: `reminder-${r.id}`,
          originalId: r.id,
          type: 'REMINDER',
          title: isOwner ? `Reminder: ${r.meeting?.title || 'Meeting'}` : 'Scheduled Event Reminder',
          startTime: r.remindAt.toISOString(),
          endTime: new Date(new Date(r.remindAt).getTime() + 15 * 60 * 1000).toISOString(),
          status: r.sentAt ? 'Sent' : 'Pending',
          priority: 'Medium',
          description: isOwner ? 'Automated meeting reminder' : 'Scheduled reminder',
          isOwner
        });
      }
    }

    // 4. Tasks (Todos) - Exclude mirrored LEAD_FOLLOWUP todos to prevent duplicate calendar entries
    if (!type || type === 'ALL' || type === 'TASK') {
      const todos = await prisma.todo.findMany({
        where: {
          dueDate: { gte: startDate, lte: endDate },
          source: { not: 'LEAD_FOLLOWUP' }
        },
        include: {
          assignees: { select: { id: true, firstName: true, lastName: true } },
          group: { select: { id: true, name: true, color: true } }
        },
        orderBy: { dueDate: 'asc' }
      });

      for (const t of todos) {
        const isAssignee = t.assignees.some((a: any) => a.id === activeUser.id);
        const isOwner = isAdmin || t.creatorId === activeUser.id || isAssignee;

        events.push({
          id: `todo-${t.id}`,
          originalId: t.id,
          type: 'TASK',
          title: isOwner ? t.title : `Task Assignment (${t.group?.name || 'General'})`,
          startTime: t.dueDate ? t.dueDate.toISOString() : new Date().toISOString(),
          endTime: t.dueDate ? new Date(new Date(t.dueDate).getTime() + 60 * 60 * 1000).toISOString() : new Date().toISOString(),
          status: t.status,
          priority: t.priority || 'Medium',
          description: isOwner ? (t.description || 'No description provided') : 'Assigned work item',
          assigneeName: isOwner && t.assignees.length > 0 ? t.assignees.map((a: any) => `${a.firstName || ''} ${a.lastName || ''}`.trim()).join(', ') : 'Team Member',
          isOwner
        });
      }
    }

    return events;
  });
}
