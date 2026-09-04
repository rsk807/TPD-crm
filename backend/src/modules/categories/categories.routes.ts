import { Router } from 'express';
import { CategoryController } from './categories.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new CategoryController();

router.get('/', checkPermissions(['categories.view']), controller.getAll);
router.get('/:id', checkPermissions(['categories.view']), controller.getById);
router.post('/', checkPermissions(['categories.manage']), controller.create);
router.put('/:id', checkPermissions(['categories.manage']), controller.update);
router.delete('/:id', checkPermissions(['categories.manage']), controller.delete);

export default router;
