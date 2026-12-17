import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { getOwnershipFilter, composeScopedWhere, findScopedOrThrow } from '../../utils/auth-helper.js';
import {
  assertNonNegativeDecimal,
  assertPositiveDecimal,
  calculateTotals,
  decimalToNumber,
  roundMoney,
  toDecimal,
} from '../../utils/calculations.js';

export class InvoicesController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { status, search, page = 1, limit = 10, customerId } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const conditions: any[] = [];
    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      conditions.push(ownershipFilter);
    }

    if (customerId) {
      const cId = String(customerId);
      conditions.push({
        OR: [
          { customerId: cId },
          { customerName: { contains: cId, mode: 'insensitive' } }
        ]
      });
    }

    if (status && status !== 'all') {
      const statusList =
        typeof status === 'string'
          ? status.split(',')
          : Array.isArray(status)
            ? status.map(s => String(s))
            : [String(status)];
      if (statusList.includes('sent')) statusList.push('unpaid');
      conditions.push({ status: { in: statusList } });
    }

    if (search) {
      const s = String(search);
      conditions.push({
        OR: [
          { number: { contains: s, mode: 'insensitive' } },
          { customerName: { contains: s, mode: 'insensitive' } },
        ]
      });
    }

    const where = conditions.length > 0 ? { AND: conditions } : {};

    const [items, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: { payments: true },
        orderBy: { issueDate: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.invoice.count({ where })
    ]);

    const today = new Date();
    const allUnpaid = await prisma.invoice.findMany({
      where: composeScopedWhere(ownershipFilter, {
        status: { notIn: ['paid', 'void', 'draft'] },
        balance: { gt: 0 }
      })
    });

    const agingSummary = {
      current: 0,
      oneToThirty: 0,
      thirtyToSixty: 0,
      sixtyPlus: 0,
      totalOverdue: 0
    };

    allUnpaid.forEach(inv => {
      const dueDate = new Date(inv.dueDate);
      const diffDays = Math.ceil((today.getTime() - dueDate.getTime()) / (1000 * 3600 * 24));
      const bal = decimalToNumber(inv.balance);

      if (diffDays <= 0) {
        agingSummary.current = decimalToNumber(roundMoney(agingSummary.current + bal));
      } else {
        agingSummary.totalOverdue = decimalToNumber(roundMoney(agingSummary.totalOverdue + bal));
        if (diffDays <= 30) agingSummary.oneToThirty = decimalToNumber(roundMoney(agingSummary.oneToThirty + bal));
        else if (diffDays <= 60) agingSummary.thirtyToSixty = decimalToNumber(roundMoney(agingSummary.thirtyToSixty + bal));
        else agingSummary.sixtyPlus = decimalToNumber(roundMoney(agingSummary.sixtyPlus + bal));
      }
    });

    return {
      items,
      summary: agingSummary,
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
    return await findScopedOrThrow(
      prisma.invoice,
      id,
      ownershipFilter,
      'Invoice',
      { include: { payments: { orderBy: { date: 'desc' } } } }
    );
  });

  create = this.handleRequest(async (req: Request) => {
    const {
      number, customerId, customerName, issueDate, dueDate,
      amount, discount, discountType, discountValue, taxAmount, totalAmount, status, items, notes, terms, orderId
    } = req.body || {};

    if (!customerId || typeof customerId !== 'string') {
      throw { status: 400, message: 'Customer ID is required' };
    }
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    if (ownershipFilter.customerId?.in && !ownershipFilter.customerId.in.includes(customerId)) {
      throw { status: 403, message: 'You do not have access to create invoices for this customer' };
    }

    const parsedDiscountType = discountType === 'Percentage' ? 'Percentage' : 'Fixed';
    let finalAmount = assertNonNegativeDecimal(amount ?? 0, 'Amount');
    let finalDiscount = assertNonNegativeDecimal(discount ?? 0, 'Discount');
    let finalTax = assertNonNegativeDecimal(taxAmount ?? 0, 'Tax amount');
    let finalTotal = assertNonNegativeDecimal(totalAmount ?? 0, 'Total amount');
    const finalDiscountValue = assertNonNegativeDecimal(discountValue ?? 0, 'Discount value');

    if (Array.isArray(items) && items.length > 0 && items.every((i: any) => i && i.unitPrice !== undefined)) {
      const calc = calculateTotals(items, parsedDiscountType, finalDiscountValue);
      finalAmount = calc.subtotal;
      finalDiscount = calc.discountAmount;
      finalTax = calc.taxAmount;
      finalTotal = calc.totalAmount;
    }

    return await prisma.$transaction(async (tx) => {
      const docNumber = (number && String(number).trim() !== '')
        ? String(number).trim()
        : await getAndIncrementNextNumber('invoice', tx);

      return await tx.invoice.create({
        data: {
          number: docNumber,
          customerId,
          customerName,
          issueDate: (issueDate && issueDate !== '') ? new Date(issueDate) : new Date(),
          dueDate: (dueDate && dueDate !== '') ? new Date(dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          amount: finalAmount,
          discount: finalDiscount,
          discountType: parsedDiscountType,
          discountValue: finalDiscountValue,
          taxAmount: finalTax,
          totalAmount: finalTotal,
          balance: finalTotal,
          status: status || 'draft',
          items: items || [],
          notes,
          terms,
          orderId: orderId || null
        }
      });
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const invoice = await findScopedOrThrow<any>(
      prisma.invoice,
      id,
      ownershipFilter,
      'Invoice',
      { include: { payments: true } }
    );
    if (invoice.status === 'void') {
      throw { status: 400, message: 'Voided invoices cannot be modified' };
    }

    const {
      number, customerId, customerName, issueDate, dueDate,
      amount, discount, discountType, discountValue, taxAmount, totalAmount, status, items, notes, terms, orderId
    } = req.body || {};

    const totalPaid = (invoice.payments || [])
      .filter((p: any) => p.status === 'Success')
      .reduce((acc: Prisma.Decimal, p: any) => acc.plus(toDecimal(p.amount, 0)), toDecimal(0));

    const newTotalAmount = totalAmount !== undefined
      ? assertNonNegativeDecimal(totalAmount, 'Total amount')
      : toDecimal(invoice.totalAmount, 0);

    if (newTotalAmount.lt(totalPaid)) {
      throw { status: 400, message: `Total amount (${newTotalAmount.toString()}) cannot be less than paid amount (${totalPaid.toString()})` };
    }

    const newBalance = roundMoney(newTotalAmount.minus(totalPaid));

    return await prisma.invoice.update({
      where: { id },
      data: {
        number,
        customerId,
        customerName,
        issueDate: (issueDate && issueDate !== '') ? new Date(issueDate) : undefined,
        dueDate: (dueDate && dueDate !== '') ? new Date(dueDate) : undefined,
        amount: amount !== undefined ? assertNonNegativeDecimal(amount, 'Amount') : undefined,
        discount: discount !== undefined ? assertNonNegativeDecimal(discount, 'Discount') : undefined,
        discountType,
        discountValue: discountValue !== undefined ? assertNonNegativeDecimal(discountValue, 'Discount value') : undefined,
        taxAmount: taxAmount !== undefined ? assertNonNegativeDecimal(taxAmount, 'Tax amount') : undefined,
        totalAmount: newTotalAmount,
        balance: newBalance,
        status,
        items,
        notes,
        terms,
        orderId: orderId !== undefined ? (orderId || null) : undefined
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const existing = await findScopedOrThrow<any>(
      prisma.invoice,
      id,
      ownershipFilter,
      'Invoice',
      { include: { payments: true } }
    );
    if ((existing.payments || []).length > 0) {
      throw { status: 400, message: 'Cannot delete an invoice with recorded payments. Void it instead.' };
    }
    return await prisma.invoice.delete({
      where: { id }
    });
  });

  recordPayment = this.handleRequest(async (req: Request) => {
    const { amount, date, method, note, reference } = req.body || {};
    const invoiceId = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow(prisma.invoice, invoiceId, ownershipFilter, 'Invoice');

    const paymentAmount = assertPositiveDecimal(amount, 'Payment amount');
    const parsedDate = (date && date !== '') ? new Date(date) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      throw { status: 400, message: 'Invalid payment date' };
    }

    return await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!invoice) throw { status: 404, message: 'Invoice not found' };
      if (invoice.status === 'void') throw { status: 400, message: 'Cannot record payment on a voided invoice' };

      const currentBalance = toDecimal(invoice.balance, 0);
      if (currentBalance.lte(0) || invoice.status === 'paid') {
        throw { status: 409, message: 'Invoice is already paid in full' };
      }
      if (paymentAmount.gt(currentBalance)) {
        throw { status: 400, message: `Payment amount (${paymentAmount.toString()}) exceeds invoice balance (${currentBalance.toString()})` };
      }

      const newBalance = roundMoney(currentBalance.minus(paymentAmount));
      const status = newBalance.lte(0) ? 'paid' : 'partial';

      const receiptNumber = await getAndIncrementNextNumber('RCP', tx);

      const payment = await tx.payment.create({
        data: {
          invoiceId,
          receiptNumber,
          amount: paymentAmount,
          date: parsedDate,
          method: method || 'Bank Transfer',
          note,
          reference,
          customerName: invoice.customerName,
          customerId: invoice.customerId
        }
      });

      await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          balance: Prisma.Decimal.max(new Prisma.Decimal(0), newBalance),
          status
        }
      });

      return payment;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  voidInvoice = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const existing = await findScopedOrThrow<any>(
      prisma.invoice,
      id,
      ownershipFilter,
      'Invoice',
      { include: { payments: true } }
    );
    if ((existing.payments || []).some((p: any) => p.status === 'Success')) {
      throw { status: 400, message: 'Cannot void an invoice that has active payments. Refund payments first.' };
    }
    return await prisma.invoice.update({
      where: { id },
      data: { status: 'void', balance: new Prisma.Decimal(0) }
    });
  });

  duplicate = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const original = await findScopedOrThrow<any>(prisma.invoice, id, ownershipFilter, 'Invoice');

    return await prisma.$transaction(async (tx) => {
      const number = await getAndIncrementNextNumber('invoice', tx);

      return await tx.invoice.create({
        data: {
          number,
          customerId: original.customerId,
          customerName: original.customerName,
          issueDate: new Date(),
          dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          amount: original.amount,
          discount: original.discount,
          discountType: original.discountType,
          discountValue: original.discountValue,
          taxAmount: original.taxAmount,
          totalAmount: original.totalAmount,
          balance: original.totalAmount,
          status: 'draft',
          items: original.items || [],
          notes: original.notes,
          terms: original.terms,
          orderId: original.orderId
        }
      });
    });
  });

  createFromOrder = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const order = await findScopedOrThrow<any>(prisma.order, id, ownershipFilter, 'Order');

    return await prisma.$transaction(async (tx) => {
      const number = await getAndIncrementNextNumber('invoice', tx);

      return await tx.invoice.create({
        data: {
          number,
          customerId: order.customerId,
          customerName: order.customerName,
          issueDate: new Date(),
          dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
          amount: order.subtotal,
          discount: order.discount,
          discountType: order.discountType,
          discountValue: order.discountValue,
          taxAmount: order.taxAmount,
          totalAmount: order.totalAmount,
          balance: order.totalAmount,
          status: 'sent',
          items: order.items || [],
          notes: order.notes,
          terms: order.terms,
          orderId: order.id
        }
      });
    });
  });
}
