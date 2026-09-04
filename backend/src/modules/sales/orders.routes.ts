import { Router } from 'express';
import { OrdersController } from './orders.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new OrdersController();

router.get('/', checkPermissions(['order.view']), controller.getAll);
router.get('/:id', checkPermissions(['order.view']), controller.getById);
router.post('/', checkPermissions(['order.create']), controller.create);
router.put('/:id', checkAnyPermission(['order.update', 'order.manage']), controller.update);
router.delete('/:id', checkPermissions(['order.delete']), controller.delete);
router.post('/:id/duplicate', checkPermissions(['order.create']), controller.duplicate);
router.post('/:id/fulfill', checkAnyPermission(['order.update', 'order.manage']), controller.fulfill);

export default router;
