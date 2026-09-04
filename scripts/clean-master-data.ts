import prisma from '../backend/src/prisma/index.js';
import { PERMISSION_NAMES, PERMISSIONS } from '../backend/src/permissions/index.js';

async function cleanMasterData() {
  console.log('Cleaning up Roles and Locations master data in PostgreSQL...');

  // 1. Ensure all permissions exist in DB
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { name: p.name },
      update: { description: p.description, module: p.module },
      create: { name: p.name, description: p.description, module: p.module }
    });
  }

  // 2. Define Canonical Enterprise Locations
  const canonicalLocations = [
    { name: 'Pune Office', address: 'E-Square Complex, Subhash Nagar, Pune', isActive: true },
    { name: 'Mumbai Office', address: 'Bandra Kurla Complex, Mumbai', isActive: true },
    { name: 'Bangalore Office', address: 'Indiranagar Tech Hub, Bangalore', isActive: true },
    { name: 'Delhi Branch', address: 'Connaught Place, New Delhi', isActive: true },
    { name: 'Hyderabad Office', address: 'HITEC City, Madhapur, Hyderabad', isActive: true },
    { name: 'TechDenLab HQ', address: 'Innovation Boulevard, Cyber Park', isActive: true },
    { name: 'Remote', address: 'Virtual Workspace', isActive: true },
    { name: 'Work From Home', address: 'Distributed Employee Station', isActive: true },
    { name: 'Client Site', address: 'On-site Client Deployment', isActive: true }
  ];

  // Upsert canonical locations
  const locationMap: Record<string, string> = {};
  for (const loc of canonicalLocations) {
    const existing = await prisma.location.findFirst({ where: { name: loc.name } });
    if (existing) {
      locationMap[loc.name] = existing.id;
    } else {
      const created = await prisma.location.create({ data: loc });
      locationMap[loc.name] = created.id;
    }
  }

  // Remap users currently on demo locations (Kosamba Factory, 123 Main St, etc.) to Pune Office / Remote
  const defaultLocId = locationMap['Pune Office'] || locationMap['Remote'];
  const demoLocations = await prisma.location.findMany({
    where: { name: { in: ['Kosamba Factory', 'Head Office', 'Remote Office'] } }
  });
  for (const dl of demoLocations) {
    await prisma.user.updateMany({
      where: { locationId: dl.id },
      data: { locationId: defaultLocId }
    });
    await prisma.location.delete({ where: { id: dl.id } });
    console.log(`Deleted demo location: ${dl.name}`);
  }

  // 3. Define Canonical Enterprise Roles & their permissions
  const canonicalRoles: Array<{ name: string; description: string; permissions: string[] }> = [
    {
      name: 'Super Admin',
      description: 'Full control over every module, plus user activity monitoring',
      permissions: PERMISSION_NAMES
    },
    {
      name: 'Admin',
      description: 'Runs day-to-day business: all modules, user creation and role assignments',
      permissions: PERMISSION_NAMES.filter(n => !['role.manage', 'permission.view', 'permission.manage', 'settings.manage', 'audit.view'].includes(n))
    },
    {
      name: 'Sales Manager',
      description: 'Manage sales team, leads, pipeline stages, quotations, and sales reports',
      permissions: [
        'dashboard.view', 'sales.dashboard.view',
        'lead.view', 'lead.create', 'lead.update', 'lead.delete', 'lead.manage', 'lead.assign', 'lead.convert',
        'quotation.view', 'quotation.create', 'quotation.update', 'quotation.delete', 'quotation.manage',
        'order.view', 'order.create', 'order.update', 'order.delete', 'order.manage',
        'invoice.view', 'invoice.create', 'invoice.update', 'invoice.delete', 'invoice.manage',
        'payment.view', 'payment.create', 'payment.update', 'payment.delete', 'payment.manage',
        'customer.view', 'customer.create', 'customer.update', 'customer.manage',
        'contact.view', 'contact.create', 'contact.update', 'contact.manage',
        'reports.sales', 'reports.finance'
      ]
    },
    {
      name: 'Sales Executive',
      description: 'Handle individual leads, quotations, and client touchpoints',
      permissions: [
        'dashboard.view', 'sales.dashboard.view',
        'lead.view', 'lead.create', 'lead.update', 'lead.convert',
        'quotation.view', 'quotation.create', 'quotation.update',
        'order.view', 'order.create',
        'customer.view', 'customer.create', 'customer.update',
        'contact.view', 'contact.create', 'contact.update',
        'reports.sales'
      ]
    },
    {
      name: 'Finance Manager',
      description: 'Expenses, ledger, approvals, invoices, and financial reporting',
      permissions: [
        'dashboard.view', 'finance.view', 'finance.manage',
        'expense.view', 'expense.create', 'expense.update', 'expense.delete', 'expense.approve',
        'ledger.view', 'ledger.create',
        'categories.view', 'categories.manage',
        'invoice.view', 'invoice.create', 'invoice.update', 'invoice.manage',
        'payment.view', 'payment.create', 'payment.update', 'payment.manage',
        'reports.finance', 'reports.sales', 'reports.purchase'
      ]
    },
    {
      name: 'Purchase Manager',
      description: 'Vendors, purchase orders, goods receipts, and vendor bills',
      permissions: [
        'dashboard.view', 'purchase.dashboard.view',
        'vendor.view', 'vendor.create', 'vendor.update', 'vendor.delete', 'vendor.manage',
        'purchase_order.view', 'purchase_order.create', 'purchase_order.update', 'purchase_order.delete', 'purchase_order.manage',
        'bill.view', 'bill.create', 'bill.update', 'bill.delete', 'bill.manage',
        'product.view', 'stock.view', 'stock.manage',
        'reports.purchase', 'reports.stock'
      ]
    },
    {
      name: 'Support Lead',
      description: 'Manage support queues, category assignments, and customer tickets',
      permissions: [
        'dashboard.view', 'support.dashboard.view',
        'ticket.view', 'ticket.create', 'ticket.update', 'ticket.delete', 'ticket.manage', 'ticket.assign',
        'support_category.view', 'support_category.manage',
        'customer.view', 'contact.view'
      ]
    },
    {
      name: 'Support Executive',
      description: 'Handle customer support tickets and client inquiries',
      permissions: [
        'dashboard.view', 'support.dashboard.view',
        'ticket.view', 'ticket.create', 'ticket.update',
        'customer.view', 'contact.view'
      ]
    },
    {
      name: 'Accounts Manager',
      description: 'Invoicing, payment processing, customer ledgers and receivables',
      permissions: [
        'dashboard.view', 'finance.view',
        'invoice.view', 'invoice.create', 'invoice.update', 'invoice.manage',
        'payment.view', 'payment.create', 'payment.update', 'payment.manage',
        'customer.view', 'reports.finance', 'reports.sales'
      ]
    },
    {
      name: 'Employee',
      description: 'Standard employee access: personal dashboard, assigned todos, and calendar meetings',
      permissions: [
        'dashboard.view', 'crm.dashboard.view',
        'todo.view', 'todo.create', 'todo.update',
        'contact.view'
      ]
    }
  ];

  const allDbPerms = await prisma.permission.findMany();
  const permMap = new Map(allDbPerms.map(p => [p.name, p.id]));

  const canonicalRoleMap: Record<string, string> = {};

  for (const cr of canonicalRoles) {
    let role = await prisma.role.findFirst({ where: { name: cr.name } });
    if (!role) {
      role = await prisma.role.create({
        data: {
          name: cr.name,
          description: cr.description
        }
      });
    } else {
      await prisma.role.update({
        where: { id: role.id },
        data: { description: cr.description }
      });
    }

    canonicalRoleMap[cr.name.toLowerCase()] = role.id;

    // Link RolePermissions
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    const permIds = cr.permissions.map(pName => permMap.get(pName)).filter(Boolean) as string[];
    if (permIds.length > 0) {
      await prisma.rolePermission.createMany({
        data: permIds.map(pId => ({ roleId: role!.id, permissionId: pId }))
      });
    }
  }

  // 4. Remap users from legacy lowercase/demo roles to canonical roles
  const legacyRoleNames = ['super admin', 'admin', 'sales', 'purchase', 'finance', 'support', 'common_user', 'demo', 'Purchase Officer'];
  const legacyRoles = await prisma.role.findMany({
    where: { name: { in: legacyRoleNames } },
    include: { users: true }
  });

  for (const lr of legacyRoles) {
    let targetName = 'Employee';
    const lower = lr.name.toLowerCase();
    if (lower === 'super admin') targetName = 'Super Admin';
    else if (lower === 'admin') targetName = 'Admin';
    else if (lower === 'sales') targetName = 'Sales Executive';
    else if (lower === 'purchase' || lower === 'purchase officer') targetName = 'Purchase Manager';
    else if (lower === 'finance') targetName = 'Finance Manager';
    else if (lower === 'support') targetName = 'Support Executive';
    else if (lower === 'common_user') targetName = 'Employee';
    else if (lower === 'demo') targetName = 'Employee';

    const targetRoleId = canonicalRoleMap[targetName.toLowerCase()];
    if (targetRoleId && lr.id !== targetRoleId) {
      // Connect users to target role
      for (const u of lr.users) {
        await prisma.user.update({
          where: { id: u.id },
          data: {
            roles: {
              connect: [{ id: targetRoleId }]
            }
          }
        });
      }
      // Delete role permissions and role
      await prisma.rolePermission.deleteMany({ where: { roleId: lr.id } });
      await prisma.role.delete({ where: { id: lr.id } });
      console.log(`Migrated users and deleted legacy role: ${lr.name} -> ${targetName}`);
    }
  }

  // 5. Update system settings default timezone to Asia/Kolkata
  await prisma.setting.upsert({
    where: { key: 'timezone' },
    update: { value: 'Asia/Kolkata', group: 'general' },
    create: { key: 'timezone', value: 'Asia/Kolkata', group: 'general' }
  });

  console.log('Master data cleanup successfully completed.');
}

cleanMasterData()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
