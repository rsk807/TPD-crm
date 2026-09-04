import { Router } from 'express';
import { FinanceDashboardController } from './finance.controller.js';
import { checkPermissions } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new FinanceDashboardController();

router.get('/stats', checkPermissions(['finance.view']), controller.getStats);

export default router;
