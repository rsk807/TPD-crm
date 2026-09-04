import { Router } from 'express';
import { TodoGroupsController } from './todo-groups.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new TodoGroupsController();

router.get('/', checkAnyPermission(['todo-group.view', 'todo.view']), controller.getAll);
router.get('/:id', checkAnyPermission(['todo-group.view', 'todo.view']), controller.getById);
router.post('/', checkPermissions(['todo-group.create']), controller.create);
router.put('/:id', checkAnyPermission(['todo-group.update', 'todo-group.manage']), controller.update);
router.delete('/:id', checkPermissions(['todo-group.delete']), controller.delete);

export default router;
