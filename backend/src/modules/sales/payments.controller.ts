import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { startOfMonth, endOfMonth, subMonths, format } from 'date-fns';
import { getOwnershipFilter, composeScopedWhere, findScopedOrThrow } from '../../utils/auth-helper.js';
import { assertPositiveDecimal, decimalToNumber, roundMoney, toDecimal } from '../../utils/calculations.js';
import { buildCsv } from '../../utils/csv.js';
import { parseSalesDate } from '../../utils/sales-helpers.js';

const ALLOWED_PAYMENT_STATUSES = new Set(['Success', 'Pending', 'Processing', 'Failed']);

export class PaymentsController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { status, method, search, page = 1, limit = 10, startDate, endDate, minAmount, maxAmount, customerId } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const andClauses: Prisma.PaymentWhereInput[] = [];
    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      andClauses.push(ownershipFilter as Prisma.PaymentWhereInput);
    }
    if (status && status !== 'all') andClauses.push({ status: String(status) });
    if (method && method !== 'all') andClauses.push({ method: String(method) });
    if (customerId) andClauses.push({ customerId: String(customerId) });

    if (search) {
      const searchStr = String(search);
      andClauses.push({
        OR: [
          { receiptNumber: { contains: searchStr, mode: 'insensitive' } },
          { reference: { contains: searchStr, mode: 'insensitive' } },
          { customerName: { contains: searchStr, mode: 'insensitive' } },
          { invoice: { number: { contains: searchStr, mode: 'insensitive' } } }
        ]
      });
    }

    const parsedStart = parseSalesDate(startDate, 'startDate');
    const parsedEnd = parseSalesDate(endDate, 'endDate');
    if (parsedStart || parsedEnd) {
      andClauses.push({
        date: {
          ...(parsedStart ? { gte: parsedStart } : {}),
          ...(parsedEnd ? { lte: parsedEnd } : {}),
        },
      });
    }

    if (minAmount || maxAmount) {
      const amtCond: Prisma.DecimalFilter<'Payment'> = {};
      if (minAmount) {
        const parsedMin = Number(minAmount);
        if (!Number.isFinite(parsedMin)) throw { status: 400, message: 'Invalid minAmount filter' };
        amtCond.gte = parsedMin;
      }
      if (maxAmount) {
        const parsedMax = Number(maxAmount);
        if (!Number.isFinite(parsedMax)) throw { status: 400, message: 'Invalid maxAmount filter' };
        amtCond.lte = parsedMax;
      }
      andClauses.push({ amount: amtCond });
    }

    const where = andClauses.length > 0 ? { AND: andClauses } : {};

    const [items, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: { invoice: true },
        orderBy: { date: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.payment.count({ where })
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

  getStats = this.handleRequest(async (req: Request) => {
    const now = new Date();
    const mtdStart = startOfMonth(now);
    const mtdEnd = endOfMonth(now);
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const lastMonthEnd = endOfMonth(subMonths(now, 1));

    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');

    const [mtdCollections, lastMonthCollections, pendingClearances, successfulPayments] = await Promise.all([
      prisma.payment.aggregate({
        where: composeScopedWhere(ownershipFilter, { status: 'Success', date: { gte: mtdStart, lte: mtdEnd } }),
        _sum: { amount: true }
      }),
      prisma.payment.aggregate({
        where: composeScopedWhere(ownershipFilter, { status: 'Success', date: { gte: lastMonthStart, lte: lastMonthEnd } }),
        _sum: { amount: true }
      }),
      prisma.payment.aggregate({
        where: composeScopedWhere(ownershipFilter, { status: { in: ['Pending', 'Processing'] } }),
        _sum: { amount: true },
        _count: { id: true }
      }),
      prisma.payment.findMany({
        where: composeScopedWhere(ownershipFilter, { status: 'Success' }),
        include: { invoice: true },
        take: 100
      })
    ]);

    const currentMTD = decimalToNumber(mtdCollections._sum.amount);
    const prevMTD = decimalToNumber(lastMonthCollections._sum.amount);
    const growth = prevMTD > 0 ? parseFloat(((currentMTD - prevMTD) / prevMTD * 100).toFixed(1)) : 0;

    let totalDiffDays = 0;
    let count = 0;
    successfulPayments.forEach(p => {
      if (p.invoice) {
        const issue = new Date(p.invoice.issueDate).getTime();
        const pay = new Date(p.date).getTime();
        const diff = Math.ceil((pay - issue) / (1000 * 60 * 60 * 24));
        if (diff >= 0) {
          totalDiffDays += diff;
          count++;
        }
      }
    });

    const avgPaymentTime = count > 0 ? Number((totalDiffDays / count).toFixed(1)) : 0;

    return {
      totalMTD: currentMTD,
      growth,
      pendingCount: pendingClearances._count.id || 0,
      pendingAmount: decimalToNumber(pendingClearances._sum.amount),
      avgTime: avgPaymentTime
    };
  });

  export = this.handleRequest(async (req: Request) => {
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const payments = await prisma.payment.findMany({
      where: composeScopedWhere(ownershipFilter),
      include: { invoice: true },
      orderBy: { date: 'desc' }
    });

    const headers = ['Receipt #', 'Invoice', 'Customer', 'Method', 'Amount', 'Date', 'Status', 'Reference'];
    const rows = payments.map(p => [
      p.receiptNumber,
      p.invoice?.number || '',
      p.customerName || '',
      p.method,
      decimalToNumber(p.amount).toFixed(2),
      format(new Date(p.date), 'yyyy-MM-dd'),
      p.status,
      p.reference || '',
    ]);

    const csvContent = buildCsv(headers, rows);
    const base64 = Buffer.from(csvContent).toString('base64');
    return { url: `data:text/csv;base64,${base64}` };
  });

  getById = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    return await findScopedOrThrow(
      prisma.payment,
      id,
      ownershipFilter,
      'Payment',
      { include: { invoice: true } }
    );
  });

  create = this.handleRequest(async (req: Request) => {
    const { invoiceId, amount, date, method, note, reference, status } = req.body || {};
    if (!invoiceId || typeof invoiceId !== 'string') {
      throw { status: 400, message: 'Invoice ID is required' };
    }
    const paymentAmount = assertPositiveDecimal(amount, 'Payment amount');
    const parsedDate = (date && date !== '') ? new Date(date) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      throw { status: 400, message: 'Invalid payment date' };
    }

    const finalStatus = status || 'Success';
    if (!ALLOWED_PAYMENT_STATUSES.has(String(finalStatus))) {
      throw { status: 400, message: `Invalid payment status "${String(finalStatus)}"` };
    }

    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow(prisma.invoice, invoiceId, ownershipFilter, 'Invoice');

    return await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!invoice) throw { status: 404, message: 'Invoice not found' };
      if (invoice.status === 'void') throw { status: 400, message: 'Cannot record payment for a voided invoice' };

      const currentBalance = toDecimal(invoice.balance, 0);
      if (finalStatus === 'Success') {
        if (currentBalance.lte(0) || invoice.status === 'paid') {
          throw { status: 409, message: 'Invoice is already paid in full' };
        }
        if (paymentAmount.gt(currentBalance)) {
          throw { status: 400, message: `Payment amount (${paymentAmount.toString()}) exceeds invoice balance (${currentBalance.toString()})` };
        }
      }

      const receiptNumber = await getAndIncrementNextNumber('RCP', tx);

      const payment = await tx.payment.create({
        data: {
          receiptNumber,
          invoiceId,
          customerId: invoice.customerId,
          customerName: invoice.customerName,
          amount: paymentAmount,
          date: parsedDate,
          method: method || 'Bank Transfer',
          status: finalStatus,
          note,
          reference
        }
      });

      if (finalStatus === 'Success') {
        const newBalance = roundMoney(currentBalance.minus(paymentAmount));
        const invoiceStatus = newBalance.lte(0) ? 'paid' : 'partial';

        await tx.invoice.update({
          where: { id: invoiceId },
          data: {
            balance: Prisma.Decimal.max(new Prisma.Decimal(0), newBalance),
            status: invoiceStatus
          }
        });
      }

      return payment;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  refund = this.handleRequest(async (req: Request) => {
    const { amount, reason, date } = req.body || {};
    const paymentId = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow(prisma.payment, paymentId, ownershipFilter, 'Payment');

    const parsedDate = (date && date !== '') ? new Date(date) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      throw { status: 400, message: 'Invalid refund date' };
    }

    return await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        include: { invoice: true }
      });

      if (!payment) throw { status: 404, message: 'Payment not found' };
      if (payment.status === 'Refunded') throw { status: 409, message: 'Payment already refunded' };
      if (payment.status !== 'Success') throw { status: 400, message: 'Only successful payments can be refunded' };

      const paymentAmt = toDecimal(payment.amount, 0);
      const refundAmount = amount !== undefined && amount !== '' ? assertPositiveDecimal(amount, 'Refund amount') : paymentAmt;
      if (refundAmount.gt(paymentAmt)) {
        throw { status: 400, message: `Refund amount (${refundAmount.toString()}) cannot exceed original payment (${paymentAmt.toString()})` };
      }

      const updatedPayment = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: 'Refunded',
          refundAmount,
          refundDate: parsedDate,
          refundReason: reason || null
        }
      });

      if (payment.invoice) {
        const totalAmt = toDecimal(payment.invoice.totalAmount, 0);
        const restoredBalance = Prisma.Decimal.min(
          totalAmt,
          roundMoney(toDecimal(payment.invoice.balance, 0).plus(refundAmount))
        );
        const nextInvStatus = restoredBalance.gte(totalAmt) ? 'sent' : 'partial';

        await tx.invoice.update({
          where: { id: payment.invoiceId },
          data: {
            balance: restoredBalance,
            status: nextInvStatus
          }
        });
      }

      return updatedPayment;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow(prisma.payment, id, ownershipFilter, 'Payment');

    return await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id },
        include: { invoice: true }
      });

      if (!payment) throw { status: 404, message: 'Payment not found' };

      if (payment.status === 'Success' && payment.invoice) {
        const totalAmt = toDecimal(payment.invoice.totalAmount, 0);
        const restoredBalance = Prisma.Decimal.min(
          totalAmt,
          roundMoney(toDecimal(payment.invoice.balance, 0).plus(toDecimal(payment.amount, 0)))
        );
        const nextInvStatus = restoredBalance.gte(totalAmt) ? 'sent' : 'partial';
        await tx.invoice.update({
          where: { id: payment.invoiceId },
          data: {
            balance: restoredBalance,
            status: nextInvStatus
          }
        });
      }

      return await tx.payment.delete({
        where: { id }
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });
}
