import { Request, Response } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { HttpStatus } from '../../utils/response.js';

function detectGroup(permissionName: string): string {
  const name = permissionName.toLowerCase();
  if (name.startsWith('invoice') || name.startsWith('quotation') || name.startsWith('sales') || name.startsWith('order') || name.startsWith('payment')) {
    return 'Sales';
  }
  if (name.startsWith('customer') || name.startsWith('lead') || name.startsWith('contact') || name.startsWith('department') || name.startsWith('crm') || name.startsWith('user')) {
    return 'CRM';
  }
  if (name.startsWith('bill') || name.startsWith('purchase') || name.startsWith('vendor')) {
    return 'Purchase';
  }
  if (name.startsWith('stock') || name.startsWith('inventory') || name.startsWith('product') || name.startsWith('warehouse')) {
    return 'Inventory';
  }
  if (name.startsWith('expense') || name.startsWith('ledger') || name.startsWith('category') || name.startsWith('finance')) {
    return 'Finance';
  }
  if (name.startsWith('ticket') || name.startsWith('support')) {
    return 'Support';
  }
  if (name.startsWith('report')) {
    return 'Reports';
  }
  if (name.startsWith('role') || name.startsWith('permission') || name.startsWith('settings') || name.startsWith('audit') || name.startsWith('system')) {
    return 'System';
  }
  if (name.startsWith('dashboard')) {
    return 'Dashboard';
  }
  return 'System';
}

export class PermissionController extends BaseController {
  getAll = this.handleRequest(async () => {
    return await prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { name: 'asc' }]
    });
  });

  create = this.handleRequest(async (req: Request, res: Response) => {
    const { name, module, description } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Permission key is required'
      };
    }

    const trimmedName = name.trim();
    
    // Validate lowercase only
    if (trimmedName !== trimmedName.toLowerCase()) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Permission key must be lowercase only'
      };
    }

    // Validate dot notation
    const dotNotationPattern = /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)+$/;
    if (!dotNotationPattern.test(trimmedName)) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Permission key must use dot notation (e.g., module.action)'
      };
    }

    // Validate unique permission
    const existing = await prisma.permission.findUnique({
      where: { name: trimmedName }
    });

    if (existing) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Permission key already exists'
      };
    }

    // Auto-detect module/group if not provided or empty
    const detectedModule = (module && module.trim()) ? module.trim() : detectGroup(trimmedName);

    const permission = await prisma.permission.create({
      data: {
        name: trimmedName,
        module: detectedModule,
        description: description || `Allows access to ${trimmedName}`
      }
    });

    return {
      status: HttpStatus.CREATED,
      message: 'Permission created successfully',
      data: permission
    };
  });

  update = this.handleRequest(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { name, module, description } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Permission key is required'
      };
    }

    const trimmedName = name.trim();
    
    // Validate lowercase only
    if (trimmedName !== trimmedName.toLowerCase()) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Permission key must be lowercase only'
      };
    }

    // Validate dot notation
    const dotNotationPattern = /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)+$/;
    if (!dotNotationPattern.test(trimmedName)) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Permission key must use dot notation (e.g., module.action)'
      };
    }

    // Verify existing record
    const targetPermission = await prisma.permission.findUnique({
      where: { id }
    });

    if (!targetPermission) {
      return {
        status: HttpStatus.NOT_FOUND,
        message: 'Permission not found'
      };
    }

    // Validate unique name among OTHER permission records
    const duplicate = await prisma.permission.findFirst({
      where: {
        name: trimmedName,
        id: { not: id }
      }
    });

    if (duplicate) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Permission key is already in use by another permission'
      };
    }

    const detectedModule = (module && module.trim()) ? module.trim() : detectGroup(trimmedName);

    const updated = await prisma.permission.update({
      where: { id },
      data: {
        name: trimmedName,
        module: detectedModule,
        description: description || `Allows access to ${trimmedName}`
      }
    });

    return {
      status: HttpStatus.OK,
      message: 'Permission updated successfully',
      data: updated
    };
  });

  delete = this.handleRequest(async (req: Request, res: Response) => {
    const { id } = req.params;

    const targetPermission = await prisma.permission.findUnique({
      where: { id }
    });

    if (!targetPermission) {
      return {
        status: HttpStatus.NOT_FOUND,
        message: 'Permission not found'
      };
    }

    // Prevent deletion of critical permissions:
    const critical = ['dashboard.view', 'role.view', 'role.manage', 'permission.view', 'permission.manage', 'settings.view', 'settings.manage', 'audit.view'];
    if (critical.includes(targetPermission.name)) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: `Deletion of critical system permission "${targetPermission.name}" is strictly prohibited for security safety.`
      };
    }

    // Clean up role assignments (role_permissions) first
    await prisma.rolePermission.deleteMany({
      where: { permissionId: id }
    });

    // Delete permission record
    await prisma.permission.delete({
      where: { id }
    });

    return {
      status: HttpStatus.OK,
      message: 'Permission deleted successfully'
    };
  });
}
