import { Router } from 'express';
import { DashboardController } from './dashboard.controller.js';
import { checkPermissions } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new DashboardController();

router.get('/stats', checkPermissions(['dashboard.view']), controller.getStats);

export default router;
