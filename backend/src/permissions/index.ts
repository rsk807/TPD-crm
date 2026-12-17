/**
 * Single source of truth for the permission catalog and the default role presets.
 * Seed, route guards and the Permissions admin page all derive from this list.
 *
 * Naming convention: <entity>.<action>, lowercase, dot notation.
 * Actions: view | create | update | delete | manage | approve | assign
 */

type PermissionDef = { name: string; module: string; description: string };

const crud = (
  entity: string,
  module: string,
  label: string,
  actions: string[] = ['view', 'create', 'update', 'delete']
): PermissionDef[] =>
  actions.map(action => ({
    name: `${entity}.${action}`,
    module,
    description: `${action[0].toUpperCase()}${action.slice(1)} ${label}`,
  }));

export const PERMISSIONS: PermissionDef[] = [
  { name: 'dashboard.view', module: 'dashboard', description: 'View the main dashboard' },

  // CRM
  { name: 'crm.dashboard.view', module: 'crm', description: 'View the CRM dashboard' },
  ...crud('user', 'crm', 'users', ['view', 'create', 'update', 'delete', 'manage']),
  ...crud('department', 'crm', 'departments', ['view', 'create', 'update', 'delete', 'manage']),
  ...crud('customer', 'crm', 'customers', ['view', 'create', 'update', 'delete', 'manage']),
  { name: 'customer.view.all', module: 'crm', description: 'View all customers across team' },
  { name: 'customer.view.assigned', module: 'crm', description: 'View only assigned customers' },
  ...crud('contact', 'crm', 'contacts', ['view', 'create', 'update', 'delete', 'manage']),
  { name: 'contact.view.all', module: 'crm', description: 'View all contacts across team' },
  { name: 'contact.view.assigned', module: 'crm', description: 'View only assigned contacts' },
  ...crud('meeting', 'crm', 'meetings', ['view', 'create', 'update', 'manage']),
  ...crud('todo', 'crm', 'todos', ['view', 'create', 'update', 'delete', 'manage']),
  { name: 'todo.view.all', module: 'crm', description: 'View all team tasks' },
  { name: 'todo.view.assigned', module: 'crm', description: 'View only assigned or created tasks' },
  ...crud('todo-group', 'crm', 'todo groups', ['view', 'create', 'update', 'delete', 'manage']),

  // Sales
  { name: 'sales.dashboard.view', module: 'sales', description: 'View the sales dashboard' },
  ...crud('lead', 'sales', 'leads', ['view', 'create', 'update', 'delete', 'manage', 'assign']),
  { name: 'lead.view.all', module: 'sales', description: 'View all leads across team' },
  { name: 'lead.view.assigned', module: 'sales', description: 'View only assigned leads' },
  { name: 'lead.view.created', module: 'sales', description: 'View leads created by self' },
  { name: 'lead.assign.all', module: 'sales', description: 'Reassign any lead across team' },
  { name: 'lead.convert', module: 'sales', description: 'Convert a lead into a customer' },
  ...crud('quotation', 'sales', 'quotations', ['view', 'create', 'update', 'delete', 'manage']),
  { name: 'quotation.view.all', module: 'sales', description: 'View all quotations across team' },
  ...crud('order', 'sales', 'sales orders', ['view', 'create', 'update', 'delete', 'manage']),
  { name: 'order.view.all', module: 'sales', description: 'View all sales orders across team' },
  ...crud('invoice', 'sales', 'invoices', ['view', 'create', 'update', 'delete', 'manage']),
  { name: 'invoice.view.all', module: 'sales', description: 'View all invoices across team' },
  ...crud('payment', 'sales', 'payments', ['view', 'create', 'update', 'delete', 'manage']),

  // Purchase
  { name: 'purchase.dashboard.view', module: 'purchase', description: 'View the purchase dashboard' },
  ...crud('vendor', 'purchase', 'vendors', ['view', 'create', 'update', 'delete', 'manage']),
  ...crud('purchase_order', 'purchase', 'purchase orders', ['view', 'create', 'update', 'delete', 'manage']),
  ...crud('bill', 'purchase', 'vendor bills', ['view', 'create', 'update', 'delete', 'manage']),

  // Inventory
  ...crud('product', 'inventory', 'products', ['view', 'create', 'update', 'delete', 'manage']),
  { name: 'stock.view', module: 'inventory', description: 'View stock levels and movements' },
  { name: 'stock.manage', module: 'inventory', description: 'Adjust stock and manage warehouses' },

  // Support
  { name: 'support.dashboard.view', module: 'support', description: 'View the support dashboard' },
  ...crud('ticket', 'support', 'tickets', ['view', 'create', 'update', 'delete', 'manage', 'assign']),
  { name: 'ticket.view.all', module: 'support', description: 'View all support tickets across team' },
  { name: 'ticket.view.assigned', module: 'support', description: 'View only assigned support tickets' },
  { name: 'support_category.view', module: 'support', description: 'View support categories' },
  { name: 'support_category.manage', module: 'support', description: 'Manage support categories' },

  // Finance
  { name: 'finance.view', module: 'finance', description: 'View the finance dashboard' },
  { name: 'finance.manage', module: 'finance', description: 'Manage finance settings' },
  ...crud('expense', 'finance', 'expenses', ['view', 'create', 'update', 'delete', 'approve']),
  { name: 'ledger.view', module: 'finance', description: 'View the ledger' },
  { name: 'ledger.create', module: 'finance', description: 'Create ledger entries' },
  { name: 'categories.view', module: 'finance', description: 'View expense categories' },
  { name: 'categories.manage', module: 'finance', description: 'Manage expense categories' },

  // Reports
  { name: 'reports.sales', module: 'reports', description: 'View the sales report' },
  { name: 'reports.purchase', module: 'reports', description: 'View the purchase report' },
  { name: 'reports.stock', module: 'reports', description: 'View the stock report' },
  { name: 'reports.finance', module: 'reports', description: 'View the finance report' },

  // System
  { name: 'role.view', module: 'system', description: 'View roles' },
  { name: 'role.manage', module: 'system', description: 'Create, edit and delete roles' },
  { name: 'permission.view', module: 'system', description: 'View permissions' },
  { name: 'permission.manage', module: 'system', description: 'Create, edit and delete permissions' },
  { name: 'settings.view', module: 'system', description: 'View system settings' },
  { name: 'settings.manage', module: 'system', description: 'Change system settings' },
  { name: 'audit.view', module: 'system', description: 'View the activity / audit log of all users' },
  { name: 'location.view', module: 'system', description: 'View locations' },
  { name: 'location.manage', module: 'system', description: 'Manage locations' },
];

