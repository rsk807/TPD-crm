import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../../prisma/index.js';
import { sendResponse, HttpStatus, getErrorMessage } from '../../utils/response.js';
import { decimalToNumber, roundMoney, toDecimal } from '../../utils/calculations.js';
import { parseSalesDate } from '../../utils/sales-helpers.js';

function getHttpStatus(error: unknown): HttpStatus {
  if (
    error &&
    typeof error === 'object' &&
    'status' in error &&
    typeof (error as { status?: unknown }).status === 'number'
  ) {
    return (error as { status: HttpStatus }).status;
  }
  return HttpStatus.INTERNAL_SERVER_ERROR;
}

export const getSalesReport = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const where: Prisma.InvoiceWhereInput = {};
    const parsedStart = parseSalesDate(startDate, 'startDate');
    const parsedEnd = parseSalesDate(endDate, 'endDate');
    if (parsedStart && parsedEnd) {
      where.createdAt = { gte: parsedStart, lte: parsedEnd };
    }

    const invoices = await prisma.invoice.findMany({ where });

    const totalRevenueDec = roundMoney(
      invoices.reduce((sum, inv) => sum.plus(toDecimal(inv.totalAmount, 0)), toDecimal(0))
    );
    const paidRevenueDec = roundMoney(
      invoices
        .filter(inv => inv.status === 'Paid' || inv.status === 'paid')
        .reduce((sum, inv) => sum.plus(toDecimal(inv.totalAmount, 0)), toDecimal(0))
    );

    const now = new Date();
    const agingDec = {
      current: toDecimal(0),
      '30_days': toDecimal(0),
      '60_days': toDecimal(0),
      '90_plus': toDecimal(0),
    };

    const customerTotals = new Map<string, Prisma.Decimal>();
    invoices.forEach(inv => {
      const amtDec = toDecimal(inv.totalAmount, 0);
      if (inv.status !== 'Paid' && inv.status !== 'paid') {
        const dueDate = new Date(inv.dueDate);
        const diffDays = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 3600 * 24));
        if (diffDays <= 0) agingDec.current = agingDec.current.plus(amtDec);
        else if (diffDays <= 30) agingDec['30_days'] = agingDec['30_days'].plus(amtDec);
        else if (diffDays <= 90) agingDec['60_days'] = agingDec['60_days'].plus(amtDec);
        else agingDec['90_plus'] = agingDec['90_plus'].plus(amtDec);
      }

      const name = inv.customerName || inv.customerId;
      customerTotals.set(name, (customerTotals.get(name) ?? toDecimal(0)).plus(amtDec));
    });

    const topCustomers = Array.from(customerTotals.entries())
      .map(([name, amountDec]) => ({ name, amount: decimalToNumber(roundMoney(amountDec)) }))
      .sort((a, b) => b.amount - a.amount);

    return sendResponse(res, HttpStatus.OK, 'Sales report fetched', {
      stats: {
        totalRevenue: decimalToNumber(totalRevenueDec),
        paidRevenue: decimalToNumber(paidRevenueDec),
        outstanding: decimalToNumber(roundMoney(totalRevenueDec.minus(paidRevenueDec)))
      },
      aging: {
        current: decimalToNumber(roundMoney(agingDec.current)),
        '30_days': decimalToNumber(roundMoney(agingDec['30_days'])),
        '60_days': decimalToNumber(roundMoney(agingDec['60_days'])),
        '90_plus': decimalToNumber(roundMoney(agingDec['90_plus'])),
      },
      topCustomers,
      invoices
    });
  } catch (error: unknown) {
    return sendResponse(res, getHttpStatus(error), getErrorMessage(error));
  }
};

