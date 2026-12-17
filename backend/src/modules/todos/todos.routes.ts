import { Router } from 'express';
import { TodosController } from './todos.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new TodosController();

router.get('/', checkPermissions(['todo.view']), controller.getAll);
router.get('/:id', checkPermissions(['todo.view']), controller.getById);
router.post('/', checkPermissions(['todo.create']), controller.create);
router.put('/:id', checkAnyPermission(['todo.update', 'todo.manage']), controller.update);
router.delete('/:id', checkPermissions(['todo.delete']), controller.delete);

export default router;
