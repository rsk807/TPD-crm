import jwt from 'jsonwebtoken';
import { config } from '../backend/src/config/index.js';
import { emailService } from '../backend/src/services/email.service.js';

const checks: Array<{ name: string; passed: boolean; detail: string }> = [];
const check = (name: string, passed: boolean, detail: string) => checks.push({ name, passed, detail });

async function main() {
  check('JWT exists', Boolean(config.jwt.secret), 'JWT_SECRET is loaded');
  check('JWT length >= 64', config.jwt.secret.length >= 64, `${config.jwt.secret.length} characters`);

  const token = jwt.sign({ id: 'security-check' }, config.jwt.secret, { expiresIn: '1m' });
  check('Token generated', Boolean(token), 'JWT created');
  check('Token validated', (jwt.verify(token, config.jwt.secret) as any).id === 'security-check', 'signature accepted');
  try {
    jwt.verify(jwt.sign({ id: 'expired' }, config.jwt.secret, { expiresIn: -1 }), config.jwt.secret);
    check('Expired token rejected', false, 'expired token was accepted');
  } catch {
    check('Expired token rejected', true, 'expired token rejected');
  }
  try {
    jwt.verify(`${token}invalid`, config.jwt.secret);
    check('Invalid token rejected', false, 'invalid token was accepted');
  } catch {
    check('Invalid token rejected', true, 'invalid token rejected');
  }

  const smtp = (await emailService.health(true)) as any;
  check('Resend configured or graceful fallback', smtp.connected || Boolean(smtp.reason), smtp.connected ? `connected to ${smtp.provider}` : `degraded: ${smtp.reason}`);

  if (smtp.connected && process.env.SECURITY_TEST_EMAIL) {
    try {
      const result = await emailService.sendTestEmail(process.env.SECURITY_TEST_EMAIL);
      check('Test email', result.sent, result.sent ? 'delivered' : result.reason || 'failed');
    } catch (error: any) {
      check('Test email', false, error.message);
    }
  } else {
    check('Test email', !smtp.connected, smtp.connected ? 'SECURITY_TEST_EMAIL is required' : 'skipped in graceful fallback mode');
  }

  const failed = checks.filter(item => !item.passed);
  for (const item of checks) console.log(`${item.passed ? '✓' : '✗'} ${item.name}: ${item.detail}`);
  console.log(`\nAUTHENTICATION: ${failed.some(item => item.name.startsWith('JWT') || item.name.includes('token')) ? 'UNHEALTHY' : 'HEALTHY'}`);
  console.log(`JWT SECURITY: ${failed.some(item => item.name.startsWith('JWT')) ? 'UNHEALTHY' : 'HEALTHY'}`);
  console.log(`SMTP: ${smtp.connected ? 'HEALTHY' : 'DEGRADED (NON-BLOCKING)'}`);
  process.exitCode = failed.length ? 1 : 0;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
