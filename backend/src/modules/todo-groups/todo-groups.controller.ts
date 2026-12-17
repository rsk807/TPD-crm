import { Request, Response } from 'express';
import prisma from '../../prisma/index.js';
import { BaseController } from '../../controllers/base.controller.js';
import { SAFE_USER_SELECT, getScopedRecords } from '../../utils/auth-helper.js';

const pickGroupFields = (body: Record<string, any>) => {
  const data: Record<string, any> = {};
  if (typeof body.name === 'string') data.name = body.name.trim();
  if (typeof body.description === 'string' || body.description === null) data.description = body.description;
  if (typeof body.color === 'string') data.color = body.color;
  return data;
};

export class TodoGroupsController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const todoScope = await getScopedRecords((req as any).user, 'todos');
    return await prisma.todoGroup.findMany({
      include: {
        _count: {
          select: {
            todos: Object.keys(todoScope).length > 0 ? { where: todoScope } : true,
          },
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  getById = this.handleRequest(async (req: Request) => {
    const todoScope = await getScopedRecords((req as any).user, 'todos');
    return await prisma.todoGroup.findUnique({
      where: { id: req.params.id },
      include: {
        todos: {
          where: todoScope,
          include: { assignees: { select: SAFE_USER_SELECT } }
        }
      }
    });
  });

  create = this.handleRequest(async (req: Request) => {
    const fields = pickGroupFields(req.body || {});
    if (!fields.name) throw { status: 400, message: 'Group name is required' };
    return await prisma.todoGroup.create({
      data: {
        name: fields.name,
        description: fields.description,
        color: fields.color,
      }
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const fields = pickGroupFields(req.body || {});
    return await prisma.todoGroup.update({
      where: { id: req.params.id },
      data: fields
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    return await prisma.$transaction(async (tx) => {
      await tx.todo.deleteMany({
        where: { groupId: req.params.id }
      });
      return await tx.todoGroup.delete({
        where: { id: req.params.id }
      });
    });
  });
}
