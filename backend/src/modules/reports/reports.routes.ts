import { Router } from 'express';
import * as reportsController from './reports.controller.js';
import { checkPermissions } from '../../middleware/auth.middleware.js';

const router = Router();

router.get('/sales', checkPermissions(['reports.sales']), reportsController.getSalesReport);
router.get('/purchase', checkPermissions(['reports.purchase']), reportsController.getPurchaseReport);
router.get('/stock', checkPermissions(['reports.stock']), reportsController.getStockReport);
router.get('/finance', checkPermissions(['reports.finance']), reportsController.getFinanceReport);
router.get('/efficiency', checkPermissions(['reports.sales']), reportsController.getCRMEfficiencyReport);

export default router;
