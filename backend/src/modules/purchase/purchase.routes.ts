import { Router } from 'express';
import { PurchaseController } from './purchase.controller.js';
import { PurchaseOrderController } from './purchase-orders.controller.js';
import { BillsController } from './bills.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new PurchaseController();
const poController = new PurchaseOrderController();
const billsController = new BillsController();

const canSeeDashboard = checkAnyPermission(['purchase.dashboard.view', 'purchase_order.view', 'bill.view']);
const canEditPO = checkAnyPermission(['purchase_order.update', 'purchase_order.manage']);
const canEditBill = checkAnyPermission(['bill.update', 'bill.manage']);

// Dashboard
router.get('/dashboard-stats', canSeeDashboard, controller.getDashboardStats);
router.get('/spend-analytics', canSeeDashboard, controller.getSpendAnalytics);
router.get('/top-vendors', canSeeDashboard, controller.getTopVendors);
router.get('/overdue-bills', checkPermissions(['bill.view']), controller.getOverdueBills);
router.get('/pending-pos', checkPermissions(['purchase_order.view']), controller.getPendingPOs);

// Purchase Orders
router.get('/orders', checkPermissions(['purchase_order.view']), poController.getAllPOs);
router.get('/orders/:id', checkPermissions(['purchase_order.view']), poController.getPOById);
router.post('/orders', checkPermissions(['purchase_order.create']), poController.createPO);
router.put('/orders/:id', canEditPO, poController.updatePO);
router.delete('/orders/:id', checkPermissions(['purchase_order.delete']), poController.deletePO);
router.post('/orders/:id/receive', checkAnyPermission(['purchase_order.manage', 'stock.manage']), poController.receivePO);
router.post('/orders/:id/create-bill', checkPermissions(['bill.create']), poController.createBillFromPO);

// Bills
router.get('/bills', checkPermissions(['bill.view']), billsController.list);
router.get('/bills/summary', checkPermissions(['bill.view']), billsController.getSummary);
router.get('/bills/:id', checkPermissions(['bill.view']), billsController.get);
router.post('/bills', checkPermissions(['bill.create']), billsController.create);
router.put('/bills/:id', canEditBill, billsController.update);
router.delete('/bills/:id', checkPermissions(['bill.delete']), billsController.delete);
router.post('/bills/:id/payments', canEditBill, billsController.recordPayment);
router.post('/bills/:id/void', checkAnyPermission(['bill.manage', 'bill.delete']), billsController.void);

export default router;
