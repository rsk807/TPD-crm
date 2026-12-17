import { Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import { AuthRequest } from '../../middleware/auth.middleware.js';
import prisma from '../../prisma/index.js';

const SAFE_RECEIPT_DATA_URL_RE = /^data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,/i;
const MAX_RECEIPT_LENGTH = 8 * 1024 * 1024; // ~6 MB decoded

function sanitizeReceiptUrl(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;
  if (typeof raw !== 'string') {
    throw { status: 400, message: 'Invalid receipt URL format' };
  }
  const trimmed = raw.trim();
  if (trimmed.length > MAX_RECEIPT_LENGTH) {
    throw { status: 400, message: 'Receipt payload exceeds maximum allowed size' };
  }
  if (/^https?:\/\//i.test(trimmed) || SAFE_RECEIPT_DATA_URL_RE.test(trimmed)) {
    return trimmed;
  }
  throw { status: 400, message: 'Receipt must be an HTTP(S) URL or a valid PNG, JPEG, WebP, or PDF upload' };
}

export class ExpenseController extends BaseController {
  getAll = this.handleRequest(async (req: AuthRequest) => {
    const { status, categoryId, startDate, endDate, page = 1, limit = 10 } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const where: Prisma.ExpenseWhereInput = {};
    if (status) where.status = String(status);
    if (categoryId) where.categoryId = String(categoryId);
    if (startDate || endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (startDate) dateFilter.gte = new Date(startDate as string);
      if (endDate) dateFilter.lte = new Date(endDate as string);
      where.date = dateFilter;
    }

    const [items, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        include: { category: true },
        orderBy: { date: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.expense.count({ where })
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

  getById = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    return await prisma.expense.findUnique({
      where: { id },
      include: { category: true }
    });
  });

  create = this.handleRequest(async (req: AuthRequest) => {
    const { amount, date, description, categoryId, status, paymentMethod, merchant, reference, receiptUrl } = req.body;
    if (!categoryId || typeof categoryId !== 'string') {
      throw { status: 400, message: 'Expense category is required' };
    }
    const validAmount = Number(amount);
    if (!Number.isFinite(validAmount) || validAmount <= 0) {
      throw { status: 400, message: 'Expense amount must be greater than zero' };
    }
    const safeReceiptUrl = sanitizeReceiptUrl(receiptUrl);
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
        receiptUrl: safeReceiptUrl
      }
    });
  });

  update = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    const existing = await prisma.expense.findUnique({ where: { id } });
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
    const safeReceiptUrl = sanitizeReceiptUrl(receiptUrl);
    let nextStatus: string | undefined;
    if (status !== undefined) {
      const s = String(status).toLowerCase().trim();
      if (!['draft', 'pending'].includes(s)) {
        throw { status: 403, message: 'Use approve/reject workflow endpoints to approve or reject expenses' };
      }
      nextStatus = s;
    }

    return await prisma.expense.update({
      where: { id },
      data: {
        amount: amount !== undefined ? Number(amount).toFixed(2) : undefined,
        date: (date && date !== "") ? new Date(date) : undefined,
        description,
        categoryId,
        status: nextStatus,
        paymentMethod,
        merchant,
        reference,
        receiptUrl: safeReceiptUrl
      }
    });
  });

  delete = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) throw { status: 404, message: 'Expense not found' };
    if (existing.status === 'approved') {
      throw { status: 400, message: 'Approved expenses posted to the ledger cannot be deleted' };
    }
    return await prisma.expense.delete({
      where: { id }
    });
  });

  approve = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    const { recordLedgerEntryTx } = await import('../../utils/ledger.js');
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.expense.findUnique({ where: { id } });
      if (!existing) throw { status: 404, message: 'Expense not found' };
      if (existing.status === 'approved') return existing;

      const updated = await tx.expense.updateMany({
        where: { id, status: { not: 'approved' } },
        data: {
          status: 'approved',
          approvedBy: req.user?.id || null,
          approvalDate: new Date()
        }
      });
      if (updated.count === 0) {
        return await tx.expense.findUnique({ where: { id } });
      }

      const expense = await tx.expense.findUnique({ where: { id } });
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

  reject = this.handleRequest(async (req: AuthRequest) => {
    const id = this.getParam(req, 'id');
    const { reason } = req.body;
    return await prisma.expense.update({
      where: { id },
      data: {
        status: 'rejected',
        rejectionReason: reason,
        approvedBy: req.user?.id || null,
        approvalDate: new Date()
      }
    });
  });
}
