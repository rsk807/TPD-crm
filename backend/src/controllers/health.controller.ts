import { Request, Response } from 'express';
import prisma from '../prisma/index.js';
import { config } from '../config/index.js';

export type DependencyClassification = 'required' | 'optional';

export interface DependencyStatus {
  status: 'healthy' | 'unhealthy' | 'unreachable' | 'not_configured' | 'warning';
  classification: DependencyClassification;
  latencyMs?: number;
  error?: string;
  details?: Record<string, unknown>;
}

export class HealthController {
  /**
   * 1. Liveness Probe (GET /health, GET /health/live, GET /status)
   * Ultra-fast & lightweight: verifies Node.js process is alive and Express event loop is responding.
   * Never blocks or checks downstream services.
   */
  public getLiveness = (_req: Request, res: Response): Response => {
    return res.status(200).json({
      success: true,
      status: 'alive',
      version: config.version,
      build: config.build,
      commit: config.commit,
      timestamp: new Date().toISOString(),
    });
  };

  /**
   * Helper: Probe database with latency measurement
   */
  private async checkDatabase(): Promise<DependencyStatus> {
    const startTime = Date.now();
    try {
      // 3-second timeout for DB readiness probe
      await Promise.race([
        prisma.$queryRaw`SELECT 1`,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Database ping timed out after 3000ms')), 3000)
        ),
      ]);
      const latencyMs = Date.now() - startTime;
      return {
        status: 'healthy',
        classification: 'required',
        latencyMs,
      };
    } catch (err: unknown) {
      const latencyMs = Date.now() - startTime;
      const isProd = process.env.NODE_ENV === 'production';
      return {
        status: 'unreachable',
        classification: 'required',
        latencyMs,
        error: isProd ? 'Database connection check failed' : (err instanceof Error ? err.message : String(err)),
      };
    }
  }

  /**
   * 2. Readiness Probe (GET /health/ready, GET /api/health/ready, and GET /api/health)
   * Classifies dependencies as required vs optional:
   * - Required dependency unavailable (e.g. database) => readiness FAIL (HTTP 503)
   * - Optional dependency unavailable (e.g. redis) => readiness WARN/DEGRADED (HTTP 200)
   */
  public getReadiness = async (_req: Request, res: Response): Promise<Response> => {
    const dbStatus = await this.checkDatabase();

    const services: Record<string, DependencyStatus> = {
      api: {
        status: 'healthy',
        classification: 'required',
      },
      database: dbStatus,
      redis: {
        status: 'not_configured',
        classification: 'optional',
      },
      storage: {
        status: 'healthy',
        classification: 'required',
      },
    };

    // Check if any REQUIRED dependency is down
    const requiredFailed = Object.values(services).some(
      (s) => s.classification === 'required' && s.status !== 'healthy'
    );

    // Check if any OPTIONAL dependency has warnings
    const optionalWarning = Object.values(services).some(
      (s) => s.classification === 'optional' && s.status !== 'healthy' && s.status !== 'not_configured'
    );

    let status: 'ready' | 'degraded' | 'unhealthy' = 'ready';
    let statusCode = 200;

    if (requiredFailed) {
      status = 'unhealthy';
      statusCode = 503;
    } else if (optionalWarning) {
      status = 'degraded';
      statusCode = 200;
    }

    const payload = {
      success: !requiredFailed,
      status,
      version: config.version,
      build: config.build,
      commit: config.commit,
      timestamp: new Date().toISOString(),
      services,
    };

    return res.status(statusCode).json(payload);
  };

  /**
   * 3. General Health Check (GET /api/health, GET /api/status, GET /api/health-check)
   * Standard production health payload with backwards-compatible fields, metadata, and DB latency.
   */
  public getHealth = async (_req: Request, res: Response): Promise<Response> => {
    const dbStatus = await this.checkDatabase();
    const isHealthy = dbStatus.status === 'healthy';

    const payload = {
      success: isHealthy,
      status: isHealthy ? 'healthy' : 'unhealthy',
      version: config.version,
      build: config.build,
      commit: config.commit,
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime()),
      services: {
        api: 'healthy',
        database: dbStatus,
      },
    };

    const statusCode = isHealthy ? 200 : 503;
    return res.status(statusCode).json(payload);
  };

  /**
   * 4. Deep Diagnostics (GET /health/details, GET /api/health/details)
   * Exposes deep system metrics, memory, uptime, database latency, and process diagnostics.
   */
  public getDetails = async (_req: Request, res: Response): Promise<Response> => {
    const dbStatus = await this.checkDatabase();
    const isHealthy = dbStatus.status === 'healthy';

    const memUsage = process.memoryUsage();
    const formatMb = (bytes: number) => Math.round((bytes / 1024 / 1024) * 100) / 100;

    const payload = {
      success: isHealthy,
      status: isHealthy ? 'healthy' : 'degraded',
      version: config.version,
      build: config.build,
      commit: config.commit,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      platform: process.platform,
      processId: process.pid,
      memory: {
        rssMb: formatMb(memUsage.rss),
        heapTotalMb: formatMb(memUsage.heapTotal),
        heapUsedMb: formatMb(memUsage.heapUsed),
        externalMb: formatMb(memUsage.external),
      },
      diagnostics: {
        databaseLatencyMs: dbStatus.latencyMs ?? 0,
        activeProcessCount: 1,
        eventLoopResponding: true,
      },
      dependencies: {
        database: {
          ...dbStatus,
          provider: 'postgresql',
        },
        redis: {
          status: 'not_configured',
          classification: 'optional' as const,
        },
        storage: {
          status: 'healthy',
          classification: 'required' as const,
          type: 'local_disk',
        },
      },
    };

    const statusCode = isHealthy ? 200 : 503;
    return res.status(statusCode).json(payload);
  };
}

export const healthController = new HealthController();
