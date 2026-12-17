import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { startOfMonth, endOfMonth, startOfYear, endOfYear, subMonths } from 'date-fns';
import { decimalToNumber, toDecimal } from '../../utils/calculations.js';

export class FinanceDashboardController extends BaseController {
  getStats = this.handleRequest(async () => {
    const now = new Date();
    const mtdStart = startOfMonth(now);
    const mtdEnd = endOfMonth(now);
    const ytdStart = startOfYear(now);
    const ytdEnd = endOfYear(now);

    // MTD Expenses
    const mtdExpensesAgg = await prisma.expense.aggregate({
      where: {
        status: 'approved',
        date: { gte: mtdStart, lte: mtdEnd }
      },
      _sum: { amount: true }
    });

    // YTD Expenses
    const ytdExpensesAgg = await prisma.expense.aggregate({
      where: {
        status: 'approved',
        date: { gte: ytdStart, lte: ytdEnd }
      },
      _sum: { amount: true }
    });

    // Pending Approvals
    const pendingApprovalsCount = await prisma.expense.count({
      where: { status: 'pending' }
    });

    // Recent Expenses
    const recentExpenses = await prisma.expense.findMany({
      take: 5,
      include: { category: true },
      orderBy: { createdAt: 'desc' }
    });

    // Monthly Expense Trend (Last 6 months)
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(now, i);
      const start = startOfMonth(d);
      const end = endOfMonth(d);
      const agg = await prisma.expense.aggregate({
        where: {
          status: 'approved',
          date: { gte: start, lte: end }
        },
        _sum: { amount: true }
      });
      monthlyTrend.push({
        month: d.toLocaleString('default', { month: 'short' }),
        amount: decimalToNumber(agg._sum.amount)
      });
    }

    // Category Distribution
    const categories = await prisma.category.findMany({
      where: { type: 'expense' },
      include: {
        _count: {
          select: { expenses: { where: { status: 'approved' } } }
        },
        expenses: {
          where: { status: 'approved' },
          select: { amount: true }
        }
      }
    });

    const categoryStats = categories.map(c => {
      const sum = c.expenses.reduce((acc, e) => acc.plus(toDecimal(e.amount, 0)), toDecimal(0));
      return {
        name: c.name,
        amount: decimalToNumber(sum),
        count: c._count.expenses
      };
    }).filter(c => c.amount > 0);

    return {
      mtdExpenses: decimalToNumber(mtdExpensesAgg._sum.amount),
      ytdExpenses: decimalToNumber(ytdExpensesAgg._sum.amount),
      pendingApprovals: pendingApprovalsCount,
      recentExpenses,
      monthlyTrend,
      categoryStats
    };
  });
}
