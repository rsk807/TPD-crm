import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getOwnershipFilter, findScopedOrThrow, isUnrestrictedScope, SAFE_USER_SELECT } from '../../utils/auth-helper.js';
import { isSuperRole } from '../../permissions/index.js';

const pickCustomerFields = (body: Record<string, any>) => {
  const out: Record<string, any> = {};
  const strFields = ['name', 'email', 'phone', 'type', 'status', 'source', 'companyName', 'notes', 'address'];
  for (const f of strFields) {
    if (body[f] !== undefined) out[f] = typeof body[f] === 'string' ? body[f].trim() : body[f];
  }
  if (body.nextFollowUp !== undefined) {
    if (!body.nextFollowUp) out.nextFollowUp = null;
    else {
      const d = new Date(body.nextFollowUp);
      if (Number.isNaN(d.getTime())) throw { status: 400, message: 'Invalid nextFollowUp date' };
      out.nextFollowUp = d;
    }
  }
  if (body.assignedUserId !== undefined) {
    out.assignedUserId = (body.assignedUserId === 'none' || body.assignedUserId === '') ? null : body.assignedUserId;
  }
  return out;
};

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
    if (isUnrestrictedScope(ownershipFilter) && assignedUserId && assignedUserId !== 'all') {
      andClauses.push({ assignedUserId });
    }

    const where: any = andClauses.length > 0 ? { AND: andClauses } : {};

    return await prisma.customer.findMany({
      where,
      include: {
        assignedUser: {
          select: SAFE_USER_SELECT
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  getById = this.handleRequest(async (req: Request) => {
    const ownershipFilter = await getOwnershipFilter(req, 'customers');
    return await findScopedOrThrow(
      prisma.customer,
      this.getParam(req, 'id'),
      ownershipFilter,
      'Customer',
      {
        include: {
          assignedUser: { select: SAFE_USER_SELECT },
          contacts: true,
          leads: { include: { assignedUser: { select: SAFE_USER_SELECT } } },
          meetings: { include: { attendees: { select: SAFE_USER_SELECT }, reminders: true } },
          todos: { include: { assignees: { select: SAFE_USER_SELECT } } },
          activities: { orderBy: { createdAt: 'desc' }, take: 100 },
          tickets: true,
        }
      }
    );
  });

  create = this.handleRequest(async (req: Request) => {
    const cleanedData = pickCustomerFields(req.body || {});
    if (!cleanedData.name) {
      throw { status: 400, message: 'Customer name is required' };
    }

    // Duplicate check
    if (cleanedData.email && typeof cleanedData.email === 'string' && cleanedData.email.trim()) {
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
      data: cleanedData as any,
      include: {
        assignedUser: {
          select: SAFE_USER_SELECT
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
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'customers');
    const existing = await findScopedOrThrow<any>(prisma.customer, id, ownershipFilter, 'Customer');

    const activeUser = (req as any).user;
    const updateData = pickCustomerFields(req.body || {});
    if (
      updateData.assignedUserId !== undefined &&
      updateData.assignedUserId !== existing.assignedUserId &&
      !isSuperRole(activeUser?.roles || []) &&
      !(activeUser?.permissions || []).includes('customer.manage')
    ) {
      throw { status: 403, message: 'You do not have permission to reassign customers' };
    }

    const updated = await prisma.customer.update({
      where: { id },
      data: updateData,
      include: {
        assignedUser: {
          select: SAFE_USER_SELECT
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
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'customers');
    await findScopedOrThrow(prisma.customer, id, ownershipFilter, 'Customer');
    return await prisma.$transaction(async (tx) => {
      const [invoiceCount, orderCount, quotationCount] = await Promise.all([
        tx.invoice.count({ where: { customerId: id } }),
        tx.order.count({ where: { customerId: id } }),
        tx.quotation.count({ where: { customerId: id } }),
      ]);
      if (invoiceCount > 0 || orderCount > 0 || quotationCount > 0) {
        throw {
          status: 400,
          message: 'Cannot delete customer with existing invoices, sales orders, or quotations.'
        };
      }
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
