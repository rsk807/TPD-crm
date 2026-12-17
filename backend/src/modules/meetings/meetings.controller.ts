import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { SAFE_USER_SELECT, hasExactAdminRole } from '../../utils/auth-helper.js';
import { isSuperRole } from '../../permissions/index.js';

const include = {
  customer: true,
  lead: true,
  attendees: { select: SAFE_USER_SELECT },
  reminders: true,
};

const pickMeetingFields = (body: Record<string, any>) => {
  const data: Record<string, any> = {};
  if (typeof body.title === 'string') data.title = body.title.trim();
  if (typeof body.description === 'string' || body.description === null) data.description = body.description;
  if (typeof body.type === 'string') data.type = body.type;
  if (typeof body.status === 'string') data.status = body.status;
  if (typeof body.customerId === 'string' || body.customerId === null) data.customerId = body.customerId || null;
  if (typeof body.leadId === 'string' || body.leadId === null) data.leadId = body.leadId || null;
  return data;
};

export class MeetingsController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    const userId = activeUser?.id;
    const canViewAll =
      isSuperRole(activeUser?.roles || []) ||
      hasExactAdminRole(activeUser) ||
      (activeUser?.permissions || []).includes('meeting.manage');

    return prisma.meeting.findMany({
      where: canViewAll && req.query.all === 'true'
        ? {}
        : { OR: [{ creatorId: userId }, { attendees: { some: { id: userId } } }] },
      include,
      orderBy: { startsAt: 'asc' },
    });
  });

  create = this.handleRequest(async (req: Request) => {
    const creatorId = (req as any).user?.id;
    if (!creatorId) throw { status: 401, message: 'Unauthorized' };
    const { attendeeIds = [], startsAt, endsAt } = req.body || {};
    const fields = pickMeetingFields(req.body || {});
    if (!fields.title) throw { status: 400, message: 'Meeting title is required' };
    const start = new Date(startsAt);
    if (!startsAt || Number.isNaN(start.getTime())) throw { status: 400, message: 'Valid startsAt is required' };
    const end = endsAt ? new Date(endsAt) : null;
    if (end && Number.isNaN(end.getTime())) throw { status: 400, message: 'Invalid endsAt timestamp' };
    const cleanAttendeeIds: string[] = Array.isArray(attendeeIds)
      ? attendeeIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];

    const reminderTimes = [24 * 60, 60].map(minutes => new Date(start.getTime() - minutes * 60_000)).filter(date => date > new Date());
    const meeting = await prisma.meeting.create({ data: {
      title: fields.title,
      description: fields.description,
      type: fields.type,
      status: fields.status,
      customerId: fields.customerId,
      leadId: fields.leadId,
      creatorId,
      startsAt: start,
      endsAt: end,
      attendees: cleanAttendeeIds.length ? { connect: cleanAttendeeIds.map((id) => ({ id })) } : undefined,
      reminders: { create: reminderTimes.map(remindAt => ({ remindAt })) },
    }, include });
    if (cleanAttendeeIds.length) await prisma.notification.createMany({ data: cleanAttendeeIds.map((userId) => ({
      userId, title: `${meeting.type} scheduled`, message: `${meeting.title} at ${meeting.startsAt.toISOString()}`,
      type: meeting.type === 'Call' ? 'call_reminder' : 'meeting_reminder', requestId: meeting.id,
    })) });
    await prisma.crmActivity.create({ data: { actorId: creatorId, customerId: meeting.customerId, leadId: meeting.leadId, type: 'MEETING_CREATED', message: meeting.title } });
    return meeting;
  });

  update = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    const userId = activeUser?.id;
    const existing = await prisma.meeting.findUnique({ where: { id: this.getParam(req, 'id') } });
    if (!existing) throw { status: 404, message: 'Meeting not found' };
    const canManage = isSuperRole(activeUser?.roles || []) || (activeUser?.permissions || []).includes('meeting.manage');
    if (existing.creatorId !== userId && !canManage) {
      throw { status: 403, message: 'Only the creator can update this meeting' };
    }
    const { attendeeIds, startsAt, endsAt } = req.body || {};
    const fields = pickMeetingFields(req.body || {});
    const cleanAttendeeIds: string[] | undefined = Array.isArray(attendeeIds)
      ? attendeeIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : undefined;
    return prisma.meeting.update({ where: { id: existing.id }, data: {
      ...fields,
      startsAt: startsAt ? new Date(startsAt) : undefined,
      endsAt: endsAt ? new Date(endsAt) : endsAt === null ? null : undefined,
      attendees: cleanAttendeeIds ? { set: cleanAttendeeIds.map((id) => ({ id })) } : undefined,
    }, include });
  });
}
