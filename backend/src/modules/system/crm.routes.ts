import { Router } from 'express';
import { CRMController } from './crm.controller.js';
import { checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new CRMController();

router.get(
  '/dashboard-stats',
  checkAnyPermission(['crm.dashboard.view', 'customer.view']),
  controller.getDashboardStats
);

export default router;