export const PERMISSION_NAMES = PERMISSIONS.map(p => p.name);

const namesFor = (...prefixes: string[]) =>
  PERMISSION_NAMES.filter(n => prefixes.some(p => n === p || n.startsWith(`${p}.`)));

/**
 * Admin sits one level below Super Admin: it runs the business and staffs it
 * (create users, assign them roles), but it cannot rewrite the rules of the system
 * or watch everyone. Those stay with Super Admin so the audit trail has a witness
 * that the people being audited cannot edit.
 *
 * `role.view` IS granted — an Admin has to be able to pick a role when creating a user.
 */
const ADMIN_EXCLUDED = [
  'role.manage',        // cannot create roles or change what a role can do
  'permission.view',    // cannot see or touch the permission catalog
  'permission.manage',
  'settings.manage',    // can read system settings, cannot change them
  'audit.view',         // cannot read (or clear the view of) the activity log
];

// Read-only across the business modules, but never the system/security screens.
const DEMO_EXCLUDED = ['role.view', 'permission.view', 'settings.view', 'audit.view', 'user.view'];
const viewOnly = PERMISSION_NAMES.filter(
  n => (n.endsWith('.view') || n.startsWith('reports.')) && !DEMO_EXCLUDED.includes(n)
);

/**
 * Default permission sets applied on seed. Editing a role in the UI overrides these;
 * re-running the seed does NOT reset an existing role's permissions.
 */
