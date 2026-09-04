import { Router } from 'express';
import { CustomersController } from './customers.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new CustomersController();

router.get('/', checkPermissions(['customer.view']), controller.getAll);
router.get('/:id', checkPermissions(['customer.view']), controller.getById);
router.post('/', checkPermissions(['customer.create']), controller.create);
router.put('/:id', checkAnyPermission(['customer.update', 'customer.manage']), controller.update);
router.delete('/:id', checkPermissions(['customer.delete']), controller.delete);

export default router;
