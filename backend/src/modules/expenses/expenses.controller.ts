import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';

export class ExpenseController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { status, categoryId, startDate, endDate, page = 1, limit = 10 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where: any = {};
    if (status) where.status = status;
    if (categoryId) where.categoryId = categoryId;
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate as string);
      if (endDate) where.date.lte = new Date(endDate as string);
    }

    const [items, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        include: { category: true },
        orderBy: { date: 'desc' },
        skip,
        take: Number(limit)
      }),
      prisma.expense.count({ where })
    ]);

    return {
      items,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit))
      }
    };
  });

  getById = this.handleRequest(async (req: Request) => {
    return await prisma.expense.findUnique({
      where: { id: req.params.id },
      include: { category: true }
    });
  });

  create = this.handleRequest(async (req: Request) => {
    const { amount, date, description, categoryId, status, paymentMethod, merchant, reference, receiptUrl } = req.body;
    if (!categoryId || typeof categoryId !== 'string') {
      throw { status: 400, message: 'Expense category is required' };
    }
    const validAmount = Number(amount);
    if (!Number.isFinite(validAmount) || validAmount <= 0) {
      throw { status: 400, message: 'Expense amount must be greater than zero' };
    }
    // Never allow self-approval via create; only 'draft' or 'pending' permitted
    const requestedStatus = typeof status === 'string' ? status.toLowerCase().trim() : 'draft';
    if (!['draft', 'pending'].includes(requestedStatus)) {
      throw { status: 403, message: 'Expenses can only be created with draft or pending status' };
    }

    return await prisma.expense.create({
      data: {
        amount: validAmount.toFixed(2),
        date: (date && date !== "") ? new Date(date) : new Date(),
        description,
        categoryId,
        status: requestedStatus,
        paymentMethod,
        merchant,
        reference,
        receiptUrl
      }
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const existing = await prisma.expense.findUnique({ where: { id: req.params.id } });
    if (!existing) throw { status: 404, message: 'Expense not found' };
    if (existing.status === 'approved') {
      throw { status: 400, message: 'Approved expenses cannot be edited' };
    }

    const { amount, date, description, categoryId, status, paymentMethod, merchant, reference, receiptUrl } = req.body;
    if (amount !== undefined) {
      const parsedAmount = Number(amount);
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        throw { status: 400, message: 'Expense amount must be greater than zero' };
      }
    }
    let nextStatus: string | undefined;
    if (status !== undefined) {
      const s = String(status).toLowerCase().trim();
      if (!['draft', 'pending'].includes(s)) {
        throw { status: 403, message: 'Use approve/reject workflow endpoints to approve or reject expenses' };
      }
      nextStatus = s;
    }

    return await prisma.expense.update({
      where: { id: req.params.id },
      data: {
        amount: amount !== undefined ? Number(amount).toFixed(2) : undefined,
        date: (date && date !== "") ? new Date(date) : undefined,
        description,
        categoryId,
        status: nextStatus,
        paymentMethod,
        merchant,
        reference,
        receiptUrl
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    const existing = await prisma.expense.findUnique({ where: { id: req.params.id } });
    if (!existing) throw { status: 404, message: 'Expense not found' };
    if (existing.status === 'approved') {
      throw { status: 400, message: 'Approved expenses posted to the ledger cannot be deleted' };
    }
    return await prisma.expense.delete({
      where: { id: req.params.id }
    });
  });

  approve = this.handleRequest(async (req: any) => {
    const { Prisma } = await import('@prisma/client');
    const { recordLedgerEntryTx } = await import('../../utils/ledger.js');
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.expense.findUnique({ where: { id: req.params.id } });
      if (!existing) throw { status: 404, message: 'Expense not found' };
      if (existing.status === 'approved') return existing;

      const updated = await tx.expense.updateMany({
        where: { id: req.params.id, status: { not: 'approved' } },
        data: {
          status: 'approved',
          approvedBy: req.user?.id || null,
          approvalDate: new Date()
        }
      });
      if (updated.count === 0) {
        return await tx.expense.findUnique({ where: { id: req.params.id } });
      }

      const expense = await tx.expense.findUnique({ where: { id: req.params.id } });
      if (!expense) throw { status: 404, message: 'Expense not found' };

      await recordLedgerEntryTx(tx, {
        date: expense.date,
        description: `Expense approved: ${expense.description || expense.merchant || 'No description'}`,
        type: 'expense',
        amount: expense.amount,
        reference: expense.id,
      });

      return expense;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  reject = this.handleRequest(async (req: any) => {
    const { reason } = req.body;
    return await prisma.expense.update({
      where: { id: req.params.id },
      data: {
        status: 'rejected',
        rejectionReason: reason,
        approvedBy: req.user.id,
        approvalDate: new Date()
      }
    });
  });
}