export const ROLE_PRESETS: Record<string, { description: string; permissions: string[] }> = {
  'super admin': {
    description: 'Full control over every module, plus user activity monitoring',
    permissions: PERMISSION_NAMES,
  },
  admin: {
    description:
      'Runs the day-to-day business: every module, plus creating users and assigning them roles. ' +
      'Cannot edit the role/permission catalog or read the activity log — that stays with the Super Admin.',
    permissions: PERMISSION_NAMES.filter(n => !ADMIN_EXCLUDED.includes(n)),
  },
  demo: {
    description: 'Read-only walkthrough account — can see, cannot change anything',
    permissions: viewOnly,
  },
  sales: {
    description: 'Leads, quotations, orders, invoices and payments',
    permissions: [
      'dashboard.view',
      'sales.dashboard.view',
      ...namesFor('lead', 'quotation', 'order', 'invoice', 'payment'),
      'customer.view',
      'customer.create',
      'customer.update',
      'contact.view',
      'contact.create',
      'contact.update',
      'product.view',
      'stock.view',
      'reports.sales',
      'todo.view',
      'todo.create',
      'todo.update',
      'todo-group.view',
      'meeting.view',
      'meeting.create',
      'meeting.update',
    ],
  },
  purchase: {
    description: 'Vendors, purchase orders, bills and stock intake',
    permissions: [
      'dashboard.view',
      'purchase.dashboard.view',
      ...namesFor('vendor', 'purchase_order', 'bill'),
      'product.view',
      'stock.view',
      'stock.manage',
      'reports.purchase',
      'reports.stock',
      'todo.view',
      'todo.create',
      'todo.update',
      'todo-group.view',
      'meeting.view',
    ],
  },
  finance: {
    description: 'Expenses, ledger and financial reporting',
    permissions: [
      'dashboard.view',
      'finance.view',
      ...namesFor('expense', 'ledger', 'categories'),
      'invoice.view',
      'payment.view',
      'bill.view',
      'reports.finance',
      'reports.sales',
      'reports.purchase',
      'todo.view',
      'todo.create',
      'todo.update',
      'todo-group.view',
      'meeting.view',
    ],
  },
  support: {
    description: 'Support tickets and customer queries',
    permissions: [
      'dashboard.view',
      'support.dashboard.view',
      ...namesFor('ticket', 'support_category'),
      'customer.view',
      'contact.view',
      'todo.view',
      'todo.create',
      'todo.update',
      'todo-group.view',
      'meeting.view',
      'meeting.create',
      'meeting.update',
    ],
  },
  common_user: {
    description: 'Baseline access — own dashboard and own todos',
    permissions: ['dashboard.view', 'todo.view', 'todo.create', 'todo.update', 'todo-group.view', 'meeting.view'],
  },
};

/**
 * Roles that bypass every permission check. Compared lowercase.
 * ONLY Super Admin — "admin" is a normal role driven by its permission set
 * (see ADMIN_EXCLUDED), so what an Admin can do is visible and auditable
 * rather than hidden behind a code-level bypass.
 */
export const SUPER_ROLES = ['super admin'];

/** Roles that may never be renamed, deleted, or have their permissions edited. */
export const PROTECTED_ROLES = ['super admin', 'admin'];

/** Roles only a Super Admin is allowed to hand out. */
export const PRIVILEGED_ROLES = ['super admin', 'admin'];

/** Exact role names that grant administrative (but below Super Admin) checks. */
export const ADMIN_ROLES = ['super admin', 'superadmin', 'admin'];

export const isSuperRole = (roleNames: Array<string | { name: string }> = []) =>
  roleNames
    .map(r => (typeof r === 'string' ? r : r?.name ?? ''))
    .some(n => SUPER_ROLES.includes(n.toLowerCase().trim()));

export const isAdminRole = (roleNames: Array<string | { name: string }> = []) =>
  roleNames
    .map(r => (typeof r === 'string' ? r : r?.name ?? ''))
    .some(n => ADMIN_ROLES.includes(n.toLowerCase().trim()));
