import { AuthRequest } from '../../middleware/auth.middleware.js';
import prisma from '../../prisma/index.js';
import { BaseController } from '../../controllers/base.controller.js';
import { SAFE_USER_SELECT, getScopedRecords } from '../../utils/auth-helper.js';

const pickGroupFields = (body: Record<string, unknown>) => {
  const data: { name?: string; description?: string | null; color?: string } = {};
  if (typeof body.name === 'string') data.name = body.name.trim();
  if (typeof body.description === 'string' || body.description === null) data.description = body.description as string | null;
  if (typeof body.color === 'string') data.color = body.color;
  return data;
};

export class TodoGroupsController extends BaseController {
  getAll = this.handleRequest(async (req: AuthRequest) => {
    const todoScope = await getScopedRecords(req.user, 'todos');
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

  getById = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    const todoScope = await getScopedRecords(req.user, 'todos');
    return await prisma.todoGroup.findUnique({
      where: { id },
      include: {
        todos: {
          where: todoScope,
          include: { assignees: { select: SAFE_USER_SELECT } }
        }
      }
    });
  });

  create = this.handleRequest(async (req: AuthRequest) => {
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

  update = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    const fields = pickGroupFields(req.body || {});
    return await prisma.todoGroup.update({
      where: { id },
      data: fields
    });
  });

  delete = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    return await prisma.$transaction(async (tx) => {
      await tx.todo.deleteMany({
        where: { groupId: id }
      });
      return await tx.todoGroup.delete({
        where: { id }
      });
    });
  });
}
