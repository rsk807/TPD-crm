import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getOwnershipFilter, findScopedOrThrow, isUnrestrictedScope, SAFE_USER_SELECT } from '../../utils/auth-helper.js';
import { isSuperRole } from '../../permissions/index.js';

const pickContactFields = (body: Record<string, any>) => {
  const out: Record<string, any> = {};
  const strFields = ['firstName', 'lastName', 'email', 'phone', 'altPhone', 'jobTitle', 'department', 'status', 'type', 'preferredCommunication', 'address', 'notes'];
  for (const f of strFields) {
    if (body[f] !== undefined) out[f] = typeof body[f] === 'string' ? body[f].trim() : body[f];
  }
  if (typeof body.isPrimary === 'boolean') out.isPrimary = body.isPrimary;
  if (Array.isArray(body.tags)) out.tags = body.tags.filter((t): t is string => typeof t === 'string');
  if (body.followUpDate !== undefined) {
    if (!body.followUpDate) out.followUpDate = null;
    else {
      const d = new Date(body.followUpDate);
      if (Number.isNaN(d.getTime())) throw { status: 400, message: 'Invalid followUpDate' };
      out.followUpDate = d;
    }
  }
  if (body.assignedUserId !== undefined) {
    out.assignedUserId = (body.assignedUserId === 'none' || body.assignedUserId === '') ? null : body.assignedUserId;
  }
  if (body.customerId !== undefined) {
    out.customerId = (body.customerId === 'none' || body.customerId === '') ? null : body.customerId;
  }
  return out;
};

export class ContactsController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { search, status, type, assignedUserId, customerId } = req.query as any;

    const ownershipFilter = await getOwnershipFilter(req, 'contacts');
    const andClauses: any[] = [];

    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      andClauses.push(ownershipFilter);
    }
    if (search) {
      andClauses.push({
        OR: [
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
          { jobTitle: { contains: search, mode: 'insensitive' } },
        ]
      });
    }
    if (status && status !== 'all') {
      andClauses.push({ status });
    }
    if (type && type !== 'all') {
      andClauses.push({ type });
    }
    if (isUnrestrictedScope(ownershipFilter) && assignedUserId && assignedUserId !== 'all') {
      andClauses.push({ assignedUserId });
    }
    if (customerId && customerId !== 'all' && customerId !== 'none') {
      andClauses.push({ customerId });
    }

    const where: any = andClauses.length > 0 ? { AND: andClauses } : {};

    return await prisma.contact.findMany({
      where,
      include: {
        customer: {
          select: { id: true, name: true, companyName: true }
        },
        assignedUser: {
          select: SAFE_USER_SELECT
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  getById = this.handleRequest(async (req: Request) => {
    const ownershipFilter = await getOwnershipFilter(req, 'contacts');
    return await findScopedOrThrow(
      prisma.contact,
      this.getParam(req, 'id'),
      ownershipFilter,
      'Contact',
      {
        include: {
          customer: {
            select: { id: true, name: true, companyName: true }
          },
          assignedUser: {
            select: SAFE_USER_SELECT
          }
        }
      }
    );
  });

  create = this.handleRequest(async (req: Request) => {
    const cleanedData = pickContactFields(req.body || {});
    if (!cleanedData.firstName || !cleanedData.lastName) {
      throw { status: 400, message: 'First name and last name are required' };
    }

    // Duplicate check
    if (cleanedData.email && typeof cleanedData.email === 'string' && cleanedData.email.trim()) {
      const existing = await prisma.contact.findFirst({
        where: { email: { equals: cleanedData.email.trim(), mode: 'insensitive' } }
      });
      if (existing) {
        throw { status: 400, message: `A contact with this email already exists (Contact ID: ${existing.id})` };
      }
    }

    const activeUser = (req as any).user;
    if (!cleanedData.assignedUserId && activeUser && !isSuperRole(activeUser.roles || [])) {
      cleanedData.assignedUserId = activeUser.id;
    }

    return await prisma.contact.create({
      data: cleanedData as any,
      include: {
        customer: {
          select: { id: true, name: true, companyName: true }
        },
        assignedUser: {
          select: SAFE_USER_SELECT
        }
      }
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'contacts');
    const existing = await findScopedOrThrow<any>(prisma.contact, id, ownershipFilter, 'Contact');
    const updateData = pickContactFields(req.body || {});

    const activeUser = (req as any).user;
    if (
      updateData.assignedUserId !== undefined &&
      updateData.assignedUserId !== existing.assignedUserId &&
      !isSuperRole(activeUser?.roles || []) &&
      !(activeUser?.permissions || []).includes('contact.manage')
    ) {
      throw { status: 403, message: 'You do not have permission to reassign contacts' };
    }

    return await prisma.contact.update({
      where: { id },
      data: updateData,
      include: {
        customer: {
          select: { id: true, name: true, companyName: true }
        },
        assignedUser: {
          select: SAFE_USER_SELECT
        }
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'contacts');
    await findScopedOrThrow(prisma.contact, id, ownershipFilter, 'Contact');

    return await prisma.contact.delete({
      where: { id }
    });
  });
}
