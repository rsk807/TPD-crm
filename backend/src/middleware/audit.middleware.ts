import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.middleware.js';
import { auditLog } from '../utils/audit.js';

const ACTION_BY_METHOD: Record<string, string> = {
  POST: 'CREATE',
  PUT: 'UPDATE',
  PATCH: 'UPDATE',
  DELETE: 'DELETE',
};

/** Never write these into the audit trail. */
const SENSITIVE_FIELDS = ['password', 'newPassword', 'currentPassword', 'token', 'secret', 'apiKey'];

const redact = (body: any): string => {
  if (!body || typeof body !== 'object') return '';
  const clone: Record<string, any> = {};
  for (const [k, v] of Object.entries(body)) {
    clone[k] = SENSITIVE_FIELDS.includes(k) ? '***' : v;
  }
  const json = JSON.stringify(clone);
  return json.length > 900 ? `${json.slice(0, 900)}…` : json;
};

/**
 * Records every state-changing API call so a Super Admin can see who did what.
 * Reads are skipped on purpose — logging every GET would drown the trail.
 * Only successful (2xx) requests are recorded as actions; failed authorisation
 * attempts are recorded separately as ACCESS_DENIED, which is the interesting signal.
 */
export const auditMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  const action = ACTION_BY_METHOD[req.method];
  if (!action) return next();

  // Path shape: /users/:id -> module "users"
  const moduleName = req.path.split('/').filter(Boolean)[0] || 'api';
  const ip = req.ip || req.socket?.remoteAddress;

  res.on('finish', () => {
    const userId = req.user?.id ?? null;
    const details = `${req.method} ${req.originalUrl} ${redact(req.body)}`.trim();

    // sendResponse() downgrades 403 -> 400, so the guard flags denials on res.locals.
    if (res.locals.accessDenied || res.statusCode === 401) {
      const missing = res.locals.accessDenied ? ` [needs ${res.locals.accessDenied}]` : '';
      void auditLog(userId, 'ACCESS_DENIED', moduleName, `${details}${missing}`, ip);
    } else if (res.statusCode < 400) {
      void auditLog(userId, action, moduleName, details, ip);
    }
  });

  next();
};
