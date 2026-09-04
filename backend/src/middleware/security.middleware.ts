import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { sendResponse, HttpStatus } from '../utils/response.js';
import { isHealthEndpoint } from './rate-limit.middleware.js';

export { isHealthEndpoint };

/**
 * 1. Strict Authentication Rate Limiter (Brute-force protection)
 * Limits login, registration, password changes to 15 attempts per 15 minutes.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 60 : 120, // generous limit to avoid locking out administrators
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => isHealthEndpoint(req),
  message: {
    success: false,
    status: 429,
    message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.',
  },
});

/**
 * 2. General API Rate Limiter (DDoS / Abuse protection)
 * Limits standard API requests to 600 per 15 minutes.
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
 * 3. Search & Resource Intensive Endpoint Limiter
 */
export const searchRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => isHealthEndpoint(req),
  message: {
    success: false,
    status: 429,
    message: 'Search query rate limit exceeded. Please slow down.',
  },
});

/**
 * 4. Sensitive Path & Path Traversal Protection Middleware
 * Blocks access to environment files, git repositories, backups, and server configuration files.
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
  const decodedPath = decodeURIComponent(req.originalUrl || req.url || '');

  // Check for Path Traversal attempts
  if (urlPath.includes('..') || decodedPath.includes('..') || decodedPath.includes('%2e%2e')) {
    return sendResponse(res, HttpStatus.FORBIDDEN, 'Access denied: Path traversal detected.');
  }

  // Check against forbidden files and sensitive directories
  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(urlPath) || pattern.test(decodedPath)) {
      return sendResponse(res, HttpStatus.NOT_FOUND, 'Resource not found.');
    }
  }

  next();
};

/**
 * 5. Production Security Headers Middleware
 */
export const securityHeadersMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Prevent MIME-sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  
  // Clickjacking protection
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  // Referrer Policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Cross-Origin Resource & Opener Policies
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');

  // Feature / Permissions Policy
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');

  // Remove Express footprint
  res.removeHeader('X-Powered-By');

  next();
};

/**
 * 6. Sensitive Data Log Redactor
 */
const SENSITIVE_KEY_PATTERNS = /password|newPassword|currentPassword|token|secret|apiKey|authorization|cookie/i;

export const redactLogData = (data: any): any => {
  if (!data || typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map(redactLogData);

  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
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
