import { Router } from 'express';
import { TicketsController } from './tickets.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new TicketsController();

const canView = checkAnyPermission(['ticket.view', 'ticket.manage']);
const canEdit = checkAnyPermission(['ticket.update', 'ticket.manage']);

router.get('/', canView, controller.getAll);
router.get('/stats', canView, controller.getDashboardStats);
router.post('/seed', checkPermissions(['ticket.manage']), controller.seed);
router.get('/:id', canView, controller.getById);
router.post('/', checkPermissions(['ticket.create']), controller.create);
router.put('/:id', canEdit, controller.update);
router.patch('/:id/status', canEdit, controller.updateStatus);
router.patch('/:id/priority', canEdit, controller.updatePriority);
router.patch('/:id/assign', checkAnyPermission(['ticket.assign', 'ticket.manage']), controller.updateAssignee);
router.post('/:id/reopen', canEdit, controller.reopen);
router.post('/:id/notes', canEdit, controller.addNote);
router.post('/:id/messages', canEdit, controller.sendMessage);
router.post('/:id/duplicate', checkPermissions(['ticket.create']), controller.duplicate);
router.delete('/:id', checkPermissions(['ticket.delete']), controller.delete);

export default router;
