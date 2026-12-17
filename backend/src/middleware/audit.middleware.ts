import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.middleware.js';
import { redactLogData } from './security.middleware.js';
import { auditLog } from '../utils/audit.js';

const ACTION_BY_METHOD: Record<string, string> = {
  POST: 'CREATE',
  PUT: 'UPDATE',
  PATCH: 'UPDATE',
  DELETE: 'DELETE',
};

const redact = (body: unknown): string => {
  if (!body || typeof body !== 'object') return '';
  const json = JSON.stringify(redactLogData(body));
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
