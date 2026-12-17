import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { calculateLineTotal, calculateTotals, toDecimal, roundMoney, assertPositiveDecimal, assertNonNegativeDecimal } from '../../utils/calculations.js';
import { recordLedgerEntryTx } from '../../utils/ledger.js';

const ALLOWED_SORT_FIELDS: Record<string, string> = {
  issueDate: 'issueDate',
  dueDate: 'dueDate',
  totalAmount: 'totalAmount',
  balance: 'balance',
  number: 'number',
  status: 'status',
  createdAt: 'createdAt',
};

export class BillsController extends BaseController {
  list = this.handleRequest(async (req: Request) => {
    const { status, search, vendorId, page = 1, limit = 10, sortBy = 'issueDate', sortOrder = 'desc' } = req.query;

    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 10));
    const skip = (pageNum - 1) * limitNum;
    const safeSortBy = ALLOWED_SORT_FIELDS[String(sortBy)] || 'issueDate';
    const safeSortOrder = String(sortOrder).toLowerCase() === 'asc' ? 'asc' : 'desc';

    const where: any = {};
    if (status && status !== 'all') {
      where.status = String(status).toLowerCase();
    }
    if (vendorId) {
      where.vendorId = String(vendorId);
    }
    if (search) {
      const searchStr = String(search);
      where.OR = [
        { number: { contains: searchStr, mode: 'insensitive' } },
        { vendorName: { contains: searchStr, mode: 'insensitive' } },
        { purchaseOrder: { number: { contains: searchStr, mode: 'insensitive' } } }
      ];
    }

    const [bills, total] = await Promise.all([
      prisma.vendorBill.findMany({
        where,
        include: {
          vendor: true,
          purchaseOrder: true,
          creator: {
            select: { firstName: true, lastName: true }
          }
        },
        orderBy: { [safeSortBy]: safeSortOrder },
        skip,
        take: limitNum,
      }),
      prisma.vendorBill.count({ where })
    ]);

