import { Router } from 'express';
import { RoleController } from './roles.controller.js';
import { checkPermissions } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new RoleController();

router.get('/', checkPermissions(['role.view']), controller.getAll);
router.get('/:id', checkPermissions(['role.view']), controller.getById);
router.post('/', checkPermissions(['role.manage']), controller.create);
router.put('/:id', checkPermissions(['role.manage']), controller.update);
router.delete('/:id', checkPermissions(['role.manage']), controller.delete);
router.post('/:id/permissions', checkPermissions(['role.manage']), controller.updatePermissions);

export default router;
