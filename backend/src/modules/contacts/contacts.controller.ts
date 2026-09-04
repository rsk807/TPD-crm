import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getOwnershipFilter } from '../../utils/auth-helper.js';
import { isSuperRole } from '../../permissions/index.js';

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
    if (!ownershipFilter.assignedUserId && assignedUserId && assignedUserId !== 'all') {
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
          select: { id: true, name: true }
        },
        assignedUser: {
          select: { id: true, firstName: true, lastName: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  getById = this.handleRequest(async (req: Request) => {
    const ownershipFilter = await getOwnershipFilter(req, 'contacts');
    const item = await prisma.contact.findUnique({
      where: { id: req.params.id },
      include: {
        customer: {
          select: { id: true, name: true }
        },
        assignedUser: {
          select: { id: true, firstName: true, lastName: true }
        }
      }
    });
    if (!item) return null;
    if (ownershipFilter.assignedUserId && item.assignedUserId !== ownershipFilter.assignedUserId) {
      throw { status: 403, message: 'You do not have access to this contact' };
    }
    return item;
  });

  create = this.handleRequest(async (req: Request) => {
    const { id, ...data } = req.body;
    
    const cleanedData: any = { ...data };
    if (cleanedData.assignedUserId === 'none' || cleanedData.assignedUserId === '') {
      cleanedData.assignedUserId = null;
    }
    if (cleanedData.customerId === 'none' || cleanedData.customerId === '') {
      cleanedData.customerId = null;
    }

    // Duplicate check
    if (cleanedData.email && cleanedData.email.trim()) {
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
      data: cleanedData,
      include: {
        customer: {
          select: { id: true, name: true }
        },
        assignedUser: {
          select: { id: true, firstName: true, lastName: true }
        }
      }
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const ownershipFilter = await getOwnershipFilter(req, 'contacts');
    const existing = await prisma.contact.findUnique({ where: { id: req.params.id } });
    if (!existing) throw { status: 404, message: 'Contact not found' };
    if (ownershipFilter.assignedUserId && existing.assignedUserId !== ownershipFilter.assignedUserId) {
      throw { status: 403, message: 'You do not have access to this contact' };
    }

    const { id, ...data } = req.body;
    const updateData: any = { ...data };
    
    if (updateData.assignedUserId === 'none' || updateData.assignedUserId === '') {
      updateData.assignedUserId = null;
    }
    if (updateData.customerId === 'none' || updateData.customerId === '') {
        updateData.customerId = null;
    }

    return await prisma.contact.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        customer: {
          select: { id: true, name: true }
        },
        assignedUser: {
          select: { id: true, firstName: true, lastName: true }
        }
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    const ownershipFilter = await getOwnershipFilter(req, 'contacts');
    const existing = await prisma.contact.findUnique({ where: { id: req.params.id } });
    if (!existing) throw { status: 404, message: 'Contact not found' };
    if (ownershipFilter.assignedUserId && existing.assignedUserId !== ownershipFilter.assignedUserId) {
      throw { status: 403, message: 'You do not have access to this contact' };
    }

    return await prisma.contact.delete({
      where: { id: req.params.id }
    });
  });
}
