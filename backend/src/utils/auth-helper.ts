import { Request } from 'express';
import prisma from '../prisma/index.js';
import { isSuperRole } from '../permissions/index.js';

export function isAdmin(req: Request): boolean {
  const user = (req as any).user;
  if (!user) return false;
  return isSuperRole(user.roles || []);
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

export async function canAssignLead(user: any): Promise<boolean> {
  if (!user) return false;
  if (isSuperRole(user.roles || [])) return true;
  const permissions = await getUserPermissions(user.id);
  return permissions.includes('lead.assign') || permissions.includes('lead.assign.all');
}

// Global scope/ownership builder helper
export async function getScopedRecords(user: any, type: string): Promise<any> {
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
      if (permissions.includes('todo.view.all')) return {};
      if (permissions.includes('todo.view')) {
        return {
          OR: [
            { assignees: { some: { id: user.id } } },
            { creatorId: user.id },
            { assignees: { none: {} } }
          ]
        };
      }
      if (permissions.includes('todo.view.assigned')) {
        return {
          OR: [
            { assignees: { some: { id: user.id } } },
            { creatorId: user.id }
          ]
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
      return {};
  }
}

export async function getOwnershipFilter(
  req: Request,
  type: 'leads' | 'customers' | 'contacts' | 'tickets' | 'sales_data'
): Promise<any> {
  const user = (req as any).user;
  if (!user) return { id: 'none' };
  return await getScopedRecords(user, type);
}
