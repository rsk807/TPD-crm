import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { isSuperRole, isAdminRole } from '../../permissions/index.js';

export class DataExplorerController extends BaseController {
  private ensureAdmin(req: Request) {
    const user = (req as any).user;
    if (!user) throw { status: 401, message: 'Unauthorized' };
    const isSuper = isSuperRole(user.roles || []);
    const hasAudit = (user.permissions || []).includes('audit.view');
    const isAdmin = isSuper || (hasAudit && isAdminRole(user.roles || []));
    if (!isAdmin) {
      throw { status: 403, message: 'Access restricted to Administrators with audit permissions' };
    }
    return user;
  }

  // 1. Live Counters & Database Health
  getOverview = this.handleRequest(async (req: Request) => {
    this.ensureAdmin(req);

    const [
      users,
      customers,
      contacts,
      leads,
      todos,
      tickets,
      invoices,
      orders,
      quotations,
      vendors,
      purchaseOrders,
      vendorBills,
      inventory,
      notifications,
      auditLogs,
      departments,
      locations,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.customer.count(),
      prisma.contact.count(),
      prisma.lead.count(),
      prisma.todo.count(),
      prisma.ticket.count(),
      prisma.invoice.count(),
      prisma.order.count(),
      prisma.quotation.count(),
      prisma.vendor.count(),
      prisma.purchaseOrder.count(),
      prisma.vendorBill.count(),
      prisma.inventory.count(),
      prisma.notification.count(),
      prisma.auditLog.count(),
      prisma.department.count(),
      prisma.location.count(),
    ]);

    // Module Health (Latest activity timestamps)
    const [
      latestUser,
      latestCustomer,
      latestContact,
      latestLead,
      latestTodo,
      latestInvoice,
      latestTicket,
      latestAudit,
    ] = await Promise.all([
      prisma.user.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true, createdAt: true } }),
      prisma.customer.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true, createdAt: true } }),
      prisma.contact.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true, createdAt: true } }),
      prisma.lead.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true, createdAt: true } }),
      prisma.todo.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true, createdAt: true } }),
      prisma.invoice.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true, createdAt: true } }),
      prisma.ticket.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true, createdAt: true } }),
      prisma.auditLog.findFirst({ orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
    ]);

    const moduleHealth = [
      { module: 'Users', count: users, lastCreated: latestUser?.createdAt || null, lastUpdated: latestUser?.updatedAt || null },
      { module: 'Customers', count: customers, lastCreated: latestCustomer?.createdAt || null, lastUpdated: latestCustomer?.updatedAt || null },
      { module: 'Contacts', count: contacts, lastCreated: latestContact?.createdAt || null, lastUpdated: latestContact?.updatedAt || null },
      { module: 'Leads', count: leads, lastCreated: latestLead?.createdAt || null, lastUpdated: latestLead?.updatedAt || null },
      { module: 'Tasks / Todos', count: todos, lastCreated: latestTodo?.createdAt || null, lastUpdated: latestTodo?.updatedAt || null },
      { module: 'Invoices', count: invoices, lastCreated: latestInvoice?.createdAt || null, lastUpdated: latestInvoice?.updatedAt || null },
      { module: 'Support Tickets', count: tickets, lastCreated: latestTicket?.createdAt || null, lastUpdated: latestTicket?.updatedAt || null },
      { module: 'Audit Logs', count: auditLogs, lastCreated: latestAudit?.createdAt || null, lastUpdated: latestAudit?.createdAt || null },
    ];

    // Recent System Activity Feed (last 20 audit events)
    const recentActivity = await prisma.auditLog.findMany({
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    return {
      counters: {
        users,
        customers,
        contacts,
        leads,
        todos,
        tickets,
        invoices,
        orders,
        quotations,
        vendors,
        purchaseOrders,
        vendorBills,
        inventory,
        notifications,
        auditLogs,
        departments,
        locations,
        totalRecords: users + customers + contacts + leads + todos + tickets + invoices + orders + quotations + vendors + purchaseOrders + vendorBills + inventory + notifications + auditLogs,
      },
      moduleHealth,
      recentActivity,
      serverTime: new Date().toISOString(),
      database: {
        status: 'Connected',
        engine: 'PostgreSQL',
      },
    };
  });

  // 2. Table Viewer (Read-only, with relationships)
  getTableData = this.handleRequest(async (req: Request) => {
    this.ensureAdmin(req);
    const table = (req.query.table as string || 'customers').toLowerCase();
    const limit = Math.min(parseInt(req.query.limit as string || '50'), 100);

    switch (table) {
      case 'users':
        return await prisma.user.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            employeeCode: true,
            status: true,
            isActive: true,
            lastLogin: true,
            createdAt: true,
            updatedAt: true,
            department: { select: { id: true, name: true } },
            location: { select: { id: true, name: true } },
            roles: { select: { id: true, name: true } },
          },
        });

      case 'customers':
        return await prisma.customer.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            companyName: true,
            email: true,
            phone: true,
            type: true,
            status: true,
            source: true,
            nextFollowUp: true,
            createdAt: true,
            updatedAt: true,
            assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
            contacts: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        });

      case 'contacts':
        return await prisma.contact.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            jobTitle: true,
            status: true,
            isPrimary: true,
            createdAt: true,
            updatedAt: true,
            customer: { select: { id: true, name: true, companyName: true } },
            assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        });

      case 'leads':
        return await prisma.lead.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            companyName: true,
            contactPerson: true,
            email: true,
            phone: true,
            pipelineStage: true,
            value: true,
            priority: true,
            status: true,
            source: true,
            createdAt: true,
            updatedAt: true,
            assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        });

      case 'todos':
        return await prisma.todo.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            description: true,
            priority: true,
            status: true,
            dueDate: true,
            createdAt: true,
            updatedAt: true,
            group: { select: { id: true, name: true } },
            assignees: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        });

      case 'invoices':
        return await prisma.invoice.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            number: true,
            customerId: true,
            customerName: true,
            totalAmount: true,
            balance: true,
            status: true,
            issueDate: true,
            dueDate: true,
            createdAt: true,
          },
        });

      case 'tickets':
        return await prisma.ticket.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            ticketNumber: true,
            subject: true,
            customerName: true,
            priority: true,
            status: true,
            department: true,
            createdAt: true,
            updatedAt: true,
            customer: { select: { id: true, name: true } },
            assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        });

      case 'inventory':
        return await prisma.inventory.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            sku: true,
            name: true,
            costPrice: true,
            sellingPrice: true,
            currentStock: true,
            minimumStock: true,
            unit: true,
            status: true,
            createdAt: true,
            category: { select: { id: true, name: true } },
            warehouse: { select: { id: true, name: true } },
          },
        });

      default:
        throw { status: 400, message: `Unsupported table '${table}'` };
    }
  });

  // 3. Data Integrity Verification
  getIntegrityReport = this.handleRequest(async (req: Request) => {
    this.ensureAdmin(req);

    // Check 1: Orphan Leads (assigned to non-existent users)
    const allUsers = await prisma.user.findMany({ select: { id: true } });
    const userIds = new Set(allUsers.map(u => u.id));

    const leads = await prisma.lead.findMany({
      where: { assignedUserId: { not: null } },
      select: { id: true, title: true, assignedUserId: true },
    });
    const orphanLeads = leads.filter(l => l.assignedUserId && !userIds.has(l.assignedUserId));

    // Check 2: Orphan Contacts (customerId not existing or assignedUserId not existing)
    const allCustomers = await prisma.customer.findMany({ select: { id: true } });
    const customerIds = new Set(allCustomers.map(c => c.id));

    const contacts = await prisma.contact.findMany({
      select: { id: true, firstName: true, lastName: true, customerId: true, assignedUserId: true },
    });
    const orphanContacts = contacts.filter(c => 
      (c.customerId && !customerIds.has(c.customerId)) || 
      (c.assignedUserId && !userIds.has(c.assignedUserId))
    );

    // Check 3: Orphan Customers (assignedUserId not existing)
    const customers = await prisma.customer.findMany({
      where: { assignedUserId: { not: null } },
      select: { id: true, name: true, assignedUserId: true },
    });
    const orphanCustomers = customers.filter(c => c.assignedUserId && !userIds.has(c.assignedUserId));

    // Check 4: Unassigned Leads
    const unassignedLeads = await prisma.lead.count({ where: { assignedUserId: null } });

    // Check 5: Security / Access Denials in the last 24 hours
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const accessDenials = await prisma.auditLog.count({
      where: { action: 'ACCESS_DENIED', createdAt: { gte: yesterday } },
    });
    const failedLogins = await prisma.auditLog.count({
      where: { action: 'LOGIN_FAILED', createdAt: { gte: yesterday } },
    });

    const [unassignedTasks, recipientlessNotifications, actorlessAuditLogs] = await Promise.all([
      prisma.todo.count({ where: { assignees: { none: {} } } }),
      prisma.notification.count({ where: { userId: null, targetRole: null, deletedAt: null } }),
      prisma.auditLog.count({ where: { userId: null, action: { notIn: ['LOGIN_FAILED', 'SYSTEM'] } } }),
    ]);

    const issuesFound = orphanLeads.length + orphanContacts.length + orphanCustomers.length + unassignedTasks + recipientlessNotifications + actorlessAuditLogs;

    return {
      status: issuesFound === 0 ? 'HEALTHY' : 'WARNING',
      issuesCount: issuesFound,
      checks: {
        orphanLeads: { count: orphanLeads.length, items: orphanLeads },
        orphanContacts: { count: orphanContacts.length, items: orphanContacts },
        orphanCustomers: { count: orphanCustomers.length, items: orphanCustomers },
        unassignedLeadsCount: unassignedLeads,
        unassignedTasksCount: unassignedTasks,
        recipientlessNotificationsCount: recipientlessNotifications,
        actorlessAuditLogsCount: actorlessAuditLogs,
        securityMetrics24h: {
          accessDenials,
          failedLogins,
        },
      },
      databaseInfo: {
        totalTablesMonitored: 15,
        integrityCheckTimestamp: new Date().toISOString(),
      },
    };
  });
}
