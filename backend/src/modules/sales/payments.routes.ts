import { Router } from 'express';
import { PaymentsController } from './payments.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new PaymentsController();

router.get('/', checkPermissions(['payment.view']), controller.getAll);
router.get('/stats', checkPermissions(['payment.view']), controller.getStats);
router.get('/export', checkPermissions(['payment.view']), controller.export);
router.get('/:id', checkPermissions(['payment.view']), controller.getById);
router.post('/', checkPermissions(['payment.create']), controller.create);
router.post('/:id/refund', checkAnyPermission(['payment.manage', 'payment.update']), controller.refund);
router.delete('/:id', checkPermissions(['payment.delete']), controller.delete);

export default router;
