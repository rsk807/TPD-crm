import { Router } from 'express';
import { healthController } from '../controllers/health.controller.js';
import { authMiddleware, requireSuperAdmin } from '../middleware/auth.middleware.js';
import { auditMiddleware } from '../middleware/audit.middleware.js';

const router = Router();

console.log('Initializing API Routes...');

// Unauthenticated & Rate-Limit-Exempt Health Probes
router.get('/health', healthController.getHealth);
router.get('/health/live', healthController.getLiveness);
router.get('/health/ready', healthController.getReadiness);
router.get('/health/details', authMiddleware, requireSuperAdmin, healthController.getDetails);
router.get('/status', healthController.getLiveness);
router.get('/health-check', healthController.getHealth);


// Import module routes
import authRoutes from '../modules/auth/auth.routes.js';
import roleRoutes from '../modules/roles/roles.routes.js';
import permissionRoutes from '../modules/permissions/permissions.routes.js';
import categoryRoutes from '../modules/categories/categories.routes.js';
import expenseRoutes from '../modules/expenses/expenses.routes.js';
import ledgerRoutes from '../modules/ledger/ledger.routes.js';
import financeRoutes from '../modules/finance/finance.routes.js';
import reportsRoutes from '../modules/reports/reports.routes.js';
import systemRoutes from '../modules/system/system.routes.js';
import leadsRoutes from '../modules/leads/leads.routes.js';
import quotationRoutes from '../modules/sales/quotations.routes.js';
import invoiceRoutes from '../modules/sales/invoices.routes.js';
import ordersRoutes from '../modules/sales/orders.routes.js';
import paymentsRoutes from '../modules/sales/payments.routes.js';
import purchaseRoutes from '../modules/purchase/purchase.routes.js';
import inventoryRoutes from '../modules/inventory/inventory.routes.js';
import ticketsRoutes from '../modules/support/tickets.routes.js';
import dashboardRoutes from '../modules/dashboard/dashboard.routes.js';
import userRoutes from '../modules/users/users.routes.js';
import departmentRoutes from '../modules/departments/departments.routes.js';
import locationRoutes from '../modules/locations/locations.routes.js';
import userInvitationRoutes from '../modules/users/user-invitations.routes.js';
import crmRoutes from '../modules/system/crm.routes.js';
import todoRoutes from '../modules/todos/todos.routes.js';
import todoGroupRoutes from '../modules/todo-groups/todo-groups.routes.js';
import customerRoutes from '../modules/customers/customers.routes.js';
import contactRoutes from '../modules/contacts/contacts.routes.js';
import vendorsRoutes from '../modules/vendors/vendors.routes.js';
import meetingsRoutes from '../modules/meetings/meetings.routes.js';
import calendarRoutes from '../modules/calendar/calendar.routes.js';

router.use('/auth', authRoutes);

// Protect all following business API routes
router.use(authMiddleware);
// ...and record every state-changing call so Super Admins can monitor activity
router.use(auditMiddleware);

router.use('/roles', roleRoutes);
router.use('/users', userRoutes);
router.use('/customers', customerRoutes);
router.use('/contacts', contactRoutes);
router.use('/vendors', vendorsRoutes);
router.use('/meetings', meetingsRoutes);
router.use('/calendar', calendarRoutes);
router.use('/user-invitations', userInvitationRoutes);
router.use('/departments', departmentRoutes);
router.use('/locations', locationRoutes);
router.use('/crm', crmRoutes);
router.use('/todos', todoRoutes);
router.use('/todo-groups', todoGroupRoutes);
router.use('/permissions', permissionRoutes);
router.use('/categories', categoryRoutes);
router.use('/expenses', expenseRoutes);
router.use('/ledger', ledgerRoutes);
router.use('/finance', financeRoutes);
router.use('/reports', reportsRoutes);
router.use('/system', systemRoutes);
router.use('/leads', leadsRoutes);
router.use('/quotations', quotationRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/orders', ordersRoutes);
router.use('/payments', paymentsRoutes);

// Hierarchical /sales/* route aliases
router.use('/sales/quotations', quotationRoutes);
router.use('/sales/invoices', invoiceRoutes);
router.use('/sales/orders', ordersRoutes);
router.use('/sales/payments', paymentsRoutes);
router.use('/purchase', purchaseRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/support/tickets', ticketsRoutes);
router.use('/dashboard', dashboardRoutes);

export default router;