export const getPurchaseReport = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;
    const where: Prisma.PurchaseOrderWhereInput = {};
    const parsedStart = parseSalesDate(startDate, 'startDate');
    const parsedEnd = parseSalesDate(endDate, 'endDate');
    if (parsedStart && parsedEnd) {
      where.issueDate = { gte: parsedStart, lte: parsedEnd };
    }

    const pos = await prisma.purchaseOrder.findMany({
      where,
      include: { vendor: true }
    });

    const totalSpend = decimalToNumber(
      roundMoney(pos.reduce((sum, po) => sum.plus(toDecimal(po.totalAmount, 0)), toDecimal(0)))
    );

    const vendorTotals = new Map<string, Prisma.Decimal>();
    pos.forEach(po => {
      const name = po.vendor?.name || po.vendorName || 'Unknown Vendor';
      vendorTotals.set(name, (vendorTotals.get(name) ?? toDecimal(0)).plus(toDecimal(po.totalAmount, 0)));
    });

    const topVendors = Array.from(vendorTotals.entries())
      .map(([name, amountDec]) => ({ name, amount: decimalToNumber(roundMoney(amountDec)) }))
      .sort((a, b) => b.amount - a.amount);

    return sendResponse(res, HttpStatus.OK, 'Purchase report fetched', {
      totalSpend,
      topVendors,
      purchaseOrders: pos
    });
  } catch (error: unknown) {
    return sendResponse(res, getHttpStatus(error), getErrorMessage(error));
  }
};

