import { Request } from 'express';
import { Prisma, Quotation } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { getOwnershipFilter, findScopedOrThrow } from '../../utils/auth-helper.js';
import {
  assertScopedCustomerAccess,
  parseSalesDate,
  resolveSalesCreateTotals,
  resolveSalesUpdateTotals,
} from '../../utils/sales-helpers.js';

export class QuotationsController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { status, search, page = 1, limit = 10, customerId } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const andClauses: Prisma.QuotationWhereInput[] = [];
    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      andClauses.push(ownershipFilter as Prisma.QuotationWhereInput);
    }
    if (status && status !== 'all') andClauses.push({ status: String(status) });
    if (customerId) andClauses.push({ customerId: String(customerId) });
    if (search) {
      andClauses.push({
        OR: [
          { number: { contains: search as string, mode: 'insensitive' } },
          { customerName: { contains: search as string, mode: 'insensitive' } },
          { title: { contains: search as string, mode: 'insensitive' } }
        ]
      });
    }
    const where = andClauses.length > 0 ? { AND: andClauses } : {};

    const [items, total] = await Promise.all([
      prisma.quotation.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.quotation.count({ where })
    ]);

    return {
      items,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum)
      }
    };
  });

  getById = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    return await findScopedOrThrow(prisma.quotation, id, ownershipFilter, 'Quotation');
  });

  create = this.handleRequest(async (req: Request) => {
    const {
      number, customerId, customerName, title, issueDate, validUntil,
      subtotal, discount, discountType, discountValue, taxAmount, totalAmount, status, items, notes, terms
    } = req.body || {};

    if (!customerId || typeof customerId !== 'string') {
      throw { status: 400, message: 'Customer ID is required' };
    }
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    assertScopedCustomerAccess(
      ownershipFilter,
      customerId,
      'You do not have access to create quotations for this customer'
    );

    const parsedIssueDate = parseSalesDate(issueDate, 'issue date') || new Date();
    const parsedValidUntil = parseSalesDate(validUntil, 'validUntil date') || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const totals = resolveSalesCreateTotals({
      items,
      discountType,
      discountValue,
      subtotal,
      discount,
      taxAmount,
      totalAmount,
    });

    return await prisma.$transaction(async (tx) => {
      const docNumber = (number && String(number).trim() !== '')
        ? String(number).trim()
        : await getAndIncrementNextNumber('quotation', tx);

      return await tx.quotation.create({
        data: {
          number: docNumber,
          customerId,
          customerName,
          title,
          issueDate: parsedIssueDate,
          validUntil: parsedValidUntil,
          subtotal: totals.subtotal,
          discount: totals.discount,
          discountType: totals.discountType,
          discountValue: totals.discountValue,
          taxAmount: totals.taxAmount,
          totalAmount: totals.totalAmount,
          status: status || 'Draft',
          items: (items || []) as Prisma.InputJsonValue,
          notes,
          terms
        }
      });
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const existing = await findScopedOrThrow<Quotation>(prisma.quotation, id, ownershipFilter, 'Quotation');

    const {
      number, customerId, customerName, title, issueDate, validUntil,
      subtotal, discount, discountType, discountValue, taxAmount, totalAmount, status, items, notes, terms
    } = req.body || {};

    if (customerId !== undefined && customerId !== existing.customerId) {
      if (typeof customerId !== 'string' || !customerId.trim()) {
        throw { status: 400, message: 'Invalid customer ID' };
      }
      assertScopedCustomerAccess(
        ownershipFilter,
        customerId,
        'You do not have access to reassign quotations to this customer'
      );
    }

    const parsedIssueDate = parseSalesDate(issueDate, 'issue date');
    const parsedValidUntil = parseSalesDate(validUntil, 'validUntil date');
    const resolvedTotals = resolveSalesUpdateTotals({
      body: { items, discountType, discountValue, subtotal, discount, taxAmount, totalAmount },
      existing,
    });

    return await prisma.quotation.update({
      where: { id },
      data: {
        number,
        customerId,
        customerName,
        title,
        issueDate: parsedIssueDate,
        validUntil: parsedValidUntil,
        subtotal: resolvedTotals.subtotal,
        discount: resolvedTotals.discount,
        discountType: resolvedTotals.discountType,
        discountValue: resolvedTotals.discountValue,
        taxAmount: resolvedTotals.taxAmount,
        totalAmount: resolvedTotals.totalAmount,
        status,
        items: items as Prisma.InputJsonValue | undefined,
        notes,
        terms
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow<Quotation>(prisma.quotation, id, ownershipFilter, 'Quotation');
    return await prisma.quotation.delete({
      where: { id }
    });
  });

  duplicate = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const quotation = await findScopedOrThrow<Quotation>(prisma.quotation, id, ownershipFilter, 'Quotation');

    return await prisma.$transaction(async (tx) => {
      const newNumber = await getAndIncrementNextNumber('quotation', tx);

      return await tx.quotation.create({
        data: {
          number: newNumber,
          customerId: quotation.customerId,
          customerName: quotation.customerName,
          title: quotation.title,
          subtotal: quotation.subtotal,
          discount: quotation.discount,
          discountType: quotation.discountType,
          discountValue: quotation.discountValue,
          taxAmount: quotation.taxAmount,
          totalAmount: quotation.totalAmount,
          items: (quotation.items as Prisma.InputJsonValue | undefined) ?? [],
          notes: quotation.notes,
          terms: quotation.terms,
          status: 'Draft',
          issueDate: new Date(),
          validUntil: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
        }
      });
    });
  });

  convertToOrder = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow(prisma.quotation, id, ownershipFilter, 'Quotation');

    return await prisma.$transaction(async (tx) => {
      const quotation = await tx.quotation.findUnique({ where: { id } });
      if (!quotation) throw { status: 404, message: 'Quotation not found' };

      const existingOrder = await tx.order.findUnique({ where: { quotationId: quotation.id } });
      if (existingOrder) return existingOrder;

      const orderNumber = await getAndIncrementNextNumber('order', tx);

      const order = await tx.order.create({
        data: {
          number: orderNumber,
          customerId: quotation.customerId,
          customerName: quotation.customerName,
          title: quotation.title,
          issueDate: new Date(),
          subtotal: quotation.subtotal,
          discount: quotation.discount,
          discountType: quotation.discountType || 'Fixed',
          discountValue: quotation.discountValue || new Prisma.Decimal(0),
          taxAmount: quotation.taxAmount,
          totalAmount: quotation.totalAmount,
          status: 'Draft',
          items: quotation.items || [],
          notes: quotation.notes,
          terms: quotation.terms,
          quotationId: quotation.id
        }
      });

      await tx.quotation.update({
        where: { id: quotation.id },
        data: { status: 'Accepted' }
      });

      return order;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });
}
