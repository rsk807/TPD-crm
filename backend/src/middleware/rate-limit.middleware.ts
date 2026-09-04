import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';
import { auditLog } from '../utils/audit.js';

/**
 * Health check endpoint detector for rate limiter exclusion
 */
export const isHealthEndpoint = (req: Request): boolean => {
  const path = (req.path || '').toLowerCase();
  const originalUrl = (req.originalUrl || req.url || '').toLowerCase();

  return (
    path === '/health' ||
    path.startsWith('/health/') ||
    path === '/status' ||
    path.startsWith('/status/') ||
    path === '/health-check' ||
    path === '/api/health' ||
    path.startsWith('/api/health/') ||
    path === '/api/status' ||
    path.startsWith('/api/status/') ||
    path === '/api/health-check' ||
    originalUrl === '/health' ||
    originalUrl.startsWith('/health/') ||
    originalUrl === '/status' ||
    originalUrl.startsWith('/status/') ||
    originalUrl === '/health-check' ||
    originalUrl === '/api/health' ||
    originalUrl.startsWith('/api/health/') ||
    originalUrl === '/api/status' ||
    originalUrl.startsWith('/api/status/') ||
    originalUrl === '/api/health-check'
  );
};

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 60 : 120, // generous limit to avoid locking out administrators
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => isHealthEndpoint(req),
  handler: (req: Request, res: Response) => {
    const ip = req.ip || req.socket?.remoteAddress;
    const details = `Rate limit exceeded on ${req.method} ${req.originalUrl} from IP ${ip}`;
    
    // Log rate limit violation to security audit trail
    void auditLog(null, 'ACCESS_DENIED', 'auth', details, ip);

    return res.status(429).json({
      success: false,
      message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.',
      error: 'RATE_LIMIT_EXCEEDED'
    });
  }
});

