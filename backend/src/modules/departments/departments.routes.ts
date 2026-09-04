import { Router } from 'express';
import { DepartmentsController } from './departments.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new DepartmentsController();

router.get('/', checkPermissions(['department.view']), controller.getAll);
router.post('/', checkPermissions(['department.create']), controller.create);
router.put('/:id', checkAnyPermission(['department.update', 'department.manage']), controller.update);
router.delete('/:id', checkPermissions(['department.delete']), controller.delete);

export default router;
