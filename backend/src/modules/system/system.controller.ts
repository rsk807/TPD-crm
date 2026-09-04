import { Request, Response } from 'express';
import prisma from '../../prisma/index.js';
import { sendResponse, HttpStatus } from '../../utils/response.js';
import { auditLog } from '../../utils/audit.js';
import jwt from 'jsonwebtoken';
import { config } from '../../config/index.js';
import { emailService } from '../../services/email.service.js';

export const getSettings = async (req: Request, res: Response) => {
  try {
    const { group } = req.query;
    const where = group ? { group: group as string } : {};
    
    const settings = await prisma.setting.findMany({ where });
    
    // Transform to object for easier frontend use
    const settingsObj = settings.reduce((acc: any, s) => {
      acc[s.key] = s.value;
      return acc;
    }, {});

    return sendResponse(res, HttpStatus.OK, 'Settings fetched', settingsObj);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const updateSettings = async (req: Request, res: Response) => {
  try {
    const { settings, group } = req.body; // settings is an object of key-value pairs
    const userId = (req as any).user?.id || null;

    const updates = Object.entries(settings).map(([key, value]) => {
      return prisma.setting.upsert({
        where: { key },
        update: { value: String(value), group: group || 'general' },
        create: { key, value: String(value), group: group || 'general' },
      });
    });

    await prisma.$transaction(updates);

    await auditLog(userId, 'UPDATE_SETTINGS', 'SYSTEM', `Updated ${group || 'general'} settings`);

    return sendResponse(res, HttpStatus.OK, 'Settings updated');
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const getSystemInfo = async (req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [notifications, unreadNotifications, auditLogs] = await Promise.all([
      prisma.notification.count({ where: { deletedAt: null } }),
      prisma.notification.count({ where: { isRead: false, archivedAt: null, deletedAt: null } }),
      prisma.auditLog.count(),
    ]);
    const email = await emailService.health();
    const probe = jwt.sign({ purpose: 'health-check' }, config.jwt.secret, { expiresIn: '5s' });
    const tokenValidation = Boolean(jwt.verify(probe, config.jwt.secret));
    const info = {
      version: '1.0.0',
      nodeVersion: process.version,
      platform: process.platform,
      memoryUsage: process.memoryUsage(),
      uptime: process.uptime(),
      health: {
        api: 'healthy',
        database: 'healthy',
        auth: { status: tokenValidation ? 'healthy' : 'unhealthy', jwtStatus: 'configured', jwtLength: config.jwt.secret.length, tokenValidation },
        email,
        notifications: { status: 'healthy', total: notifications, unread: unreadNotifications },
        audit: { status: 'healthy', records: auditLogs },
      },
      emailMessage: email.connected ? null : 'Email service not configured.',
    };

    return sendResponse(res, HttpStatus.OK, 'System information fetched', info);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const getEmailStatus = async (req: Request, res: Response) => {
  const health = await emailService.health(req.query.verify === 'true');
  return res.status(HttpStatus.OK).json({ success: true, ...health, data: health });
};

export const getAuthStatus = async (_req: Request, res: Response) => {
  try {
    const token = jwt.sign({ purpose: 'health-check' }, config.jwt.secret, { expiresIn: '5s' });
    jwt.verify(token, config.jwt.secret);
    return sendResponse(res, HttpStatus.OK, 'Authentication healthy', {
      status: 'healthy', jwtStatus: 'configured', jwtLength: config.jwt.secret.length, tokenValidation: true,
    });
  } catch (error: any) {
    return sendResponse(res, HttpStatus.OK, 'Authentication unhealthy', { status: 'unhealthy', tokenValidation: false, reason: error.message });
  }
};

export const sendTestEmail = async (req: Request, res: Response) => {
  const actorId = (req as any).user?.id;
  const to = String(req.body.to || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return sendResponse(res, HttpStatus.BAD_REQUEST, 'Valid email address is required');
  try {
    const result = await emailService.sendTestEmail(to, { userId: actorId, actorId, recordId: to });
    if (result.sent) await auditLog(actorId, 'EMAIL_TEST_SUCCESS', 'system', `Test email delivered to ${to}`, req.ip);
    return sendResponse(res, HttpStatus.OK, result.sent ? 'Test email sent' : 'Email delivery failed', result);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.OK, 'Email delivery failed', { sent: false, reason: error.message });
  }
};

export const clearCache = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || null;
    
    // Clear Finance Dashboard Cache as an example
    await prisma.financeDashboardCache.deleteMany({});
    
    await auditLog(userId, 'CLEAR_CACHE', 'SYSTEM', 'System cache cleared');

    return sendResponse(res, HttpStatus.OK, 'Cache cleared successfully');
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};
