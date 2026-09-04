import { Router } from 'express';
import { PermissionController } from './permissions.controller.js';
import { checkAnyPermission, checkPermissions } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new PermissionController();

// role.manage needs to read the catalog to build the role editor.
router.get('/', checkAnyPermission(['permission.view', 'role.manage']), controller.getAll);
router.post('/', checkPermissions(['permission.manage']), controller.create);
router.put('/:id', checkPermissions(['permission.manage']), controller.update);
router.delete('/:id', checkPermissions(['permission.manage']), controller.delete);

export default router;
