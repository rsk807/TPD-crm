import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';

export class DepartmentsController extends BaseController {
  getAll = this.handleRequest(async () => {
    return await prisma.department.findMany({
      include: {
        _count: {
          select: { users: true }
        }
      },
      orderBy: { name: 'asc' }
    });
  });

  create = this.handleRequest(async (req: Request) => {
    const { name, description, status, isActive } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) {
      throw { status: 400, message: 'Department name is required' };
    }
    const active = typeof isActive === 'boolean' ? isActive : (status ? status === 'Active' : true);
    return await prisma.department.create({
      data: {
        name: name.trim(),
        description: typeof description === 'string' ? description.trim() : null,
        isActive: active
      }
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const { name, description, status, isActive } = req.body || {};
    const active = typeof isActive === 'boolean' ? isActive : (status ? status === 'Active' : true);
    return await prisma.department.update({
      where: { id: this.getParam(req, 'id') },
      data: {
        ...(typeof name === 'string' ? { name: name.trim() } : {}),
        ...(description !== undefined ? { description } : {}),
        isActive: active
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    return await prisma.department.delete({
      where: { id: this.getParam(req, 'id') }
    });
  });
}
