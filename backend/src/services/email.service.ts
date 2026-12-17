import prisma from '../prisma/index.js';
import { auditLog } from '../utils/audit.js';

type DeliveryContext = { userId?: string | null; actorId?: string | null; recordId?: string };
type Template = { subject: string; html: string };

const apiKey = () => process.env.RESEND_API_KEY?.trim();
const from = () => process.env.EMAIL_FROM?.trim();
const provider = () => 'resend';
const domain = () => from()?.split('@')[1] || null;

const metrics = {
  day: new Date().toISOString().slice(0, 10),
  sent: 0,
  failed: 0,
  lastEmailSent: null as string | null,
  lastFailedEmail: null as string | null,
};

const resetDailyMetrics = () => {
  const today = new Date().toISOString().slice(0, 10);
  if (metrics.day !== today) Object.assign(metrics, { day: today, sent: 0, failed: 0 });
};

const layout = (heading: string, content: string) => `<!doctype html>
<html><body style="margin:0;background:#f1f5f9;color:#0f172a;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="padding:32px 12px" align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden">
<tr><td style="padding:24px;background:#172554;color:#fff"><div style="font-size:22px;font-weight:700">TPD_CRM</div><div style="margin-top:4px;color:#bfdbfe">Technophiles Den</div></td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 18px;font-size:22px">${heading}</h1><div style="font-size:15px;line-height:1.6">${content}</div></td></tr>
<tr><td style="padding:18px 32px;background:#f8fafc;color:#64748b;font-size:12px">TPD_CRM · Technophiles Den</td></tr>
</table></td></tr></table></body></html>`;

const escapeHtml = (value: string): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeHref = (url: string): string => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return escapeHtml(parsed.toString());
    }
  } catch {}
  return '#';
};

export const emailTemplates = {
  passwordResetApproval: (name: string, password: string): Template => ({ subject: 'Your TPD_CRM password reset was approved', html: layout('Password reset approved', `Hello ${escapeHtml(name)},<br><br>Your temporary password is <strong>${escapeHtml(password)}</strong>. Change it immediately after signing in.`) }),
  passwordResetRejection: (name: string): Template => ({ subject: 'TPD_CRM password reset update', html: layout('Password reset rejected', `Hello ${escapeHtml(name)},<br><br>Your password reset request was not approved. Contact your administrator if you need help.`) }),
  userInvitation: (name: string, link: string): Template => ({ subject: 'You are invited to TPD_CRM', html: layout('Welcome to TPD_CRM', `Hello ${escapeHtml(name)},<br><br>You have been invited to Technophiles Den CRM.<br><br><a href="${sanitizeHref(link)}" style="display:inline-block;padding:12px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px">Accept invitation</a>`) }),
  taskAssignment: (task: string): Template => ({ subject: 'New TPD_CRM task assigned', html: layout('Task assignment', `A new task was assigned to you: <strong>${escapeHtml(task)}</strong>.`) }),
  leadAssignment: (lead: string): Template => ({ subject: 'New TPD_CRM lead assigned', html: layout('Lead assignment', `A new lead was assigned to you: <strong>${escapeHtml(lead)}</strong>.`) }),
  meetingReminder: (meeting: string, time: string): Template => ({ subject: 'TPD_CRM meeting reminder', html: layout('Meeting reminder', `<strong>${escapeHtml(meeting)}</strong> starts at ${escapeHtml(time)}.`) }),
  callReminder: (call: string, time: string): Template => ({ subject: 'TPD_CRM call reminder', html: layout('Call reminder', `<strong>${escapeHtml(call)}</strong> starts at ${escapeHtml(time)}.`) }),
  test: (): Template => ({ subject: 'TPD_CRM Resend test', html: layout('Email service test', 'Your Resend email service is configured correctly.') }),
};

async function recordFailure(reason: string, context: DeliveryContext) {
  resetDailyMetrics();
  metrics.failed++;
  metrics.lastFailedEmail = new Date().toISOString();
  const message = `Email delivery failed. Resend unavailable. ${reason}`;
  if (context.userId) await prisma.notification.create({ data: { userId: context.userId, title: 'Email delivery failed', message, type: 'email_delivery_failed', requestId: context.recordId } }).catch(() => undefined);
  await auditLog(context.actorId || context.userId || null, 'EMAIL_DELIVERY_FAILED', 'email', message);
}

