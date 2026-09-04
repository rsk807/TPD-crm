import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';

const include = { customer: true, lead: true, attendees: { select: { id: true, firstName: true, lastName: true, email: true } }, reminders: true };

export class MeetingsController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const userId = (req as any).user?.id;
    return prisma.meeting.findMany({
      where: req.query.all === 'true' ? {} : { OR: [{ creatorId: userId }, { attendees: { some: { id: userId } } }] },
      include,
      orderBy: { startsAt: 'asc' },
    });
  });

  create = this.handleRequest(async (req: Request) => {
    const creatorId = (req as any).user?.id;
    if (!creatorId) throw { status: 401, message: 'Unauthorized' };
    const { attendeeIds = [], startsAt, endsAt, ...data } = req.body;
    const start = new Date(startsAt);
    if (!startsAt || Number.isNaN(start.getTime())) throw { status: 400, message: 'Valid startsAt is required' };
    const reminderTimes = [24 * 60, 60].map(minutes => new Date(start.getTime() - minutes * 60_000)).filter(date => date > new Date());
    const meeting = await prisma.meeting.create({ data: {
      ...data, creatorId, startsAt: start, endsAt: endsAt ? new Date(endsAt) : null,
      attendees: { connect: attendeeIds.map((id: string) => ({ id })) },
      reminders: { create: reminderTimes.map(remindAt => ({ remindAt })) },
    }, include });
    if (attendeeIds.length) await prisma.notification.createMany({ data: attendeeIds.map((userId: string) => ({
      userId, title: `${meeting.type} scheduled`, message: `${meeting.title} at ${meeting.startsAt.toISOString()}`,
      type: meeting.type === 'Call' ? 'call_reminder' : 'meeting_reminder', requestId: meeting.id,
    })) });
    await prisma.crmActivity.create({ data: { actorId: creatorId, customerId: meeting.customerId, leadId: meeting.leadId, type: 'MEETING_CREATED', message: meeting.title } });
    return meeting;
  });

  update = this.handleRequest(async (req: Request) => {
    const userId = (req as any).user?.id;
    const existing = await prisma.meeting.findUnique({ where: { id: req.params.id } });
    if (!existing) throw { status: 404, message: 'Meeting not found' };
    if (existing.creatorId !== userId) throw { status: 403, message: 'Only the creator can update this meeting' };
    const { attendeeIds, startsAt, endsAt, ...data } = req.body;
    return prisma.meeting.update({ where: { id: existing.id }, data: {
      ...data,
      startsAt: startsAt ? new Date(startsAt) : undefined,
      endsAt: endsAt ? new Date(endsAt) : endsAt === null ? null : undefined,
      attendees: attendeeIds ? { set: attendeeIds.map((id: string) => ({ id })) } : undefined,
    }, include });
  });
}