    return {
      items: bills,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    };
  });

  getSummary = this.handleRequest(async (_req: Request) => {
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [billStats, paidThisMonth, unpaidStats, unpaidCount, partialCount] = await Promise.all([
      prisma.vendorBill.aggregate({
        where: { status: { not: 'void' } },
        _sum: { balance: true, totalAmount: true },
        _count: { id: true }
      }),
      prisma.vendorBillPayment.aggregate({
        where: { paymentDate: { gte: firstDayOfMonth } },
        _sum: { amount: true }
      }),
      prisma.vendorBill.aggregate({
        where: { status: 'unpaid' },
        _sum: { balance: true }
      }),
      prisma.vendorBill.count({ where: { status: 'unpaid' } }),
      prisma.vendorBill.count({ where: { status: 'partial' } })
    ]);

    return {
      totalOutstanding: billStats._sum.balance || 0,
      unpaidBillsCount: unpaidCount,
      unpaidBillsTotal: unpaidStats._sum.balance || 0,
      partialPaymentsCount: partialCount,
      paidThisMonth: paidThisMonth._sum.amount || 0
    };
  });

  get = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const bill = await prisma.vendorBill.findUnique({
      where: { id },
      include: {
        vendor: true,
        purchaseOrder: { include: { items: true } },
        items: true,
        payments: {
          include: { creator: { select: { firstName: true, lastName: true } } },
          orderBy: { paymentDate: 'desc' }
        },
        creator: { select: { firstName: true, lastName: true } }
      }
    });
    if (!bill) throw { status: 404, message: 'Bill not found' };
    return bill;
  });

  create = this.handleRequest(async (req: Request) => {
    const { items, vendorId, vendorName, number, issueDate, dueDate, purchaseOrderId, currency, notes, terms } = req.body || {};
    const userId = (req as any).user?.id || null;

    if (!vendorId || typeof vendorId !== 'string') {
      throw { status: 400, message: 'Vendor ID is required' };
    }
    if (!Array.isArray(items) || items.length === 0) {
      throw { status: 400, message: 'Vendor bill must include at least one line item' };
    }

    const parsedIssueDate = (issueDate && issueDate !== '') ? new Date(issueDate) : new Date();
    const parsedDueDate = (dueDate && dueDate !== '') ? new Date(dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(parsedIssueDate.getTime()) || Number.isNaN(parsedDueDate.getTime())) {
      throw { status: 400, message: 'Invalid bill date' };
    }
    const cleanPoId = (!purchaseOrderId || purchaseOrderId === 'none') ? null : String(purchaseOrderId);

    // Server-side Decimal calculation
    const normalizedItems = items.map((item: any) => {
      const qty = assertPositiveDecimal(item.quantity ?? 1, 'Item quantity');
      const unitPrice = assertNonNegativeDecimal(item.unitPrice ?? 0, 'Item unit price');
      const taxPercent = assertNonNegativeDecimal(item.taxPercent ?? 0, 'Item tax percent');
      const discPct = assertNonNegativeDecimal(item.discountPercent ?? 0, 'Item discount percent');
      const line = calculateLineTotal({
        quantity: qty,
        unitPrice,
        taxPercent,
        discountType: discPct.gt(0) ? 'Percentage' : 'Fixed',
        discountValue: discPct.gt(0) ? discPct : assertNonNegativeDecimal(item.discountAmount ?? 0, 'Item discount'),
      });
      return {
        productId: item.productId || null,
        productName: item.productName || null,
        description: item.description || null,
        quantity: qty,
        unitPrice,
        taxPercent,
        taxAmount: line.taxAmount,
        discountPercent: discPct,
        discountAmount: line.discountAmount,
        lineTotal: line.lineTotal,
      };
    });

    const computed = calculateTotals(
      normalizedItems.map(i => ({
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        taxPercent: i.taxPercent,
        discountType: 'Fixed' as const,
        discountValue: i.discountAmount,
      }))
    );

    return await prisma.$transaction(async (tx) => {
      const billNumber = (number && String(number).trim()) ? String(number).trim() : await getAndIncrementNextNumber('bill', tx);

      const bill = await tx.vendorBill.create({
        data: {
          number: billNumber,
          vendorId,
          vendorName: typeof vendorName === 'string' ? vendorName : null,
          purchaseOrderId: cleanPoId,
          issueDate: parsedIssueDate,
          dueDate: parsedDueDate,
          currency: typeof currency === 'string' && currency.trim() ? currency.trim() : 'USD',
          subtotal: computed.subtotal,
          taxAmount: computed.taxAmount,
          discountAmount: computed.discountAmount,
          totalAmount: computed.totalAmount,
          paidAmount: new Prisma.Decimal(0),
          balance: computed.totalAmount,
          status: 'unpaid',
          notes: typeof notes === 'string' ? notes : null,
          terms: typeof terms === 'string' ? terms : null,
          createdBy: userId,
          items: { create: normalizedItems }
        },
        include: { items: true }
      });

      if (computed.totalAmount.gt(0)) {
        await recordLedgerEntryTx(tx, {
          description: `Vendor Bill Recognition: ${bill.number} - ${bill.vendorName || 'Vendor'}`,
          type: 'expense',
          amount: computed.totalAmount,
          reference: bill.number,
          date: parsedIssueDate,
        });
      }

      return bill;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  update = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const { items, vendorId, vendorName, issueDate, dueDate, purchaseOrderId, currency, notes, terms } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      throw { status: 400, message: 'Vendor bill must include at least one line item' };
    }

    const existingBill = await prisma.vendorBill.findUnique({
      where: { id },
      include: { payments: true }
    });

    if (!existingBill) throw { status: 404, message: 'Bill not found' };
    if (existingBill.status === 'void') throw { status: 400, message: 'Cannot update voided bill' };

    const cleanPoId = purchaseOrderId !== undefined
      ? ((!purchaseOrderId || purchaseOrderId === 'none') ? null : String(purchaseOrderId))
      : existingBill.purchaseOrderId;

    const normalizedItems = items.map((item: any) => {
      const qty = assertPositiveDecimal(item.quantity ?? 1, 'Item quantity');
      const unitPrice = assertNonNegativeDecimal(item.unitPrice ?? 0, 'Item unit price');
      const taxPercent = assertNonNegativeDecimal(item.taxPercent ?? 0, 'Item tax percent');
      const discPct = assertNonNegativeDecimal(item.discountPercent ?? 0, 'Item discount percent');
      const line = calculateLineTotal({
        quantity: qty,
        unitPrice,
        taxPercent,
        discountType: discPct.gt(0) ? 'Percentage' : 'Fixed',
        discountValue: discPct.gt(0) ? discPct : assertNonNegativeDecimal(item.discountAmount ?? 0, 'Item discount'),
      });
      return {
        productId: item.productId || null,
        productName: item.productName || null,
        description: item.description || null,
        quantity: qty,
        unitPrice,
        taxPercent,
        taxAmount: line.taxAmount,
        discountPercent: discPct,
        discountAmount: line.discountAmount,
        lineTotal: line.lineTotal,
      };
    });

    const computed = calculateTotals(
      normalizedItems.map(i => ({
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        taxPercent: i.taxPercent,
        discountType: 'Fixed' as const,
        discountValue: i.discountAmount,
      }))
    );

    const paidAmount = toDecimal(existingBill.paidAmount, 0);
    if (computed.totalAmount.lt(paidAmount)) {
      throw { status: 400, message: `Bill total (${computed.totalAmount.toString()}) cannot be lower than already paid amount (${paidAmount.toString()})` };
    }
    const balance = roundMoney(computed.totalAmount.minus(paidAmount));
    const status = balance.lte(0) ? 'paid' : paidAmount.gt(0) ? 'partial' : 'unpaid';

    return await prisma.$transaction(async (tx) => {
      await tx.vendorBillItem.deleteMany({ where: { billId: id } });

      return await tx.vendorBill.update({
        where: { id },
        data: {
          vendorId: vendorId ?? existingBill.vendorId,
          vendorName: vendorName !== undefined ? vendorName : existingBill.vendorName,
          purchaseOrderId: cleanPoId,
          currency: currency ?? existingBill.currency,
          notes: notes !== undefined ? notes : existingBill.notes,
          terms: terms !== undefined ? terms : existingBill.terms,
          issueDate: (issueDate && issueDate !== '') ? new Date(issueDate) : undefined,
          dueDate: (dueDate && dueDate !== '') ? new Date(dueDate) : undefined,
          subtotal: computed.subtotal,
          taxAmount: computed.taxAmount,
          discountAmount: computed.discountAmount,
          totalAmount: computed.totalAmount,
          balance,
          status,
          items: { create: normalizedItems }
        },
        include: { items: true }
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const bill = await prisma.vendorBill.findUnique({
      where: { id },
      include: { payments: true }
    });

    if (!bill) throw { status: 404, message: 'Bill not found' };
    if (bill.payments.length > 0) throw { status: 400, message: 'Cannot delete bill with payments. Void it instead.' };

    return await prisma.vendorBill.delete({ where: { id } });
  });

  recordPayment = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const { amount, paymentMethod, referenceNo, paymentDate, notes } = req.body || {};
    const userId = (req as any).user?.id || null;

    const paymentAmount = assertPositiveDecimal(amount, 'Payment amount');
    const parsedPaymentDate = (paymentDate && paymentDate !== '') ? new Date(paymentDate) : new Date();
    if (Number.isNaN(parsedPaymentDate.getTime())) {
      throw { status: 400, message: 'Invalid payment date' };
    }

    const result = await prisma.$transaction(async (tx) => {
      const bill = await tx.vendorBill.findUnique({ where: { id } });
      if (!bill) throw { status: 404, message: 'Bill not found' };
      if (bill.status === 'void') throw { status: 400, message: 'Cannot record payment for voided bill' };

      const currentBalance = toDecimal(bill.balance, 0);
      if (currentBalance.lte(0) || bill.status === 'paid') {
        throw { status: 409, message: 'Bill is already paid in full' };
      }
      if (paymentAmount.gt(currentBalance)) {
        throw { status: 400, message: `Payment amount (${paymentAmount.toString()}) exceeds remaining bill balance (${currentBalance.toString()})` };
      }

      const newPaidAmount = roundMoney(toDecimal(bill.paidAmount, 0).plus(paymentAmount));
      const newBalance = roundMoney(currentBalance.minus(paymentAmount));
      const newStatus = newBalance.lte(0) ? 'paid' : 'partial';

      await tx.vendorBillPayment.create({
        data: {
          billId: id,
          amount: paymentAmount,
          paymentMethod: paymentMethod || 'Bank Transfer',
          referenceNo: referenceNo || null,
          paymentDate: parsedPaymentDate,
          notes: notes || null,
          createdBy: userId
        }
      });

      const updatedBill = await tx.vendorBill.update({
        where: { id },
        data: {
          paidAmount: newPaidAmount,
          balance: Prisma.Decimal.max(new Prisma.Decimal(0), newBalance),
          status: newStatus
        }
      });

      await recordLedgerEntryTx(tx, {
        description: `Bill Payment: ${bill.number} (${paymentMethod || 'Bank Transfer'})`,
        type: 'expense',
        amount: paymentAmount,
        reference: referenceNo || bill.number,
        date: parsedPaymentDate,
      });

      return updatedBill;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return result;
  });

  void = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const bill = await prisma.vendorBill.findUnique({
      where: { id },
      include: { payments: true }
    });

    if (!bill) throw { status: 404, message: 'Bill not found' };
    if (bill.status === 'paid' || bill.payments.length > 0) {
      throw { status: 400, message: 'Cannot void a bill with recorded payments' };
    }

    return await prisma.vendorBill.update({
      where: { id },
      data: {
        status: 'void',
        balance: new Prisma.Decimal(0)
      }
    });
  });
}
