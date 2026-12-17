import { Request, Response, NextFunction } from 'express';
import { rateLimit } from 'express-rate-limit';
import { sendResponse, HttpStatus } from '../utils/response.js';
import { isHealthEndpoint } from './rate-limit.middleware.js';

export { isHealthEndpoint };

/**
 * 1. Authentication Rate Limiter (Brute-force protection)
 * Applied at the server level to /api/auth.
 * Limits login and password-change routes to 60 attempts per 15 minutes in prod.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 20 : 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => isHealthEndpoint(req) || req.method === 'GET',
  message: {
    success: false,
    status: 429,
    message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.',
  },
});

/**
 * 2. General API Rate Limiter (DDoS / Abuse protection)
 * Limits all API requests to 600 per 15 minutes.
 */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => isHealthEndpoint(req),
  message: {
    success: false,
    status: 429,
    message: 'Rate limit exceeded. Too many requests from this IP address.',
  },
});

/**
 * 3. Sensitive Path & Path Traversal Protection Middleware
 * Blocks access to env files, git repos, backups, and server config files.
 */
const FORBIDDEN_PATTERNS = [
  /\/\.env/i,
  /\/\.git/i,
  /\/\.svn/i,
  /\/\.aws/i,
  /\/\.htaccess/i,
  /\/\.htpasswd/i,
  /\/\.DS_Store/i,
  /\/config\.(json|yaml|yml|ini)/i,
  /\/wp-admin/i,
  /\/phpinfo/i,
  /\.(bak|sql|tar|gz|zip|backup|swp|old)$/i,
  /\.(php|asp|aspx|jsp|cgi|pl|py|sh|bat|cmd|ps1)$/i,
];

export const pathSanitizationMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const urlPath = req.path || '';
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(req.originalUrl || req.url || '');
  } catch {
    return sendResponse(res, HttpStatus.BAD_REQUEST, 'Malformed request URL.');
  }

  if (urlPath.includes('..') || decodedPath.includes('..') || decodedPath.includes('%2e%2e')) {
    return sendResponse(res, HttpStatus.FORBIDDEN, 'Access denied: Path traversal detected.');
  }

  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(urlPath) || pattern.test(decodedPath)) {
      return sendResponse(res, HttpStatus.NOT_FOUND, 'Resource not found.');
    }
  }

  next();
};

/**
 * 4. Production Security Headers Middleware
 */
export const securityHeadersMiddleware = (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.removeHeader('X-Powered-By');
  next();
};

/**
 * 5. Sensitive Data Log Redactor
 */
const SENSITIVE_KEY_PATTERNS = /password|newPassword|currentPassword|token|secret|apiKey|authorization|cookie/i;

export const redactLogData = (data: unknown): unknown => {
  if (!data || typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map(redactLogData);

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERNS.test(key)) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = redactLogData(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
};