async function deliver(to: string, template: Template, context: DeliveryContext = {}) {
  if (process.env.EMAIL_PROVIDER?.toLowerCase() !== 'resend') {
    await recordFailure('EMAIL_PROVIDER must be resend', context);
    return { sent: false, provider: provider(), reason: 'EMAIL_PROVIDER must be resend' };
  }
  if (!apiKey()) {
    await recordFailure('Missing API Key', context);
    return { sent: false, provider: provider(), reason: 'Missing API Key' };
  }
  if (!from()) {
    await recordFailure('Missing EMAIL_FROM', context);
    return { sent: false, provider: provider(), reason: 'Missing EMAIL_FROM' };
  }
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: from(), to: [to], subject: template.subject, html: template.html }),
    });
    const result = (await response.json()) as { id?: string; message?: string };
    if (!response.ok) throw new Error(result.message || `Resend returned ${response.status}`);
    resetDailyMetrics();
    metrics.sent++;
    metrics.lastEmailSent = new Date().toISOString();
    return { sent: true, provider: provider(), id: result.id };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    await recordFailure(msg, context);
    return { sent: false, provider: provider(), reason: msg };
  }
}

export const emailService = {
  sendPasswordReset: (to: string, name: string, approved: boolean, temporaryPassword = '', context: DeliveryContext = {}) => deliver(to, approved ? emailTemplates.passwordResetApproval(name, temporaryPassword) : emailTemplates.passwordResetRejection(name), context),
  sendUserInvitation: (to: string, name: string, link: string, context: DeliveryContext = {}) => deliver(to, emailTemplates.userInvitation(name, link), context),
  sendTaskAssignment: (to: string, task: string, context: DeliveryContext = {}) => deliver(to, emailTemplates.taskAssignment(task), context),
  sendLeadAssignment: (to: string, lead: string, context: DeliveryContext = {}) => deliver(to, emailTemplates.leadAssignment(lead), context),
  sendMeetingReminder: (to: string, meeting: string, time: string, context: DeliveryContext = {}) => deliver(to, emailTemplates.meetingReminder(meeting, time), context),
  sendCallReminder: (to: string, call: string, time: string, context: DeliveryContext = {}) => deliver(to, emailTemplates.callReminder(call, time), context),
  sendTestEmail: (to: string, context: DeliveryContext = {}) => deliver(to, emailTemplates.test(), context),

  async health(verify = false) {
    resetDailyMetrics();
    const base = { provider: provider(), apiKeyPresent: Boolean(apiKey()), domain: domain(), sender: from() || null, ...metrics, emailsSentToday: metrics.sent, emailsFailedToday: metrics.failed };
    if (process.env.EMAIL_PROVIDER?.toLowerCase() !== 'resend') return { ...base, connected: false, verified: false, reason: 'EMAIL_PROVIDER must be resend' };
    if (!apiKey()) return { ...base, connected: false, verified: false, reason: 'Missing API Key' };
    if (!from()) return { ...base, connected: false, verified: false, reason: 'Missing EMAIL_FROM' };
    if (!verify) return { ...base, connected: true, verified: null };
    try {
      const response = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${apiKey()}` } });
      const result = (await response.json()) as { message?: string; data?: Array<{ name?: string; status?: string }> };
      if (!response.ok) throw new Error(result.message || `Resend returned ${response.status}`);
      const configuredDomain = result.data?.find((item) => item.name === domain());
      return { ...base, connected: true, verified: configuredDomain?.status === 'verified', domainStatus: configuredDomain?.status || 'not_verified' };
    } catch (error: unknown) {
      return { ...base, connected: false, verified: false, reason: error instanceof Error ? error.message : String(error) };
    }
  },
};

export async function processDueEmailReminders() {
  const reminders = await prisma.reminder.findMany({
    where: { sentAt: null, remindAt: { lte: new Date() }, meeting: { status: 'Scheduled' } },
    include: { meeting: { include: { attendees: { select: { id: true, email: true } } } } },
    take: 100,
  });
  for (const reminder of reminders) {
    const meeting = reminder.meeting;
    await Promise.all(meeting.attendees.map(attendee => meeting.type === 'Call'
      ? emailService.sendCallReminder(attendee.email, meeting.title, meeting.startsAt.toISOString(), { userId: attendee.id, actorId: meeting.creatorId, recordId: meeting.id })
      : emailService.sendMeetingReminder(attendee.email, meeting.title, meeting.startsAt.toISOString(), { userId: attendee.id, actorId: meeting.creatorId, recordId: meeting.id })));
    await prisma.reminder.update({ where: { id: reminder.id }, data: { sentAt: new Date() } });
  }
  return reminders.length;
}
