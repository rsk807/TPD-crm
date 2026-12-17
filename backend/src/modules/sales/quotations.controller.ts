import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { getOwnershipFilter, findScopedOrThrow } from '../../utils/auth-helper.js';
import { assertNonNegativeDecimal, calculateTotals } from '../../utils/calculations.js';

export class QuotationsController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { status, search, page = 1, limit = 10, customerId } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const andClauses: any[] = [];
    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      andClauses.push(ownershipFilter);
    }
    if (status && status !== 'all') andClauses.push({ status });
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
    if (ownershipFilter.customerId?.in && !ownershipFilter.customerId.in.includes(customerId)) {
      throw { status: 403, message: 'You do not have access to create quotations for this customer' };
    }

    const parsedDiscountType = discountType === 'Percentage' ? 'Percentage' : 'Fixed';
    let finalSubtotal = assertNonNegativeDecimal(subtotal ?? 0, 'Subtotal');
    let finalDiscount = assertNonNegativeDecimal(discount ?? 0, 'Discount');
    let finalTax = assertNonNegativeDecimal(taxAmount ?? 0, 'Tax amount');
    let finalTotal = assertNonNegativeDecimal(totalAmount ?? 0, 'Total amount');
    const finalDiscountValue = assertNonNegativeDecimal(discountValue ?? 0, 'Discount value');

    if (Array.isArray(items) && items.length > 0 && items.every((i: any) => i && i.unitPrice !== undefined)) {
      const calc = calculateTotals(items, parsedDiscountType, finalDiscountValue);
      finalSubtotal = calc.subtotal;
      finalDiscount = calc.discountAmount;
      finalTax = calc.taxAmount;
      finalTotal = calc.totalAmount;
    }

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
          issueDate: (issueDate && issueDate !== '') ? new Date(issueDate) : new Date(),
          validUntil: (validUntil && validUntil !== '') ? new Date(validUntil) : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          subtotal: finalSubtotal,
          discount: finalDiscount,
          discountType: parsedDiscountType,
          discountValue: finalDiscountValue,
          taxAmount: finalTax,
          totalAmount: finalTotal,
          status: status || 'Draft',
          items: items || [],
          notes,
          terms
        }
      });
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow(prisma.quotation, id, ownershipFilter, 'Quotation');

    const {
      number, customerId, customerName, title, issueDate, validUntil,
      subtotal, discount, discountType, discountValue, taxAmount, totalAmount, status, items, notes, terms
    } = req.body || {};

    return await prisma.quotation.update({
      where: { id },
      data: {
        number,
        customerId,
        customerName,
        title,
        issueDate: (issueDate && issueDate !== '') ? new Date(issueDate) : undefined,
        validUntil: (validUntil && validUntil !== '') ? new Date(validUntil) : undefined,
        subtotal: subtotal !== undefined ? assertNonNegativeDecimal(subtotal, 'Subtotal') : undefined,
        discount: discount !== undefined ? assertNonNegativeDecimal(discount, 'Discount') : undefined,
        discountType,
        discountValue: discountValue !== undefined ? assertNonNegativeDecimal(discountValue, 'Discount value') : undefined,
        taxAmount: taxAmount !== undefined ? assertNonNegativeDecimal(taxAmount, 'Tax amount') : undefined,
        totalAmount: totalAmount !== undefined ? assertNonNegativeDecimal(totalAmount, 'Total amount') : undefined,
        status,
        items,
        notes,
        terms
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow(prisma.quotation, id, ownershipFilter, 'Quotation');
    return await prisma.quotation.delete({
      where: { id }
    });
  });

  duplicate = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const quotation = await findScopedOrThrow<any>(prisma.quotation, id, ownershipFilter, 'Quotation');

    return await prisma.$transaction(async (tx) => {
      const newNumber = await getAndIncrementNextNumber('quotation', tx);
      const { id: _id, createdAt: _c, updatedAt: _u, ...data } = quotation;

      return await tx.quotation.create({
        data: {
          ...data,
          number: newNumber,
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
