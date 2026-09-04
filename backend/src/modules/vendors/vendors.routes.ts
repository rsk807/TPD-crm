import { Router } from 'express';
import { VendorsController } from './vendors.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new VendorsController();

router.get('/', checkPermissions(['vendor.view']), controller.list);
router.post('/', checkPermissions(['vendor.create']), controller.create);
router.post('/import', checkAnyPermission(['vendor.create', 'vendor.manage']), controller.import);
router.get('/:id', checkPermissions(['vendor.view']), controller.get);
router.put('/:id', checkAnyPermission(['vendor.update', 'vendor.manage']), controller.update);
router.delete('/:id', checkPermissions(['vendor.delete']), controller.delete);
router.patch('/:id/archive', checkAnyPermission(['vendor.update', 'vendor.manage']), controller.archive);

export default router;
