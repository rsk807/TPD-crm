import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import type { AuthRequest } from '../../middleware/auth.middleware.js';
import prisma from '../../prisma/index.js';
import { getUserPermissions, getOwnershipFilter } from '../../utils/auth-helper.js';
import { isSuperRole } from '../../permissions/index.js';
import { decimalToNumber, roundMoney, toDecimal } from '../../utils/calculations.js';

export class DashboardController extends BaseController {
  getStats = this.handleRequest(async (req: Request) => {
    // Current month range
    const now = new Date();
    const firstDayMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const user = (req as AuthRequest).user;
    if (!user) throw { status: 401, message: 'Unauthorized' };

    // Fetch user permissions
    const permissions = await getUserPermissions(user.id);
    const isAdmin = isSuperRole(user.roles || []);

    const canAccess = (perm: string | string[]) => {
      if (isAdmin) return true;
      if (typeof perm === 'string') return permissions.includes(perm);
      return perm.some(p => permissions.includes(p));
    };

    // Scopes & Filters
    const hasLeadAccess = canAccess('lead.view');
    const leadOwnership = hasLeadAccess ? await getOwnershipFilter(req, 'leads') : { id: 'none' };

    const hasInvoiceAccess = canAccess('invoice.view');
    const invoiceOwnership = hasInvoiceAccess ? await getOwnershipFilter(req, 'sales_data') : { id: 'none' };

    const hasTicketAccess = canAccess(['ticket.view', 'ticket.manage']);
    const ticketOwnership = hasTicketAccess ? await getOwnershipFilter(req, 'tickets') : { id: 'none' };

    const hasStockAccess = canAccess('stock.view');
    const stockWhere = hasStockAccess ? {} : { id: 'none' };

    const hasExpenseAccess = canAccess(['expense.view', 'finance.view']);
    const expenseWhere = hasExpenseAccess ? {} : { id: 'none' };

    const hasBillAccess = canAccess(['bill.view', 'finance.view']);
    const billWhere = hasBillAccess ? {} : { id: 'none' };

    // Todos access
    const hasTodoAccess = canAccess('todo.view');
    const todoWhere = hasTodoAccess 
      ? (isAdmin ? {} : { assignees: { some: { id: user.id } } })
      : { id: 'none' };

    // Determine if user has ONLY dashboard.view and NO other module's view permissions
    const onlyDashboard = canAccess('dashboard.view') && 
                          !canAccess(['lead.view', 'invoice.view', 'customer.view', 'ticket.view', 'stock.view', 'expense.view', 'finance.view', 'bill.view', 'ledger.view']);

    const [
      totalLeads,
      newLeadsToday,
      openInvoicesCount,
      overdueInvoicesCount,
      totalRevenuePaid,
      totalRevenuePending,
      openTickets,
      overdueTickets,
      lowStockCount,
      totalExpenses,
      totalAPOutstanding,
      pendingTasks,
      completedTasks,
      pipelineValue,
      leadsByStage,
      topCustomers,
      overdueInvoicesList,
      totalRevenueYear,
    ] = await Promise.all([
      // Lead count
      hasLeadAccess && !onlyDashboard ? prisma.lead.count({ where: leadOwnership }) : Promise.resolve(0),
      
      // New leads today
      hasLeadAccess && !onlyDashboard ? prisma.lead.count({
        where: {
          ...leadOwnership,
          createdAt: {
            gte: new Date(new Date().setHours(0,0,0,0))
          }
        }
      }) : Promise.resolve(0),
      
      // Open invoices
      hasInvoiceAccess && !onlyDashboard ? prisma.invoice.count({ 
        where: { 
          ...invoiceOwnership,
          status: 'unpaid' 
        } 
      }) : Promise.resolve(0),
      
      // Overdue invoices
      hasInvoiceAccess && !onlyDashboard ? prisma.invoice.count({ 
        where: { 
          ...invoiceOwnership,
          status: 'overdue'
        } 
      }) : Promise.resolve(0),
      
      // Paid revenue
      hasInvoiceAccess && !onlyDashboard ? prisma.invoice.aggregate({
        _sum: { totalAmount: true },
        where: { 
          ...invoiceOwnership,
          status: 'paid' 
        }
      }) : Promise.resolve({ _sum: { totalAmount: null } }),
      
      // Unpaid pending revenue
      hasInvoiceAccess && !onlyDashboard ? prisma.invoice.aggregate({
        _sum: { totalAmount: true },
        where: { 
          ...invoiceOwnership,
          status: 'unpaid' 
        }
      }) : Promise.resolve({ _sum: { totalAmount: null } }),
      
      // Tickets count
      hasTicketAccess && !onlyDashboard ? prisma.ticket.count({ 
        where: {
          ...ticketOwnership, 
          status: 'Open' 
        } 
      }) : Promise.resolve(0),
      
      // Overdue tickets
      hasTicketAccess && !onlyDashboard ? prisma.ticket.count({ 
        where: { 
          ...ticketOwnership,
          status: 'Open',
          updatedAt: { lt: new Date(Date.now() - 48 * 60 * 60 * 1000) }
        } 
      }) : Promise.resolve(0),
      
      // Low stock count
      hasStockAccess && !onlyDashboard ? prisma.inventory.count({
        where: {
          ...stockWhere,
          currentStock: { lt: 10 }
        }
      }) : Promise.resolve(0),
      
      // Expenses sum
      hasExpenseAccess && !onlyDashboard ? prisma.expense.aggregate({
        _sum: { amount: true },
        where: {
          ...expenseWhere,
          date: { gte: firstDayMonth }
        }
      }) : Promise.resolve({ _sum: { amount: null } }),
      
      // AP Outstanding
      hasBillAccess && !onlyDashboard ? prisma.vendorBill.aggregate({
        _sum: { balance: true },
        where: {
          ...billWhere,
          status: { in: ['unpaid', 'partially paid', 'partial'] }
        }
      }) : Promise.resolve({ _sum: { balance: null } }),
      
      // Task count pending
      hasTodoAccess && !onlyDashboard ? prisma.todo.count({ 
        where: { 
          ...todoWhere,
          status: { in: ['Pending', 'In Progress'] } 
        } 
      }) : Promise.resolve(0),
      
      // Task count completed
      hasTodoAccess && !onlyDashboard ? prisma.todo.count({ 
        where: { 
          ...todoWhere,
          status: 'Completed' 
        } 
      }) : Promise.resolve(0),
      
      // Lead value sum
      hasLeadAccess && !onlyDashboard ? prisma.lead.aggregate({
        _sum: { value: true },
        where: { 
          ...leadOwnership,
          status: 'Open' 
        }
      }) : Promise.resolve({ _sum: { value: null } }),
      
      // Leads grouped by stage
      hasLeadAccess && !onlyDashboard ? (prisma.lead as any).groupBy({
        by: ['pipelineStage'],
        _count: true,
        where: leadOwnership
      }) : Promise.resolve([]),
      
      // Top customers
      hasInvoiceAccess && !onlyDashboard ? (prisma.invoice as any).groupBy({
        by: ['customerId', 'customerName'],
        _sum: { totalAmount: true },
        where: { 
          ...invoiceOwnership,
          status: 'paid' 
        },
        orderBy: { _sum: { totalAmount: 'desc' } },
        take: 5
      }) : Promise.resolve([]),
      
      // Overdue list
      hasInvoiceAccess && !onlyDashboard ? prisma.invoice.findMany({
        where: { 
          ...invoiceOwnership,
          status: 'overdue' 
        },
        orderBy: { dueDate: 'asc' },
        take: 5
      }) : Promise.resolve([]),
      
      // Revenue YTD
      hasInvoiceAccess && !onlyDashboard ? prisma.invoice.aggregate({
        _sum: { totalAmount: true },
        where: {
          ...invoiceOwnership,
          status: 'paid',
          issueDate: {
            gte: new Date(now.getFullYear(), 0, 1)
          }
        }
      }) : Promise.resolve({ _sum: { totalAmount: null } })
    ]);

    // Format leads by stage (normalize legacy 'Proposal Sent' -> 'Proposal')
    const stages = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
    const formattedLeadsByStage = stages.map(stage => {
      const count = (leadsByStage as Array<{ pipelineStage: string; _count: number }>)
        .filter((l) => l.pipelineStage === stage || (stage === 'Proposal' && l.pipelineStage === 'Proposal Sent'))
        .reduce((acc: number, l) => acc + (l._count || 0), 0);
      return {
        stage,
        count,
        percentage: count ? Math.round((count / (totalLeads || 1)) * 100) : 0
      };
    });

    // Real monthly revenue aggregation from paid and issued invoices
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthlyRevenueMap = new Map<string, Prisma.Decimal>();

    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${monthNames[d.getMonth()]} ${d.getFullYear().toString().slice(-2)}`;
      monthlyRevenueMap.set(key, toDecimal(0));
    }

    if (hasInvoiceAccess && !onlyDashboard) {
      const yearInvoices = await prisma.invoice.findMany({
        where: {
          ...invoiceOwnership,
          issueDate: { gte: new Date(now.getFullYear(), now.getMonth() - 11, 1) },
        },
        select: { issueDate: true, totalAmount: true, status: true },
      });

      yearInvoices.forEach(inv => {
        const d = new Date(inv.issueDate);
        const key = `${monthNames[d.getMonth()]} ${d.getFullYear().toString().slice(-2)}`;
        const currentTotal = monthlyRevenueMap.get(key);
        if (currentTotal !== undefined) {
          monthlyRevenueMap.set(key, currentTotal.plus(toDecimal(inv.totalAmount, 0)));
        }
      });
    }

    const realRevenueData = Array.from(monthlyRevenueMap.entries()).map(([month, revenue]) => ({
      month,
      revenue: decimalToNumber(roundMoney(revenue)),
    }));

    const canViewAudit = isSuperRole(user.roles || []) || permissions.includes('audit.view');
    const recentActivity = canViewAudit
      ? await prisma.auditLog.findMany({
          take: 6,
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { firstName: true, lastName: true } }
          }
        })
      : [];

    const pipelineValNum = decimalToNumber(pipelineValue._sum?.value);
    const expensesMTDNum = decimalToNumber(totalExpenses._sum?.amount);
    const apOutstandingNum = decimalToNumber(totalAPOutstanding._sum?.balance);

    return {
      stats: {
        revenueMTD: decimalToNumber(totalRevenuePaid._sum?.totalAmount),
        revenueYTD: decimalToNumber(totalRevenueYear._sum?.totalAmount),
        openInvoices: openInvoicesCount,
        overdueInvoices: overdueInvoicesCount,
        pipelineLeads: totalLeads,
        pipelineValue: pipelineValNum,
        newLeadsToday,
        openTickets,
        overdueTickets,
        lowStockCount,
        pendingRevenue: decimalToNumber(totalRevenuePending._sum?.totalAmount),
        expensesMTD: expensesMTDNum,
        apOutstanding: apOutstandingNum,
        spendMTD: decimalToNumber(toDecimal(expensesMTDNum).plus(apOutstandingNum)),
        pendingTasks,
        completedTasks,
        forecast: decimalToNumber(toDecimal(pipelineValNum).mul(0.2))
      },
      revenueChart: realRevenueData,
      leadsByStage: formattedLeadsByStage,
      topCustomers: (topCustomers as Array<{ customerId: string; customerName: string | null; _sum?: { totalAmount?: Prisma.Decimal | null } }>).map((c) => ({
        name: c.customerName || 'Unknown',
        id: c.customerId,
        revenue: decimalToNumber(c._sum?.totalAmount)
      })),
      overdueInvoicesList: overdueInvoicesList,
      recentActivity: recentActivity.map(a => ({
        id: a.id,
        action: a.action,
        entity: a.module,
        details: a.details,
        user: a.user ? `${a.user.firstName} ${a.user.lastName}`.trim() : 'System User',
        createdAt: a.createdAt
      }))
    };
  });
}
