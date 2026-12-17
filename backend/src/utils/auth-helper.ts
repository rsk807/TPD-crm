import { Request } from 'express';
import prisma from '../prisma/index.js';
import { isSuperRole, isAdminRole } from '../permissions/index.js';
import type { AuthRequest } from '../middleware/auth.middleware.js';

type RoleLike = string | { name: string };
type UserLike = { id: string; roles?: RoleLike[] };
export type ScopedWhere = {
  customerId?: { in: string[] };
  id?: unknown;
  assignedUserId?: string;
  OR?: Array<Record<string, unknown>>;
  AND?: Array<Record<string, unknown>>;
  [key: string]: unknown;
};

export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  employeeCode: true,
  designation: true,
  avatar: true,
} as const;

export function getParam(req: Request, key = 'id'): string {
  const raw = req.params?.[key];
  return Array.isArray(raw) ? raw[0] || '' : raw || '';
}

export function isAdmin(req: AuthRequest): boolean {
  const user = req.user;
  if (!user) return false;
  return isSuperRole(user.roles || []);
}

export function hasExactAdminRole(userOrRoles: RoleLike[] | { roles?: RoleLike[] } | null | undefined): boolean {
  const roles = Array.isArray(userOrRoles) ? userOrRoles : (userOrRoles?.roles || []);
  return isAdminRole(roles);
}

export async function getUserPermissions(userId: string): Promise<string[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: {
        include: {
          permissions: {
            include: {
              permission: true
            }
          }
        }
      }
    }
  });

  if (!user) return [];
  return user.roles.flatMap(role => 
    role.permissions.map(rp => rp.permission.name)
  );
}

export async function hasPermission(userId: string, requiredPermission: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: true
    }
  });
  if (!user) return false;
  if (isSuperRole(user.roles)) return true;

  const permissions = await getUserPermissions(userId);
  return permissions.includes(requiredPermission);
}

export async function hasAnyPermission(userId: string, requiredPermissions: string[]): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: true
    }
  });
  if (!user) return false;
  if (isSuperRole(user.roles)) return true;

  const permissions = await getUserPermissions(userId);
  return requiredPermissions.some(p => permissions.includes(p));
}

// Global action authorization checks
export async function canView(userId: string, moduleName: string): Promise<boolean> {
  return await hasPermission(userId, `${moduleName}.view`);
}

export async function canCreate(userId: string, moduleName: string): Promise<boolean> {
  return await hasPermission(userId, `${moduleName}.create`);
}

export async function canManage(userId: string, moduleName: string): Promise<boolean> {
  return await hasAnyPermission(userId, [`${moduleName}.update`, `${moduleName}.manage`]);
}

export async function canDelete(userId: string, moduleName: string): Promise<boolean> {
  return await hasPermission(userId, `${moduleName}.delete`);
}

export async function canAssignLead(user: UserLike | null | undefined): Promise<boolean> {
  if (!user) return false;
  if (isSuperRole(user.roles || [])) return true;
  const permissions = await getUserPermissions(user.id);
  return permissions.includes('lead.assign') || permissions.includes('lead.assign.all');
}

