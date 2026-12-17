import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';

export class LocationsController extends BaseController {
  getAll = this.handleRequest(async () => {
    return await prisma.location.findMany({
      include: {
        _count: {
          select: { users: true }
        }
      },
      orderBy: { name: 'asc' }
    });
  });

  create = this.handleRequest(async (req: Request) => {
    const { name, address, status, isActive } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) {
      throw { status: 400, message: 'Location name is required' };
    }
    const active = typeof isActive === 'boolean' ? isActive : (status ? status === 'Active' : true);
    return await prisma.location.create({
      data: {
        name: name.trim(),
        address: typeof address === 'string' ? address.trim() : null,
        isActive: active
      }
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const { name, address, status, isActive } = req.body || {};
    const active = typeof isActive === 'boolean' ? isActive : (status ? status === 'Active' : true);
    return await prisma.location.update({
      where: { id: this.getParam(req, 'id') },
      data: {
        ...(typeof name === 'string' ? { name: name.trim() } : {}),
        ...(address !== undefined ? { address } : {}),
        isActive: active
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    return await prisma.location.delete({
      where: { id: this.getParam(req, 'id') }
    });
  });
}
