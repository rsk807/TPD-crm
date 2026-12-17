import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { isSuperRole } from '../../permissions/index.js';
import {
  getOwnershipFilter,
  findScopedOrThrow,
  composeScopedWhere,
  isUnrestrictedScope,
  SAFE_USER_SELECT,
} from '../../utils/auth-helper.js';

export class TicketsController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const {
      status, priority, department, category, source, search,
      assignedUserId, customerId, overdue, resolved, dateRange,
      page = 1, limit = 10
    } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    const andClauses: any[] = [];
    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      andClauses.push(ownershipFilter);
    }
    if (status && status !== 'all' && status !== 'all_status') andClauses.push({ status });
    if (priority && priority !== 'all' && priority !== 'all_priority') andClauses.push({ priority });
    if (department && department !== 'all' && department !== 'all_dept') andClauses.push({ department });
    if (category && category !== 'all' && category !== 'all_category') andClauses.push({ category });
    if (source && source !== 'all' && source !== 'all_source') andClauses.push({ source });
    if (customerId) andClauses.push({ customerId });

    if (isUnrestrictedScope(ownershipFilter)) {
      if (assignedUserId === 'null' || assignedUserId === 'unassigned') {
        andClauses.push({ assignedUserId: null });
      } else if (assignedUserId && assignedUserId !== 'all' && assignedUserId !== 'all_agent') {
        andClauses.push({ assignedUserId });
      }
    }

    // Date Range filtering
    if (dateRange && dateRange !== 'all' && dateRange !== 'all_time' && dateRange !== 'all_date') {
      const now = new Date();
      if (dateRange === 'today') {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        andClauses.push({ createdAt: { gte: start } });
      } else if (dateRange === 'yesterday') {
        const start = new Date();
        start.setDate(now.getDate() - 1);
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setHours(23, 59, 59, 999);
        andClauses.push({ createdAt: { gte: start, lte: end } });
      } else if (dateRange === 'week') {
        const start = new Date();
        start.setDate(now.getDate() - 7);
        andClauses.push({ createdAt: { gte: start } });
      } else if (dateRange === 'month') {
        const start = new Date();
        start.setMonth(now.getMonth() - 1);
        andClauses.push({ createdAt: { gte: start } });
      }
    }

    if (overdue === 'true') {
      andClauses.push({ status: { notIn: ['Solved', 'Closed'] }, slaDueDate: { lt: new Date() } });
    }

    if (resolved === 'today') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      andClauses.push({ status: { in: ['Solved', 'Closed'] }, updatedAt: { gte: today } });
    }

    if (search) {
      andClauses.push({
        OR: [
          { subject: { contains: search as string, mode: 'insensitive' } },
          { ticketNumber: { contains: search as string, mode: 'insensitive' } },
          { customerName: { contains: search as string, mode: 'insensitive' } },
          { description: { contains: search as string, mode: 'insensitive' } },
        ]
      });
    }

    const where: any = andClauses.length > 0 ? { AND: andClauses } : {};

    const [items, total] = await Promise.all([
      prisma.ticket.findMany({
        where,
        include: {
          assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
          customer: { select: { id: true, name: true } }
        },
        orderBy: { updatedAt: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.ticket.count({ where })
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

  getById = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    return await findScopedOrThrow(
      prisma.ticket,
      id,
      ownershipFilter,
      'Ticket',
      {
        include: {
          assignedUser: { select: SAFE_USER_SELECT },
          customer: true,
          ticketActivities: {
            orderBy: { createdAt: 'desc' }
          },
          notes: {
            include: {
              author: { select: SAFE_USER_SELECT }
            },
            orderBy: { createdAt: 'desc' }
          },
          messages: {
            include: {
              author: { select: SAFE_USER_SELECT }
            },
            orderBy: { createdAt: 'asc' }
          }
        }
      }
    );
  });

  create = this.handleRequest(async (req: Request) => {
    const { 
      subject, customerId, customer_id, customerName, department, category, category_id,
      priority, assignedUserId, assigned_to, description, attachmentUrl, status,
      source, slaDueDate
    } = req.body;

    // Validation
    if (!subject) throw new Error("Ticket subject is required");
    if (!description) throw new Error("Ticket description is required");

    // Mapping for flexible payloads
    const finalCategory = category || category_id || "Technical";
    const finalAssignedUserId = assignedUserId || assigned_to || null;
    const finalCustomerId = customerId || customer_id || null;
    
    const activeUser = (req as any).user;
    const cleanCustomerId = (finalCustomerId === 'null' || finalCustomerId === 'unassigned' || finalCustomerId === 'walkin' || !finalCustomerId) ? null : finalCustomerId;
    let cleanAssignedUserId = (finalAssignedUserId === 'null' || finalAssignedUserId === 'unassigned' || !finalAssignedUserId) ? null : finalAssignedUserId;
    if (!cleanAssignedUserId && activeUser?.id && !isSuperRole(activeUser.roles || [])) {
      cleanAssignedUserId = activeUser.id;
    }
    
    // Auto-infer department if missing
    let finalDepartment = department;
    if (!finalDepartment) {
      if (finalCategory.includes('Support') || finalCategory.includes('Tech') || finalCategory.includes('Integration') || finalCategory.includes('Portal') || finalCategory.includes('Infrastructure')) {
        finalDepartment = "Technical";
      } else if (finalCategory.includes('Billing') || finalCategory.includes('Finance')) {
        finalDepartment = "Billing";
      } else if (finalCategory.includes('Security') || finalCategory.includes('Authentication')) {
        finalDepartment = "Security";
      } else if (finalCategory.includes('Sales') || finalCategory.includes('Lead')) {
        finalDepartment = "Sales";
      } else {
        finalDepartment = "Customer Success";
      }
    }

    const ticketNumber = await getAndIncrementNextNumber('ticket');
    
    const ticket = await prisma.ticket.create({
      data: {
        ticketNumber,
        subject,
        customerId: cleanCustomerId,
        customerName: customerName || "System",
        department: finalDepartment,
        category: finalCategory,
        priority: priority || 'Medium',
        assignedUserId: cleanAssignedUserId,
        description,
        attachmentUrl,
        status: status || 'Open',
        source: source || 'Web',
        slaDueDate: slaDueDate ? new Date(slaDueDate) : null
      }
    });

    // Record creation activity
    await prisma.ticketActivity.create({
      data: {
        ticketId: ticket.id,
        action: 'Ticket Created',
        newValue: ticketNumber
      }
    });

    return ticket;
  });

  update = this.handleRequest(async (req: Request) => {
    const {
      subject, customerId, customer_id, customerName, department, category, category_id,
      priority, assignedUserId, assigned_to, description, attachmentUrl, status,
      source, slaDueDate
    } = req.body;

    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    const existingTicket = await findScopedOrThrow<any>(prisma.ticket, id, ownershipFilter, 'Ticket');

    const activeUser = (req as any).user;
    const hasCustomerKey = 'customerId' in req.body || 'customer_id' in req.body;
    const finalCustomerId = customerId || customer_id || null;
    const cleanCustomerId = hasCustomerKey
      ? ((finalCustomerId === 'null' || finalCustomerId === 'unassigned' || finalCustomerId === 'walkin' || !finalCustomerId) ? null : finalCustomerId)
      : existingTicket.customerId;

    const hasAssigneeKey = 'assignedUserId' in req.body || 'assigned_to' in req.body;
    const finalAssignedUserId = assignedUserId || assigned_to || null;
    const cleanAssignedUserId = hasAssigneeKey
      ? ((finalAssignedUserId === 'null' || finalAssignedUserId === 'unassigned' || !finalAssignedUserId) ? null : finalAssignedUserId)
      : existingTicket.assignedUserId;

    const canAssignTicket =
      (activeUser?.roles || []).some((r: string) => r.toLowerCase() === 'super admin') ||
      (activeUser?.permissions || []).some((p: string) => ['ticket.assign', 'ticket.manage'].includes(p));
    if (cleanAssignedUserId !== existingTicket.assignedUserId && !canAssignTicket) {
      throw { status: 403, message: 'You do not have permission to reassign tickets' };
    }

    const finalCategory = category !== undefined ? category : (category_id !== undefined ? category_id : existingTicket.category);

    const ticket = await prisma.ticket.update({
      where: { id },
      data: {
        subject: subject !== undefined ? subject : existingTicket.subject,
        customerId: cleanCustomerId,
        customerName: customerName !== undefined ? customerName : existingTicket.customerName,
        department: department !== undefined ? department : existingTicket.department,
        category: finalCategory,
        priority: priority !== undefined ? priority : existingTicket.priority,
        assignedUserId: cleanAssignedUserId,
        description: description !== undefined ? description : existingTicket.description,
        attachmentUrl: attachmentUrl !== undefined ? attachmentUrl : existingTicket.attachmentUrl,
        status: status !== undefined ? status : existingTicket.status,
        source: source !== undefined ? source : existingTicket.source,
        slaDueDate: slaDueDate !== undefined ? (slaDueDate ? new Date(slaDueDate) : null) : existingTicket.slaDueDate,
        lastActivityAt: new Date()
      }
    });

    // Detect changes and log activities
    const activities: any[] = [];
    if (status && status !== existingTicket.status) {
      activities.push({
        ticketId: ticket.id,
        action: 'Status Changed',
        oldValue: existingTicket.status,
        newValue: status
      });
      
      if (status === 'Solved') {
        await prisma.ticket.update({
          where: { id: ticket.id },
          data: { resolvedAt: new Date() }
        });
      } else if (status === 'Closed') {
        await prisma.ticket.update({
          where: { id: ticket.id },
          data: { closedAt: new Date() }
        });
      }
    }

    if (priority && priority !== existingTicket.priority) {
      activities.push({
        ticketId: ticket.id,
        action: 'Priority Changed',
        oldValue: existingTicket.priority,
        newValue: priority
      });
    }

    if (cleanAssignedUserId !== existingTicket.assignedUserId) {
      activities.push({
        ticketId: ticket.id,
        action: 'Assignee Changed',
        oldValue: existingTicket.assignedUserId || 'Unassigned',
        newValue: cleanAssignedUserId || 'Unassigned'
      });
    }

    if (activities.length > 0) {
      await prisma.ticketActivity.createMany({ data: activities });
    }

    return ticket;
  });

  updateStatus = this.handleRequest(async (req: Request) => {
    const { status } = req.body;
    const id = this.getParam(req, 'id');

    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    const existingTicket = await findScopedOrThrow<any>(prisma.ticket, id, ownershipFilter, 'Ticket');

    const updateData: any = {
      status,
      lastActivityAt: new Date()
    };

    if (status === 'Solved') updateData.resolvedAt = new Date();
    if (status === 'Closed') updateData.closedAt = new Date();
    if (status === 'Open' || status === 'In Progress') {
      updateData.resolvedAt = null;
      updateData.closedAt = null;
    }

    const ticket = await prisma.ticket.update({
      where: { id },
      data: updateData
    });

    await prisma.ticketActivity.create({
      data: {
        ticketId: id,
        action: 'Status Changed',
        oldValue: existingTicket.status,
        newValue: status
      }
    });

    return ticket;
  });

  updatePriority = this.handleRequest(async (req: Request) => {
    const { priority } = req.body;
    const id = this.getParam(req, 'id');

    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    const existingTicket = await findScopedOrThrow<any>(prisma.ticket, id, ownershipFilter, 'Ticket');

    const ticket = await prisma.ticket.update({
      where: { id },
      data: {
        priority,
        lastActivityAt: new Date()
      }
    });

    await prisma.ticketActivity.create({
      data: {
        ticketId: id,
        action: 'Priority Changed',
        oldValue: existingTicket.priority,
        newValue: priority
      }
    });

    return ticket;
  });

  updateAssignee = this.handleRequest(async (req: Request) => {
    const { assignedUserId } = req.body;
    const id = this.getParam(req, 'id');

    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    const existingTicket = await findScopedOrThrow<any>(prisma.ticket, id, ownershipFilter, 'Ticket');

    const cleanAssignedUserId = (assignedUserId === 'null' || assignedUserId === 'unassigned' || !assignedUserId) ? null : assignedUserId;

    const ticket = await prisma.ticket.update({
      where: { id },
      data: {
        assignedUserId: cleanAssignedUserId,
        lastActivityAt: new Date()
      }
    });

    await prisma.ticketActivity.create({
      data: {
        ticketId: id,
        action: 'Assignee Changed',
        oldValue: existingTicket.assignedUserId || 'Unassigned',
        newValue: cleanAssignedUserId || 'Unassigned'
      }
    });

    return ticket;
  });

  reopen = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');

    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    const existingTicket = await findScopedOrThrow<any>(prisma.ticket, id, ownershipFilter, 'Ticket');

    const ticket = await prisma.ticket.update({
      where: { id },
      data: {
        status: 'Open',
        resolvedAt: null,
        closedAt: null,
        lastActivityAt: new Date()
      }
    });

    await prisma.ticketActivity.create({
      data: {
        ticketId: id,
        action: 'Ticket Reopened',
        oldValue: existingTicket.status,
        newValue: 'Open'
      }
    });

    return ticket;
  });

  addNote = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const { content } = req.body;
    if (typeof content !== 'string' || !content.trim()) {
      throw { status: 400, message: 'Note content is required' };
    }
    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    await findScopedOrThrow(prisma.ticket, id, ownershipFilter, 'Ticket');
    const authorId = (req as any).user?.id || null;

    const note = await prisma.ticketNote.create({
      data: {
        ticketId: id,
        content: content.trim(),
        userId: authorId
      },
      include: {
        author: { select: SAFE_USER_SELECT }
      }
    });

    await prisma.ticket.update({
      where: { id },
      data: {
        lastActivityAt: new Date()
      }
    });

    await prisma.ticketActivity.create({
      data: {
        ticketId: id,
        action: 'Internal Note Added'
      }
    });

    return note;
  });

  duplicate = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    const existing = await findScopedOrThrow<any>(prisma.ticket, id, ownershipFilter, 'Ticket');
    const nextNumber = await getAndIncrementNextNumber('ticket');
    const { id: _, ticketNumber: __, createdAt: ___, updatedAt: ____, resolvedAt: _____, closedAt: ______, ...dataToCopy } = existing;

    const duplicated = await prisma.ticket.create({
      data: {
        ...dataToCopy,
        ticketNumber: nextNumber,
        status: 'Open',
        lastActivityAt: new Date(),
        ticketActivities: {
          create: {
            action: 'Ticket Created (Duplicated)'
          }
        }
      }
    });

    return duplicated;
  });

  sendMessage = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    await findScopedOrThrow(prisma.ticket, id, ownershipFilter, 'Ticket');

    const { content, isCustomer } = req.body || {};
    if (typeof content !== 'string' || !content.trim()) {
      throw { status: 400, message: 'Message content is required' };
    }
    const authorId = isCustomer ? null : ((req as any).user?.id || null);

    const message = await prisma.ticketMessage.create({
      data: {
        ticketId: id,
        content: content.trim(),
        isCustomer: !!isCustomer,
        userId: authorId
      },
      include: {
        author: { select: SAFE_USER_SELECT }
      }
    });

    await prisma.ticket.update({
      where: { id },
      data: {
        lastActivityAt: new Date()
      }
    });

    await prisma.ticketActivity.create({
      data: {
        ticketId: id,
        action: isCustomer ? 'Customer Replied' : 'Agent Replied'
      }
    });

    return message;
  });

  getDashboardStats = this.handleRequest(async (req: Request) => {
    const { dateRange, priority, status, department } = req.query;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    const where: any = { ...ownershipFilter };
    if (priority && priority !== 'all') where.priority = priority;
    if (status && status !== 'all') where.status = status;
    if (department && department !== 'all') where.department = department;

    if (dateRange && dateRange !== 'all') {
      const now = new Date();
      if (dateRange === 'today') {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        where.createdAt = { gte: start };
      } else if (dateRange === 'week') {
        const start = new Date();
        start.setDate(now.getDate() - 7);
        where.createdAt = { gte: start };
      } else if (dateRange === 'month') {
        const start = new Date();
        start.setMonth(now.getMonth() - 1);
        where.createdAt = { gte: start };
      } else if (dateRange === 'this_year') {
        const start = new Date(now.getFullYear(), 0, 1);
        where.createdAt = { gte: start };
      }
    }

    const [
      statuses,
      priorities,
      departments,
      unassignedCount,
      resolvedTodayCount,
      totalTicketsCount,
      overdueTicketsList
    ] = await Promise.all([
      prisma.ticket.groupBy({
        where,
        by: ['status'],
        _count: true
      }),
      prisma.ticket.groupBy({
        where,
        by: ['priority'],
        _count: true
      }),
      prisma.ticket.groupBy({
        where,
        by: ['department'],
        _count: true
      }),
      prisma.ticket.count({
        where: { ...where, assignedUserId: null }
      }),
      prisma.ticket.count({
        where: { 
          ...where,
          status: { in: ['Solved', 'Closed'] },
          updatedAt: { gte: today }
        }
      }),
      prisma.ticket.count({ where }),
      prisma.ticket.findMany({
        where: {
          ...where,
          status: { notIn: ['Solved', 'Closed'] },
          createdAt: { lt: yesterday }
        },
        include: { assignedUser: { select: SAFE_USER_SELECT } },
        take: 5,
        orderBy: { createdAt: 'asc' }
      })
    ]);

    const unassignedTickets = await prisma.ticket.findMany({
      where: composeScopedWhere(where, { assignedUserId: null }),
      take: 5,
      orderBy: { createdAt: 'desc' }
    });

    return {
      stats: {
        statusDistribution: statuses,
        priorityDistribution: priorities,
        departmentDistribution: departments,
        unassignedCount,
        resolvedToday: resolvedTodayCount,
        totalTickets: totalTicketsCount,
        openTickets: statuses.find(s => s.status === 'Open')?._count || 0,
        inProgressTickets: statuses.find(s => s.status === 'In Progress')?._count || 0,
        overdueCount: await prisma.ticket.count({
          where: {
            ...where,
            status: { notIn: ['Solved', 'Closed'] },
            createdAt: { lt: yesterday }
          }
        })
      },
      overdueTickets: overdueTicketsList,
      unassignedTickets
    };
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'tickets');
    await findScopedOrThrow(prisma.ticket, id, ownershipFilter, 'Ticket');
    return await prisma.ticket.delete({
      where: { id }
    });
  });
}