// Global scope/ownership builder helper
export async function getScopedRecords(user: UserLike | null | undefined, type: string): Promise<ScopedWhere> {
  if (!user) return { id: 'none' };

  if (isSuperRole(user.roles || [])) {
    return {};
  }

  const permissions = await getUserPermissions(user.id);
  const normalizedType = type.toLowerCase().trim();

  switch (normalizedType) {
    case 'leads':
    case 'lead': {
      // 1. Global View Access
      if (permissions.includes('lead.view.all')) {
        return {};
      }
      // 2. Strict Assigned View Only
      if (permissions.includes('lead.view.assigned')) {
        return { assignedUserId: user.id };
      }
      // 3. Standard Scoped Lead View (Assigned to user or unassigned pool)
      if (permissions.includes('lead.view')) {
        return {
          OR: [
            { assignedUserId: user.id },
            { assignedUserId: null }
          ]
        };
      }
      // 4. Blocked: no lead view permission
      return { id: 'none' };
    }

    case 'customers':
    case 'customer': {
      if (permissions.includes('customer.view.all')) return {};
      if (permissions.includes('customer.view.assigned')) return { assignedUserId: user.id };
      if (permissions.includes('customer.view')) return { OR: [{ assignedUserId: user.id }, { assignedUserId: null }] };
      return { id: 'none' };
    }

    case 'contacts':
    case 'contact': {
      if (permissions.includes('contact.view.all')) return {};
      if (permissions.includes('contact.view.assigned')) return { assignedUserId: user.id };
      if (permissions.includes('contact.view')) return { OR: [{ assignedUserId: user.id }, { assignedUserId: null }] };
      return { id: 'none' };
    }

    case 'tickets':
    case 'ticket':
      if (permissions.includes('ticket.view.all')) return {};
      if (permissions.includes('ticket.view.assigned') || permissions.includes('ticket.view')) return { assignedUserId: user.id };
      return { id: 'none' };

    case 'todos':
    case 'todo':
      if (permissions.includes('todo.view.all') || permissions.includes('todo.manage')) return {};
      if (permissions.includes('todo.view') || permissions.includes('todo.view.assigned')) {
        return {
          OR: [
            { assignees: { some: { id: user.id } } },
            { creatorId: user.id },
          ],
        };
      }
      return { id: 'none' };

    case 'sales_data':
    case 'invoices':
    case 'invoice':
    case 'payments':
    case 'payment':
    case 'quotations':
    case 'quotation':
    case 'orders':
    case 'order': {
      if (permissions.includes('sales.dashboard.view') || permissions.includes('invoice.view.all') || permissions.includes('order.view.all') || permissions.includes('quotation.view.all')) {
        return {};
      }
      // Find all customer IDs assigned to this user
      const assignedCustomers = await prisma.customer.findMany({
        where: { assignedUserId: user.id },
        select: { id: true }
      });
      const customerIds = assignedCustomers.map(c => c.id);
      return { customerId: { in: customerIds } };
    }

    default:
      // Fail closed on any unrecognized scope type
      return { id: 'none' };
  }
}

export async function getOwnershipFilter(
  req: AuthRequest,
  type: 'leads' | 'customers' | 'contacts' | 'tickets' | 'sales_data' | 'todos'
): Promise<ScopedWhere> {
  const user = req.user;
  if (!user) return { id: 'none' };
  return await getScopedRecords(user, type);
}

/**
 * Checks whether a given ownershipFilter allows global (unrestricted) access.
 */
export function isUnrestrictedScope(ownershipFilter: ScopedWhere | null | undefined): boolean {
  return Boolean(ownershipFilter && Object.keys(ownershipFilter).length === 0);
}

/**
 * Composes an ownership scope safely with additional Prisma filters using AND.
 */
export function composeScopedWhere(ownershipFilter: ScopedWhere, extra: ScopedWhere = {}): ScopedWhere {
  const clauses: ScopedWhere[] = [];
  if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
    clauses.push(ownershipFilter);
  }
  if (extra && Object.keys(extra).length > 0) {
    clauses.push(extra);
  }
  if (clauses.length === 0) return {};
  if (clauses.length === 1) return clauses[0];
  return { AND: clauses };
}

/**
 * Fetches a single record by ID while strictly enforcing ownershipFilter.
 * Distinguishes between 404 (not found) and 403 (forbidden due to ownership scope).
 */
export async function findScopedOrThrow<T>(
  model: {
    findUnique: (args: { where: { id: string }; select: { id: true } }) => Promise<{ id: string } | null>;
    findFirst: (args: ScopedWhere) => Promise<T | null>;
  },
  id: string,
  ownershipFilter: ScopedWhere,
  label = 'Record',
  includeOrSelect?: ScopedWhere
): Promise<T> {
  const exists = await model.findUnique({ where: { id }, select: { id: true } });
  if (!exists) {
    throw { status: 404, message: `${label} not found` };
  }

  const scoped = await model.findFirst({
    where: composeScopedWhere(ownershipFilter, { id }),
    ...(includeOrSelect || {}),
  });

  if (!scoped) {
    throw { status: 403, message: `You do not have permission to access this ${label.toLowerCase()}` };
  }

  return scoped;
}
