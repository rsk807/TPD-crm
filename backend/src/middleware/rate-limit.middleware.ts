import { Request } from 'express';

/**
 * Health check endpoint detector — used by rate limiters to skip health probes.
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
