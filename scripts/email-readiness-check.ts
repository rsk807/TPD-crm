import { emailService, emailTemplates } from '../backend/src/services/email.service.js';

const results: Array<{ name: string; passed: boolean; detail: string }> = [];
const add = (name: string, passed: boolean, detail: string) => results.push({ name, passed, detail });

async function main() {
  const recipient = process.env.EMAIL_READINESS_RECIPIENT;
  add('RESEND_API_KEY exists', Boolean(process.env.RESEND_API_KEY), process.env.RESEND_API_KEY ? 'present' : 'missing');
  add('EMAIL_PROVIDER is resend', process.env.EMAIL_PROVIDER === 'resend', process.env.EMAIL_PROVIDER || 'missing');
  add('EMAIL_FROM exists', Boolean(process.env.EMAIL_FROM), process.env.EMAIL_FROM || 'missing');

  const health = (await emailService.health(true)) as any;
  add('Resend connection', health.connected, health.connected ? 'connected' : health.reason || 'failed');

  const templates = [
    emailTemplates.passwordResetApproval('User', 'temporary-password'),
    emailTemplates.passwordResetRejection('User'),
    emailTemplates.userInvitation('User', 'https://example.com/invite'),
    emailTemplates.taskAssignment('Readiness task'),
    emailTemplates.leadAssignment('Readiness lead'),
    emailTemplates.meetingReminder('Readiness meeting', new Date().toISOString()),
    emailTemplates.callReminder('Readiness call', new Date().toISOString()),
  ];
  add('Templates render', templates.every(item => item.subject && item.html.includes('TPD_CRM') && item.html.includes('Technophiles Den')), `${templates.length} templates rendered`);

  if (recipient && health.connected) {
    const deliveries = await Promise.all([
      emailService.sendTestEmail(recipient),
      emailService.sendPasswordReset(recipient, 'User', true, 'temporary-password'),
      emailService.sendTaskAssignment(recipient, 'Readiness task'),
      emailService.sendLeadAssignment(recipient, 'Readiness lead'),
      emailService.sendMeetingReminder(recipient, 'Readiness meeting', new Date().toISOString()),
      emailService.sendCallReminder(recipient, 'Readiness call', new Date().toISOString()),
    ]);
    ['Test email', 'Password reset email', 'Task assignment email', 'Lead assignment email', 'Meeting reminder email', 'Call reminder email']
      .forEach((name, index) => add(name, deliveries[index].sent, deliveries[index].sent ? 'delivered' : deliveries[index].reason || 'failed'));
  } else {
    add('Delivery checks', false, recipient ? 'Resend is not connected' : 'EMAIL_READINESS_RECIPIENT is missing');
  }

  results.forEach(result => console.log(`${result.passed ? '✓' : '✗'} ${result.name}: ${result.detail}`));
  const passed = results.every(result => result.passed);
  console.log(`\nEMAIL SERVICE: ${passed ? 'HEALTHY' : 'NOT READY'}`);
  console.log('Provider: RESEND');
  process.exitCode = passed ? 0 : 1;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
