import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getOwnershipFilter } from '../../utils/auth-helper.js';
import { isSuperRole } from '../../permissions/index.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export class CRMController extends BaseController {
  /**
   * Everything the CRM dashboard renders. Scoped to what the caller is assigned,
   * so a sales rep sees their own book and a Super Admin sees the whole company.
   */
  getDashboardStats = this.handleRequest(async (req: Request) => {
    const scope = await getOwnershipFilter(req, 'customers');
    const contactScope = await getOwnershipFilter(req, 'contacts');

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const yearAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const staleBefore = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const user = (req as any).user;
    const isSuper = isSuperRole(user?.roles || []);
    const isGlobalAdmin = isSuper || (user?.roles || []).some((r: string) => r.toLowerCase().includes('admin'));

    const followUpScope: any = isGlobalAdmin ? {} : {
      OR: [
        { assignedTo: user.id },
        { createdBy: user.id },
        { lead: { assignedUserId: user.id } }
      ]
    };

    const [
      totalCustomers,
      newThisMonth,
      activeCustomers,
      inactiveCustomers,
      totalContacts,
      growthRows,
      sourceRows,
      recentCustomers,
      staleCustomers,
      upcomingFollowUps,
      todayFollowUpsCount,
      overdueFollowUpsCount,
      upcomingLeadFollowUps,
    ] = await Promise.all([
      prisma.customer.count({ where: scope }),
      prisma.customer.count({ where: { ...scope, createdAt: { gte: startOfMonth } } }),
      prisma.customer.count({ where: { ...scope, status: 'Active' } }),
      prisma.customer.count({ where: { ...scope, status: 'Inactive' } }),
      prisma.contact.count({ where: contactScope }),

      prisma.customer.findMany({
        where: { ...scope, createdAt: { gte: yearAgo } },
        select: { createdAt: true },
      }),
      prisma.customer.groupBy({
        by: ['source'],
        where: scope,
        _count: { _all: true, source: true },
        orderBy: { _count: { source: 'desc' } },
      }),

      prisma.customer.findMany({
        where: scope,
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true, name: true, email: true, status: true, source: true, createdAt: true,
          assignedUser: { select: { firstName: true, lastName: true } },
        },
      }),
      prisma.customer.findMany({
        where: { ...scope, updatedAt: { lt: staleBefore } },
        orderBy: { updatedAt: 'asc' },
        take: 6,
        select: { id: true, name: true, email: true, phone: true, updatedAt: true },
      }),
      prisma.customer.findMany({
        where: { ...scope, nextFollowUp: { gte: now } },
        orderBy: { nextFollowUp: 'asc' },
        take: 6,
        select: { id: true, name: true, email: true, nextFollowUp: true },
      }),
      prisma.followUp.count({
        where: {
          ...followUpScope,
          status: 'PENDING',
          scheduledAt: { gte: startOfToday, lte: endOfToday }
        }
      }),
      prisma.followUp.count({
        where: {
          ...followUpScope,
          status: 'PENDING',
          scheduledAt: { lt: startOfToday }
        }
      }),
      prisma.followUp.findMany({
        where: {
          ...followUpScope,
          status: 'PENDING',
          scheduledAt: { gte: now }
        },
        orderBy: { scheduledAt: 'asc' },
        take: 6,
        include: {
          lead: { select: { id: true, title: true, companyName: true, contactPerson: true } },
          assignee: { select: { id: true, firstName: true, lastName: true } }
        }
      })
    ]);

    // Bucket the last 12 months client-side — cheaper than 12 round trips.
    const buckets = new Map<string, number>();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.set(`${d.getFullYear()}-${d.getMonth()}`, 0);
    }
    for (const row of growthRows) {
      const key = `${row.createdAt.getFullYear()}-${row.createdAt.getMonth()}`;
      if (buckets.has(key)) buckets.set(key, buckets.get(key)! + 1);
    }
    const customerGrowth = [...buckets.entries()].map(([key, count]) => {
      const [, month] = key.split('-').map(Number);
      return { month: MONTHS[month], count };
    });

    return {
      stats: {
        totalCustomers,
        newThisMonth,
        activeCustomers,
        inactiveCustomers,
        totalContacts,
        todayFollowUps: todayFollowUpsCount,
        overdueFollowUps: overdueFollowUpsCount,
        noActivityCount: await prisma.customer.count({ where: { ...scope, updatedAt: { lt: staleBefore } } }),
      },
      customerGrowth,
      sources: sourceRows.map(r => ({ name: r.source || 'Unknown', value: r._count._all })),
      recentCustomers,
      staleCustomers,
      upcomingFollowUps,
      upcomingLeadFollowUps,
    };
  });
}
