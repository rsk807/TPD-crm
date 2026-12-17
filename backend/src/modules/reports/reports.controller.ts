import { Request, Response } from 'express';
import prisma from '../../prisma/index.js';
import { sendResponse, HttpStatus } from '../../utils/response.js';
import { decimalToNumber, toDecimal } from '../../utils/calculations.js';

export const getSalesReport = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const where: any = {};
    if (startDate && endDate) {
      where.createdAt = {
        gte: new Date(startDate as string),
        lte: new Date(endDate as string),
      };
    }

    const invoices = await prisma.invoice.findMany({ where });

    const totalRevenue = decimalToNumber(invoices.reduce((sum, inv) => sum.plus(toDecimal(inv.totalAmount, 0)), toDecimal(0)));
    const paidRevenue = decimalToNumber(
      invoices
        .filter(inv => inv.status === 'Paid' || inv.status === 'paid')
        .reduce((sum, inv) => sum.plus(toDecimal(inv.totalAmount, 0)), toDecimal(0))
    );

    const now = new Date();
    const aging = {
      current: 0,
      '30_days': 0,
      '60_days': 0,
      '90_plus': 0
    };

    invoices.forEach(inv => {
      if (inv.status !== 'Paid' && inv.status !== 'paid') {
        const dueDate = new Date(inv.dueDate);
        const diffDays = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 3600 * 24));
        const amt = decimalToNumber(inv.totalAmount);
        if (diffDays <= 0) aging.current += amt;
        else if (diffDays <= 30) aging['30_days'] += amt;
        else if (diffDays <= 90) aging['60_days'] += amt;
        else aging['90_plus'] += amt;
      }
    });

    const customerStats = invoices.reduce((acc: Record<string, number>, inv) => {
      const name = inv.customerName || inv.customerId;
      acc[name] = (acc[name] || 0) + decimalToNumber(inv.totalAmount);
      return acc;
    }, {});

    const topCustomers = Object.entries(customerStats)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);

    return sendResponse(res, HttpStatus.OK, 'Sales report fetched', {
      stats: {
        totalRevenue,
        paidRevenue,
        outstanding: totalRevenue - paidRevenue
      },
      aging,
      topCustomers,
      invoices
    });
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const getPurchaseReport = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;
    const where: any = {};
    if (startDate && endDate) {
      where.issueDate = {
        gte: new Date(startDate as string),
        lte: new Date(endDate as string),
      };
    }

    const pos = await prisma.purchaseOrder.findMany({
      where,
      include: { vendor: true }
    });

    const totalSpend = decimalToNumber(pos.reduce((sum, po) => sum.plus(toDecimal(po.totalAmount, 0)), toDecimal(0)));

    const vendorStats = pos.reduce((acc: Record<string, number>, po) => {
      const name = po.vendor?.name || po.vendorName || 'Unknown Vendor';
      acc[name] = (acc[name] || 0) + decimalToNumber(po.totalAmount);
      return acc;
    }, {});

    const topVendors = Object.entries(vendorStats)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);

    return sendResponse(res, HttpStatus.OK, 'Purchase report fetched', {
      totalSpend,
      topVendors,
      purchaseOrders: pos
    });
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const getStockReport = async (req: Request, res: Response) => {
  try {
    const { warehouseId } = req.query;
    const where: any = {};
    if (warehouseId) where.warehouseId = String(warehouseId);

    const inventory = await prisma.inventory.findMany({
      where,
      include: { warehouse: true }
    });

    const totalValuation = decimalToNumber(
      inventory.reduce((sum, item) => sum.plus(toDecimal(item.costPrice, 0).mul(item.currentStock)), toDecimal(0))
    );
    const lowStockItems = inventory.filter(item => item.currentStock < 10);

    const warehouseDistribution = inventory.reduce((acc: Record<string, number>, item) => {
      const name = item.warehouse?.name || 'Unassigned warehouse';
      acc[name] = (acc[name] || 0) + decimalToNumber(toDecimal(item.costPrice, 0).mul(item.currentStock));
      return acc;
    }, {});

    return sendResponse(res, HttpStatus.OK, 'Stock report fetched', {
      totalValuation,
      lowStockCount: lowStockItems.length,
      lowStockItems,
      warehouseDistribution,
      inventory
    });
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const getFinanceReport = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const invoiceDateFilter: any = {};
    const expenseDateFilter: any = {};
    if (startDate) {
      const s = new Date(startDate as string);
      invoiceDateFilter.gte = s;
      expenseDateFilter.gte = s;
    }
    if (endDate) {
      const e = new Date(endDate as string);
      e.setHours(23, 59, 59, 999);
      invoiceDateFilter.lte = e;
      expenseDateFilter.lte = e;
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

    const totalIncome = decimalToNumber(invoices.reduce((sum, inv) => sum.plus(toDecimal(inv.totalAmount, 0)), toDecimal(0)));
    const totalExpenses = decimalToNumber(expenses.reduce((sum, exp) => sum.plus(toDecimal(exp.amount, 0)), toDecimal(0)));
    const profit = totalIncome - totalExpenses;

    const unpaidInvoices = decimalToNumber(
      invoices
        .filter(inv => inv.status !== 'Paid' && inv.status !== 'paid')
        .reduce((sum, inv) => sum.plus(toDecimal(inv.totalAmount, 0)), toDecimal(0))
    );

    const pos = await prisma.purchaseOrder.findMany({
      where: { status: { notIn: ['Received', 'received', 'Cancelled', 'cancelled'] } }
    });
    const outstandingAP = decimalToNumber(pos.reduce((sum, po) => sum.plus(toDecimal(po.totalAmount, 0)), toDecimal(0)));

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
        margin: totalIncome > 0 ? (profit / totalIncome) * 100 : 0
      },
      receivables: unpaidInvoices,
      payables: outstandingAP
    });
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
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
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

