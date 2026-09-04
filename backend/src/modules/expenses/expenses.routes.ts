import { Router } from 'express';
import { ExpenseController } from './expenses.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new ExpenseController();

router.get('/', checkPermissions(['expense.view']), controller.getAll);
router.get('/:id', checkPermissions(['expense.view']), controller.getById);
router.post('/', checkPermissions(['expense.create']), controller.create);
router.put('/:id', checkAnyPermission(['expense.update', 'expense.create']), controller.update);
router.delete('/:id', checkPermissions(['expense.delete']), controller.delete);
router.post('/:id/approve', checkPermissions(['expense.approve']), controller.approve);
router.post('/:id/reject', checkPermissions(['expense.approve']), controller.reject);

export default router;
