import { Router } from 'express';
import { checkAnyPermission, checkPermissions } from '../../middleware/auth.middleware.js';
import { MeetingsController } from './meetings.controller.js';

const router = Router();
const controller = new MeetingsController();
router.get('/', checkAnyPermission(['meeting.view', 'lead.view', 'customer.view']), controller.getAll);
router.post('/', checkAnyPermission(['meeting.create', 'lead.update', 'customer.update']), controller.create);
router.put('/:id', checkAnyPermission(['meeting.update', 'meeting.manage']), controller.update);
export default router;