export const getStockReport = async (req: Request, res: Response) => {
  try {
    const { warehouseId } = req.query;
    const where: Prisma.InventoryWhereInput = {};
    if (warehouseId) where.warehouseId = String(warehouseId);

    const inventory = await prisma.inventory.findMany({
      where,
      include: { warehouse: true }
    });

    const totalValuation = decimalToNumber(
      roundMoney(inventory.reduce((sum, item) => sum.plus(toDecimal(item.costPrice, 0).mul(item.currentStock)), toDecimal(0)))
    );
    const lowStockItems = inventory.filter(item => item.currentStock < 10);

    const warehouseTotals = new Map<string, Prisma.Decimal>();
    inventory.forEach(item => {
      const name = item.warehouse?.name || 'Unassigned warehouse';
      const val = toDecimal(item.costPrice, 0).mul(item.currentStock);
      warehouseTotals.set(name, (warehouseTotals.get(name) ?? toDecimal(0)).plus(val));
    });
    const warehouseDistribution: Record<string, number> = {};
    warehouseTotals.forEach((dec, name) => {
      warehouseDistribution[name] = decimalToNumber(roundMoney(dec));
    });

    return sendResponse(res, HttpStatus.OK, 'Stock report fetched', {
      totalValuation,
      lowStockCount: lowStockItems.length,
      lowStockItems,
      warehouseDistribution,
      inventory
    });
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const getFinanceReport = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const invoiceDateFilter: Prisma.DateTimeFilter<'Invoice'> = {};
    const expenseDateFilter: Prisma.DateTimeFilter<'Expense'> = {};
    const parsedStart = parseSalesDate(startDate, 'startDate');
    const parsedEnd = parseSalesDate(endDate, 'endDate');
    if (parsedStart) {
      invoiceDateFilter.gte = parsedStart;
      expenseDateFilter.gte = parsedStart;
    }
    if (parsedEnd) {
      parsedEnd.setHours(23, 59, 59, 999);
      invoiceDateFilter.lte = parsedEnd;
      expenseDateFilter.lte = parsedEnd;
    }

    const invoices = await prisma.invoice.findMany({
      where: Object.keys(invoiceDateFilter).length > 0 ? { createdAt: invoiceDateFilter } : {},
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    const expenses = await prisma.expense.findMany({
      where: {
        ...(Object.keys(expenseDateFilter).length > 0 ? { date: expenseDateFilter } : {}),
        status: { in: ['Approved', 'approved'] }
      },
      orderBy: { date: 'desc' },
      take: 100
    });

    const totalIncomeDec = roundMoney(invoices.reduce((sum, inv) => sum.plus(toDecimal(inv.totalAmount, 0)), toDecimal(0)));
    const totalExpensesDec = roundMoney(expenses.reduce((sum, exp) => sum.plus(toDecimal(exp.amount, 0)), toDecimal(0)));
    const profitDec = roundMoney(totalIncomeDec.minus(totalExpensesDec));
    const marginNum = totalIncomeDec.gt(0)
      ? decimalToNumber(roundMoney(profitDec.div(totalIncomeDec).mul(100)))
      : 0;

    const unpaidInvoices = decimalToNumber(
      roundMoney(
        invoices
          .filter(inv => inv.status !== 'Paid' && inv.status !== 'paid')
          .reduce((sum, inv) => sum.plus(toDecimal(inv.totalAmount, 0)), toDecimal(0))
      )
    );

    const pos = await prisma.purchaseOrder.findMany({
      where: { status: { notIn: ['Received', 'received', 'Cancelled', 'cancelled'] } }
    });
    const outstandingAP = decimalToNumber(
      roundMoney(pos.reduce((sum, po) => sum.plus(toDecimal(po.totalAmount, 0)), toDecimal(0)))
    );

    const totalIncome = decimalToNumber(totalIncomeDec);
    const totalExpenses = decimalToNumber(totalExpensesDec);
    const profit = decimalToNumber(profitDec);

    return sendResponse(res, HttpStatus.OK, 'Finance report fetched', {
      totalIncome,
      totalExpenses,
      profit,
      unpaidInvoices,
      unpaidBills: outstandingAP,
      invoices,
      expenses,
      summary: {
        totalIncome,
        totalExpenses,
        netProfit: profit,
        margin: marginNum
      },
      receivables: unpaidInvoices,
      payables: outstandingAP
    });
  } catch (error: unknown) {
    return sendResponse(res, getHttpStatus(error), getErrorMessage(error));
  }
};

export const getCRMEfficiencyReport = async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // 1. Lead Metrics
    const [
      totalLeads,
      assignedLeads,
      convertedLeads,
      leadsByStage,
    ] = await Promise.all([
      prisma.lead.count(),
      prisma.lead.count({ where: { assignedUserId: { not: null } } }),
      prisma.lead.count({ where: { pipelineStage: 'Won' } }),
      prisma.lead.groupBy({ by: ['pipelineStage'], _count: true }),
    ]);

    const leadConversionRate = totalLeads > 0 ? ((convertedLeads / totalLeads) * 100).toFixed(1) : "0.0";

    // 2. Task Metrics
    const [
      totalTasks,
      completedTasks,
      inProgressTasks,
      pendingTasks,
    ] = await Promise.all([
      prisma.todo.count(),
      prisma.todo.count({ where: { status: 'Completed' } }),
      prisma.todo.count({ where: { status: 'In Progress' } }),
      prisma.todo.count({ where: { status: 'Pending' } }),
    ]);

    const taskCompletionRate = totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(1) : "0.0";

    // 3. Customer Metrics
    const [
      totalCustomers,
      activeCustomers,
      inactiveCustomers,
      newCustomersThisMonth,
      totalContacts,
    ] = await Promise.all([
      prisma.customer.count(),
      prisma.customer.count({ where: { status: 'Active' } }),
      prisma.customer.count({ where: { status: 'Inactive' } }),
      prisma.customer.count({ where: { createdAt: { gte: startOfMonth } } }),
      prisma.contact.count(),
    ]);

    // 4. User Productivity Metrics
    const users = await prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        _count: {
          select: {
            assignedCustomers: true,
            assignedLeads: true,
            todos: true,
          }
        },
      },
    });

    const userProductivity = users.map(u => ({
      userId: u.id,
      name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
      email: u.email,
      customersAssigned: u._count.assignedCustomers,
      leadsManaged: u._count.assignedLeads,
      tasksAssigned: u._count.todos,
    }));

    return sendResponse(res, HttpStatus.OK, 'CRM Efficiency & Productivity report fetched', {
      leadMetrics: {
        totalLeads,
        assignedLeads,
        convertedLeads,
        conversionRate: `${leadConversionRate}%`,
        stages: leadsByStage.map(s => ({ stage: s.pipelineStage, count: s._count })),
      },
      taskMetrics: {
        totalTasks,
        completedTasks,
        inProgressTasks,
        pendingTasks,
        completionRate: `${taskCompletionRate}%`,
      },
      customerMetrics: {
        totalCustomers,
        activeCustomers,
        inactiveCustomers,
        newCustomersThisMonth,
        totalContacts,
      },
      userProductivity,
    });
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

