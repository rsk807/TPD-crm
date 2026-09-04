import { Router } from 'express';
import { UsersController } from './users.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new UsersController();

router.get('/', checkPermissions(['user.view']), controller.getAll);
router.post('/', checkPermissions(['user.create']), controller.create);
router.get('/:id', checkPermissions(['user.view']), controller.getById);
router.put('/:id', checkAnyPermission(['user.update', 'user.manage']), controller.update);
router.delete('/:id', checkPermissions(['user.delete']), controller.delete);

export default router;
