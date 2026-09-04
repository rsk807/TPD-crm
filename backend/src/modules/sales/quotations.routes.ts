import { Router } from 'express';
import { QuotationsController } from './quotations.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new QuotationsController();

router.get('/', checkPermissions(['quotation.view']), controller.getAll);
router.get('/:id', checkPermissions(['quotation.view']), controller.getById);
router.post('/', checkPermissions(['quotation.create']), controller.create);
router.put('/:id', checkAnyPermission(['quotation.update', 'quotation.manage']), controller.update);
router.delete('/:id', checkPermissions(['quotation.delete']), controller.delete);
router.post('/:id/duplicate', checkPermissions(['quotation.create']), controller.duplicate);
router.post('/:id/convert-to-order', checkPermissions(['order.create']), controller.convertToOrder);

export default router;
