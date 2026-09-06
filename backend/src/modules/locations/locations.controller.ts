import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';

export class LocationsController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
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
    const { id, status, isActive, ...data } = req.body;
    const active = typeof isActive === 'boolean' ? isActive : (status ? status === 'Active' : true);
    return await prisma.location.create({
      data: {
        ...data,
        isActive: active
      }
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const { id, status, isActive, ...data } = req.body;
    const active = typeof isActive === 'boolean' ? isActive : (status ? status === 'Active' : true);
    return await prisma.location.update({
      where: { id: req.params.id },
      data: {
        ...data,
        isActive: active
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    return await prisma.location.delete({
      where: { id: req.params.id }
    });
  });
}
