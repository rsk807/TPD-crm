import { Router } from 'express';
import { CalendarController } from './calendar.controller.js';
import { checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new CalendarController();

router.get(
  '/events',
  checkAnyPermission(['dashboard.view', 'crm.dashboard.view', 'todo.view', 'lead.view']),
  controller.getEvents
);

export default router;
