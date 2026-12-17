import { Request } from 'express';
import { Invoice, Order, Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { getOwnershipFilter, composeScopedWhere, findScopedOrThrow } from '../../utils/auth-helper.js';
import {
  assertPositiveDecimal,
  decimalToNumber,
  roundMoney,
  toDecimal,
} from '../../utils/calculations.js';
import {
  assertScopedCustomerAccess,
  parseSalesDate,
  resolveSalesCreateTotals,
  resolveSalesUpdateTotals,
} from '../../utils/sales-helpers.js';

export class InvoicesController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { status, search, page = 1, limit = 10, customerId } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const conditions: Prisma.InvoiceWhereInput[] = [];
    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      conditions.push(ownershipFilter as Prisma.InvoiceWhereInput);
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

    const agingDec = {
      current: toDecimal(0),
      oneToThirty: toDecimal(0),
      thirtyToSixty: toDecimal(0),
      sixtyPlus: toDecimal(0),
      totalOverdue: toDecimal(0),
    };

    allUnpaid.forEach(inv => {
      const dueDate = new Date(inv.dueDate);
      const diffDays = Math.ceil((today.getTime() - dueDate.getTime()) / (1000 * 3600 * 24));
      const bal = toDecimal(inv.balance, 0);

      if (diffDays <= 0) {
        agingDec.current = agingDec.current.plus(bal);
      } else {
        agingDec.totalOverdue = agingDec.totalOverdue.plus(bal);
        if (diffDays <= 30) agingDec.oneToThirty = agingDec.oneToThirty.plus(bal);
        else if (diffDays <= 60) agingDec.thirtyToSixty = agingDec.thirtyToSixty.plus(bal);
        else agingDec.sixtyPlus = agingDec.sixtyPlus.plus(bal);
      }
    });

    const agingSummary = {
      current: decimalToNumber(roundMoney(agingDec.current)),
      oneToThirty: decimalToNumber(roundMoney(agingDec.oneToThirty)),
      thirtyToSixty: decimalToNumber(roundMoney(agingDec.thirtyToSixty)),
      sixtyPlus: decimalToNumber(roundMoney(agingDec.sixtyPlus)),
      totalOverdue: decimalToNumber(roundMoney(agingDec.totalOverdue)),
    };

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
    assertScopedCustomerAccess(
      ownershipFilter,
      customerId,
      'You do not have access to create invoices for this customer'
    );

    const parsedIssueDate = parseSalesDate(issueDate, 'issue date') || new Date();
    const parsedDueDate = parseSalesDate(dueDate, 'due date') || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const totals = resolveSalesCreateTotals({
      items,
      discountType,
      discountValue,
      subtotal: amount,
      discount,
      taxAmount,
      totalAmount,
    });

    return await prisma.$transaction(async (tx) => {
      const docNumber = (number && String(number).trim() !== '')
        ? String(number).trim()
        : await getAndIncrementNextNumber('invoice', tx);

      return await tx.invoice.create({
        data: {
          number: docNumber,
          customerId,
          customerName,
          issueDate: parsedIssueDate,
          dueDate: parsedDueDate,
          amount: totals.subtotal,
          discount: totals.discount,
          discountType: totals.discountType,
          discountValue: totals.discountValue,
          taxAmount: totals.taxAmount,
          totalAmount: totals.totalAmount,
          balance: totals.totalAmount,
          status: status || 'draft',
          items: (items || []) as Prisma.InputJsonValue,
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
    const existingInvoice = await findScopedOrThrow<Invoice>(
      prisma.invoice,
      id,
      ownershipFilter,
      'Invoice'
    );
    if (existingInvoice.status === 'void') {
      throw { status: 400, message: 'Voided invoices cannot be modified' };
    }

    const {
      number, customerId, customerName, issueDate, dueDate,
      amount, discount, discountType, discountValue, taxAmount, totalAmount, status, items, notes, terms, orderId
    } = req.body || {};

    if (customerId !== undefined && customerId !== existingInvoice.customerId) {
      if (typeof customerId !== 'string' || !customerId.trim()) {
        throw { status: 400, message: 'Invalid customer ID' };
      }
      assertScopedCustomerAccess(
        ownershipFilter,
        customerId,
        'You do not have access to reassign invoices to this customer'
      );
    }

    const parsedIssueDate = parseSalesDate(issueDate, 'issue date');
    const parsedDueDate = parseSalesDate(dueDate, 'due date');

    const resolvedTotals = resolveSalesUpdateTotals({
      body: {
        items,
        discountType,
        discountValue,
        subtotal: amount,
        discount,
        taxAmount,
        totalAmount,
      },
      existing: {
        items: existingInvoice.items,
        discountType: existingInvoice.discountType,
        discountValue: existingInvoice.discountValue,
        subtotal: existingInvoice.amount,
        discount: existingInvoice.discount,
        taxAmount: existingInvoice.taxAmount,
        totalAmount: existingInvoice.totalAmount,
      },
    });

    return await prisma.$transaction(async (tx) => {
      const fresh = await tx.invoice.findUnique({ where: { id }, include: { payments: true } });
      if (!fresh) throw { status: 404, message: 'Invoice not found' };
      if (fresh.status === 'void') throw { status: 400, message: 'Voided invoices cannot be modified' };

      const totalPaid = (fresh.payments || [])
        .filter((p) => p.status === 'Success')
        .reduce((acc: Prisma.Decimal, p) => acc.plus(toDecimal(p.amount, 0)), toDecimal(0));

      const newTotalAmount = resolvedTotals.totalAmount !== undefined
        ? resolvedTotals.totalAmount
        : toDecimal(fresh.totalAmount, 0);

      if (newTotalAmount.lt(totalPaid)) {
        throw { status: 400, message: `Total amount (${newTotalAmount.toString()}) cannot be less than paid amount (${totalPaid.toString()})` };
      }

      const newBalance = roundMoney(newTotalAmount.minus(totalPaid));
      let nextStatus = status;
      if (nextStatus === undefined && fresh.status === 'paid' && newBalance.gt(0) && totalPaid.gt(0)) {
        nextStatus = 'partial';
      }

      return await tx.invoice.update({
        where: { id },
        data: {
          number,
          customerId,
          customerName,
          issueDate: parsedIssueDate,
          dueDate: parsedDueDate,
          amount: resolvedTotals.subtotal,
          discount: resolvedTotals.discount,
          discountType: resolvedTotals.discountType,
          discountValue: resolvedTotals.discountValue,
          taxAmount: resolvedTotals.taxAmount,
          totalAmount: newTotalAmount,
          balance: newBalance,
          status: nextStatus,
          items: items as Prisma.InputJsonValue | undefined,
          notes,
          terms,
          orderId: orderId !== undefined ? (orderId || null) : undefined
        }
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow<Invoice>(
      prisma.invoice,
      id,
      ownershipFilter,
      'Invoice'
    );
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findUnique({ where: { id }, include: { payments: true } });
      if (!existing) throw { status: 404, message: 'Invoice not found' };
      if ((existing.payments || []).length > 0) {
        throw { status: 400, message: 'Cannot delete an invoice with recorded payments. Void it instead.' };
      }
      return await tx.invoice.delete({ where: { id } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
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
    await findScopedOrThrow<Invoice>(prisma.invoice, id, ownershipFilter, 'Invoice');

    return await prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findUnique({
        where: { id },
        include: { payments: true }
      });
      if (!existing) throw { status: 404, message: 'Invoice not found' };
      if (existing.status === 'void') throw { status: 400, message: 'Invoice is already voided' };
      if ((existing.payments || []).some((p) => p.status === 'Success')) {
        throw { status: 400, message: 'Cannot void an invoice that has active payments. Refund payments first.' };
      }
      return await tx.invoice.update({
        where: { id },
        data: { status: 'void', balance: new Prisma.Decimal(0) }
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  duplicate = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const original = await findScopedOrThrow<Invoice>(prisma.invoice, id, ownershipFilter, 'Invoice');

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
          items: (original.items as Prisma.InputJsonValue | undefined) ?? [],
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
    const order = await findScopedOrThrow<Order>(prisma.order, id, ownershipFilter, 'Order');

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
          items: (order.items as Prisma.InputJsonValue | undefined) ?? [],
          notes: order.notes,
          terms: order.terms,
          orderId: order.id
        }
      });
    });
  });
}
