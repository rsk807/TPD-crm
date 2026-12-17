import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { assertPositiveDecimal, toDecimal, decimalToNumber } from '../../utils/calculations.js';
import { recordLedgerEntryTx } from '../../utils/ledger.js';
import { parseSalesDate } from '../../utils/sales-helpers.js';

export class LedgerController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { type, startDate, endDate, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const where: Prisma.LedgerEntryWhereInput = {};
    if (type !== undefined && type !== '' && type !== 'all') {
      const normalizedType = String(type);
      if (normalizedType !== 'income' && normalizedType !== 'expense') {
        throw { status: 400, message: 'Ledger type filter must be "income" or "expense"' };
      }
      where.type = normalizedType;
    }

    const parsedStart = parseSalesDate(startDate, 'startDate');
    const parsedEnd = parseSalesDate(endDate, 'endDate');
    if (parsedStart || parsedEnd) {
      where.date = {
        ...(parsedStart ? { gte: parsedStart } : {}),
        ...(parsedEnd ? { lte: parsedEnd } : {}),
      };
    }

    const [items, total, aggregate] = await Promise.all([
      prisma.ledgerEntry.findMany({
        where,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limitNum
      }),
      prisma.ledgerEntry.count({ where }),
      prisma.ledgerEntry.aggregate({
        where,
        _sum: {
          credit: true,
          debit: true
        }
      })
    ]);

    const creditDec = toDecimal(aggregate._sum.credit ?? 0, 0);
    const debitDec = toDecimal(aggregate._sum.debit ?? 0, 0);

    return {
      items,
      summary: {
        totalCredit: decimalToNumber(creditDec),
        totalDebit: decimalToNumber(debitDec),
        netCashFlow: decimalToNumber(creditDec.minus(debitDec))
      },
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum)
      }
    };
  });

  createEntry = this.handleRequest(async (req: Request) => {
    const { date, description, type, amount, reference } = req.body;
    if (!description || typeof description !== 'string' || !description.trim()) {
      throw { status: 400, message: 'Ledger entry description is required' };
    }
    if (type !== 'income' && type !== 'expense') {
      throw { status: 400, message: 'Ledger type must be "income" or "expense"' };
    }

    const validAmount = assertPositiveDecimal(amount, 'Ledger amount');
    const entryDate = (date && date !== '') ? new Date(date) : new Date();
    if (Number.isNaN(entryDate.getTime())) {
      throw { status: 400, message: 'Invalid ledger entry date' };
    }

    return await prisma.$transaction(
      async (tx) => recordLedgerEntryTx(tx, {
        date: entryDate,
        description: description.trim(),
        type,
        amount: validAmount,
        reference: reference ? String(reference).trim() : null,
      }),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  });
}
