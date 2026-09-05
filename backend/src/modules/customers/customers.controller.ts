import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getOwnershipFilter } from '../../utils/auth-helper.js';
import { isSuperRole } from '../../permissions/index.js';

export class CustomersController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { search, status, source, assignedUserId } = req.query as any;

    const ownershipFilter = await getOwnershipFilter(req, 'customers');
    const andClauses: any[] = [];

    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      andClauses.push(ownershipFilter);
    }
    if (search) {
      andClauses.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
          { companyName: { contains: search, mode: 'insensitive' } },
        ]
      });
    }
    if (status && status !== 'all') {
      andClauses.push({ status });
    }
    if (source && source !== 'all') {
      andClauses.push({ source });
    }
    if (!ownershipFilter.assignedUserId && assignedUserId && assignedUserId !== 'all') {
      andClauses.push({ assignedUserId });
    }

    const where: any = andClauses.length > 0 ? { AND: andClauses } : {};

    return await prisma.customer.findMany({
      where,
      include: {
        assignedUser: {
          select: { id: true, firstName: true, lastName: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  getById = this.handleRequest(async (req: Request) => {
    const ownershipFilter = await getOwnershipFilter(req, 'customers');
    const item = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: {
        assignedUser: {
          select: { id: true, firstName: true, lastName: true }
        },
        contacts: true,
        leads: { include: { assignedUser: { select: { id: true, firstName: true, lastName: true } } } },
        meetings: { include: { attendees: { select: { id: true, firstName: true, lastName: true } }, reminders: true } },
        todos: { include: { assignees: { select: { id: true, firstName: true, lastName: true } } } },
        activities: { orderBy: { createdAt: 'desc' }, take: 100 },
        tickets: true,
      }
    });
    if (!item) return null;
    if (ownershipFilter.assignedUserId && item.assignedUserId !== ownershipFilter.assignedUserId) {
      throw { status: 403, message: 'You do not have access to this customer' };
    }
    return item;
  });

  create = this.handleRequest(async (req: Request) => {
    const { id, ...data } = req.body;
    
    // Clean up empty strings or 'none' for relations
    const cleanedData: any = { ...data };
    if (cleanedData.assignedUserId === 'none' || cleanedData.assignedUserId === '') {
      cleanedData.assignedUserId = null;
    }

    // Duplicate check
    if (cleanedData.email && cleanedData.email.trim()) {
      const existing = await prisma.customer.findFirst({
        where: { email: { equals: cleanedData.email.trim(), mode: 'insensitive' } }
      });
      if (existing) {
        throw { status: 400, message: `A customer with this email already exists (Customer ID: ${existing.id})` };
      }
    }

    const activeUser = (req as any).user;
    if (!cleanedData.assignedUserId && activeUser && !isSuperRole(activeUser.roles || [])) {
      cleanedData.assignedUserId = activeUser.id;
    }

    const customer = await prisma.customer.create({
      data: cleanedData,
      include: {
        assignedUser: {
          select: { id: true, firstName: true, lastName: true }
        }
      }
    });

    await prisma.crmActivity.create({
      data: {
        actorId: activeUser?.id,
        customerId: customer.id,
        type: 'CUSTOMER_CREATED',
        message: `Customer ${customer.name} created`
      }
    });

    return customer;
  });

  update = this.handleRequest(async (req: Request) => {
    const ownershipFilter = await getOwnershipFilter(req, 'customers');
    const existing = await prisma.customer.findUnique({ where: { id: req.params.id } });
    if (!existing) throw { status: 404, message: 'Customer not found' };
    if (ownershipFilter.assignedUserId && existing.assignedUserId !== ownershipFilter.assignedUserId) {
      throw { status: 403, message: 'You do not have access to this customer' };
    }

    const activeUser = (req as any).user;
    const { id, ...data } = req.body;
    const updateData: any = { ...data };
    
    if (updateData.assignedUserId === 'none' || updateData.assignedUserId === '') {
      updateData.assignedUserId = null;
    }

    const updated = await prisma.customer.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        assignedUser: {
          select: { id: true, firstName: true, lastName: true }
        }
      }
    });

    await prisma.crmActivity.create({
      data: {
        actorId: activeUser?.id,
        customerId: existing.id,
        type: 'CUSTOMER_UPDATED',
        message: `Customer ${updated.name} profile updated`
      }
    });

    return updated;
  });

  delete = this.handleRequest(async (req: Request) => {
    const ownershipFilter = await getOwnershipFilter(req, 'customers');
    const existing = await prisma.customer.findUnique({ where: { id: req.params.id } });
    if (!existing) throw { status: 404, message: 'Customer not found' };
    if (ownershipFilter.assignedUserId && existing.assignedUserId !== ownershipFilter.assignedUserId) {
      throw { status: 403, message: 'You do not have access to this customer' };
    }

    const id = req.params.id;
    return await prisma.$transaction(async (tx) => {
      await tx.todo.updateMany({ where: { customerId: id }, data: { customerId: null } });
      await tx.meeting.updateMany({ where: { customerId: id }, data: { customerId: null } });
      await tx.ticket.updateMany({ where: { customerId: id }, data: { customerId: null } });
      await tx.lead.updateMany({ where: { customerId: id }, data: { customerId: null } });
      await tx.contact.deleteMany({ where: { customerId: id } });

      return await tx.customer.delete({
        where: { id }
      });
    });
  });
}
