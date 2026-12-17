import prisma from '../prisma/index.js';
import { logger } from './logger.js';

export interface StructuredAuditPayload {
  actor?: string | null;
  target?: string;
  source?: 'bootstrap' | 'auth' | 'cli' | 'admin_panel' | 'system';
  result?: 'SUCCESS' | 'FAILED' | 'REPAIRED' | 'BLOCKED';
  reason?: string;
  message?: string;
  metadata?: Record<string, unknown>;
}

export type AdminAuditEvent =
  | 'ADMIN_CREATED'
  | 'ADMIN_REPAIRED'
  | 'ADMIN_ROLE_RESTORED'
  | 'ADMIN_LOGIN_SUCCESS'
  | 'ADMIN_LOGIN_FAILED'
  | 'ADMIN_PASSWORD_RESET'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'PROFILE_UPDATED'
  | 'PASSWORD_CHANGED'
  | 'PASSWORD_CHANGE_DENIED'
  | 'PASSWORD_CHANGE_FAILED';

export const auditLog = async (
  userId: string | null,
  action: AdminAuditEvent | string,
  module: string,
  details?: string | StructuredAuditPayload,
  ipAddress?: string
) => {
  try {
    let detailsString = '';

    if (typeof details === 'object' && details !== null) {
      // Sanitize payload to guarantee no passwords/secrets ever enter audit logs
      const sanitizedPayload = {
        timestamp: new Date().toISOString(),
        actor: details.actor ?? userId ?? 'SYSTEM',
        target: details.target,
        source: details.source ?? 'system',
        result: details.result ?? 'SUCCESS',
        reason: details.reason,
        message: details.message,
        metadata: details.metadata ? sanitizeAuditMetadata(details.metadata) : undefined,
      };
      detailsString = JSON.stringify(sanitizedPayload);
    } else if (typeof details === 'string') {
      detailsString = details;
    }

    await prisma.auditLog.create({
      data: {
        userId,
        action,
        module,
        details: detailsString,
        ipAddress: ipAddress || '127.0.0.1',
      },
    });
  } catch (error) {
    logger.error('Failed to create audit log', error);
  }
};

/**
 * Helper to strip any sensitive attributes (password, hash, secret, token) from metadata
 */
function sanitizeAuditMetadata(meta: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  const sensitivePatterns = ['password', 'hash', 'secret', 'token', 'jwt', 'auth', 'credential', 'cookie'];

  for (const [k, v] of Object.entries(meta)) {
    const lowerKey = k.toLowerCase();
    const isSensitive = sensitivePatterns.some((p) => lowerKey.includes(p));

    if (isSensitive) {
      sanitized[k] = '[REDACTED]';
    } else if (Array.isArray(v)) {
      sanitized[k] = v.map(item =>
        typeof item === 'object' && item !== null
          ? sanitizeAuditMetadata(item as Record<string, unknown>)
          : item
      );
    } else if (typeof v === 'object' && v !== null) {
      sanitized[k] = sanitizeAuditMetadata(v as Record<string, unknown>);
    } else {
      sanitized[k] = v;
    }
  }

  return sanitized;
}
