import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { AuthRequest } from '../../middleware/auth.middleware.js';
import prisma from '../../prisma/index.js';
import { sendResponse, HttpStatus, getErrorMessage } from '../../utils/response.js';
import { auditLog } from '../../utils/audit.js';
import { getParam } from '../../utils/auth-helper.js';

export interface AppModuleConfig {
  id: string;
  code: string;
  name: string;
  description: string;
  isEnabled: boolean;
  isNavVisible: boolean;
  roleRestricted: boolean;
  category: string;
}

export const SYSTEM_MODULES_CATALOG: AppModuleConfig[] = [
  { id: 'dashboard', code: 'dashboard', name: 'Dashboard', description: 'Executive KPIs, pipeline metrics, and system activity overviews.', isEnabled: true, isNavVisible: true, roleRestricted: false, category: 'Core' },
  { id: 'crm', code: 'crm', name: 'CRM', description: 'Core customer relationship management and account governance.', isEnabled: true, isNavVisible: true, roleRestricted: false, category: 'Core' },
  { id: 'sales', code: 'sales', name: 'Sales', description: 'Quotations, sales orders, invoices, and payment collection.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Sales & Revenue' },
  { id: 'customers', code: 'customers', name: 'Customers', description: 'Enterprise client directory, account tiers, and contract tracking.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'CRM' },
  { id: 'contacts', code: 'contacts', name: 'Contacts', description: 'Individual client stakeholders, communication profiles, and touchpoints.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'CRM' },
  { id: 'leads', code: 'leads', name: 'Leads', description: 'Lead capture, Kanban stages, value qualification, and conversion.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Sales & Revenue' },
  { id: 'tasks', code: 'tasks', name: 'Tasks', description: 'Collaborative task assignments, progress tracking, and group workflows.', isEnabled: true, isNavVisible: true, roleRestricted: false, category: 'Operations' },
  { id: 'meetings', code: 'meetings', name: 'Meetings', description: 'Schedule client meetings, calls, automated reminders, and calendar sync.', isEnabled: true, isNavVisible: true, roleRestricted: false, category: 'Operations' },
  { id: 'finance', code: 'finance', name: 'Finance', description: 'Expense tracking, manager approvals, and double-entry general ledger.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Finance' },
  { id: 'reports', code: 'reports', name: 'Reports', description: 'Real-time sales, purchasing, inventory valuation, and P&L statements.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Analytics' },
  { id: 'inventory', code: 'inventory', name: 'Inventory', description: 'Multi-warehouse inventory, stock valuation, and low stock alerts.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Operations' },
  { id: 'purchase', code: 'purchase', name: 'Purchase', description: 'Vendor management, purchase orders, goods receipts, and vendor bills.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Operations' },
  { id: 'support', code: 'support', name: 'Support', description: 'Customer support ticketing, SLA deadlines, and ticket workflows.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'Support' },
  { id: 'notifications', code: 'notifications', name: 'Notifications', description: 'Real-time alerts, assignment notifications, and request approvals.', isEnabled: true, isNavVisible: true, roleRestricted: false, category: 'System' },
  { id: 'settings', code: 'settings', name: 'Settings', description: 'System administration, RBAC role presets, and audit logs.', isEnabled: true, isNavVisible: true, roleRestricted: true, category: 'System' },
];

export const getModules = async (_req: Request, res: Response) => {
  try {
    const setting = await prisma.setting.findUnique({ where: { key: 'system_modules' } });
    let modules = SYSTEM_MODULES_CATALOG;
    if (setting && setting.value) {
      try {
        const overrides = JSON.parse(setting.value);
        if (Array.isArray(overrides)) {
          modules = SYSTEM_MODULES_CATALOG.map(def => {
            const match = overrides.find(o => o.code === def.code || o.id === def.id);
            return match ? { ...def, ...match } : def;
          });
        }
      } catch {
        // use default
      }
    }
    return sendResponse(res, HttpStatus.OK, 'Modules fetched successfully', modules);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const toggleModule = async (req: AuthRequest, res: Response) => {
  try {
    const code = getParam(req, 'id') || getParam(req, 'code');
    const { isEnabled, enabled } = req.body || {};
    const rawStatus = isEnabled !== undefined ? isEnabled : enabled;
    if (typeof rawStatus !== 'boolean') {
      return sendResponse(res, HttpStatus.BAD_REQUEST, 'Boolean isEnabled flag is required');
    }
    const newStatus = rawStatus;
    const userId = req.user?.id || null;

    const setting = await prisma.setting.findUnique({ where: { key: 'system_modules' } });
    let currentList: AppModuleConfig[] = SYSTEM_MODULES_CATALOG;
    if (setting && setting.value) {
      try {
        const parsed = JSON.parse(setting.value);
        if (Array.isArray(parsed)) currentList = parsed;
      } catch {
        // ignore invalid stored JSON
      }
    }

    let target = currentList.find(m => m.code === code || m.id === code);
    if (target) {
      target.isEnabled = newStatus;
    } else {
      const def = SYSTEM_MODULES_CATALOG.find(m => m.code === code || m.id === code);
      if (def) {
        target = { ...def, isEnabled: newStatus };
        currentList.push(target);
      }
    }

    await prisma.setting.upsert({
      where: { key: 'system_modules' },
      update: { value: JSON.stringify(currentList), group: 'modules' },
      create: { key: 'system_modules', value: JSON.stringify(currentList), group: 'modules' }
    });

    await auditLog(userId, newStatus ? 'ENABLE_MODULE' : 'DISABLE_MODULE', 'SYSTEM', `Module ${target?.name || code} ${newStatus ? 'enabled' : 'disabled'}`);

    return sendResponse(res, HttpStatus.OK, `Module ${target?.name || code} ${newStatus ? 'enabled' : 'disabled'}`, target);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const getAuditLogs = async (req: Request, res: Response) => {
  try {
    const { userId, module, action, search, since, limit } = req.query;
    const where: Prisma.AuditLogWhereInput = {};
    if (userId) where.userId = userId as string;
    if (module) where.module = module as string;
    if (action) where.action = action as string;
    if (since) {
      const parsedSince = new Date(since as string);
      if (Number.isNaN(parsedSince.getTime())) {
        return sendResponse(res, HttpStatus.BAD_REQUEST, 'Invalid since timestamp');
      }
      where.createdAt = { gte: parsedSince };
    }
    if (search) {
      const q = search as string;
      where.OR = [
        { action: { contains: q, mode: 'insensitive' } },
        { module: { contains: q, mode: 'insensitive' } },
        { details: { contains: q, mode: 'insensitive' } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const take = Math.min(Math.max(1, parseInt(limit as string) || 200), 1000);

    const logs = await prisma.auditLog.findMany({
      where,
      include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take,
    });

    return sendResponse(res, HttpStatus.OK, 'Audit logs fetched', logs);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

/**
 * Super Admin monitoring feed: who is active, what they touched, and any denied attempts.
 */
export const getActivitySummary = async (_req: Request, res: Response) => {
  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [byUser, byModule, deniedCount, failedLogins, activeUsers] = await Promise.all([
      prisma.auditLog.groupBy({
        by: ['userId'],
        where: { createdAt: { gte: since }, userId: { not: null } },
        _count: { _all: true, userId: true },
        orderBy: { _count: { userId: 'desc' } },
        take: 10,
      }),
      prisma.auditLog.groupBy({
        by: ['module'],
        where: { createdAt: { gte: since } },
        _count: { _all: true, module: true },
        orderBy: { _count: { module: 'desc' } },
        take: 10,
      }),
      prisma.auditLog.count({ where: { createdAt: { gte: since }, action: 'ACCESS_DENIED' } }),
      prisma.auditLog.count({ where: { createdAt: { gte: since }, action: 'LOGIN_FAILED' } }),
      prisma.user.findMany({
        where: { lastLogin: { gte: since } },
        select: { id: true, email: true, firstName: true, lastName: true, lastLogin: true },
        orderBy: { lastLogin: 'desc' },
        take: 20,
      }),
    ]);

    const users = await prisma.user.findMany({
      where: { id: { in: byUser.map(u => u.userId!).filter(Boolean) } },
      select: { id: true, email: true, firstName: true, lastName: true },
    });
    const userById = new Map(users.map(u => [u.id, u]));

    return sendResponse(res, HttpStatus.OK, 'Activity summary fetched', {
      windowHours: 24,
      deniedCount,
      failedLogins,
      activeUsers,
      topUsers: byUser.map(u => ({ user: userById.get(u.userId!) ?? null, actions: u._count._all })),
      topModules: byModule.map(m => ({ module: m.module, actions: m._count._all })),
    });
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};
