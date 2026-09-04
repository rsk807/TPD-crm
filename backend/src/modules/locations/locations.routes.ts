import { Router } from 'express';
import { LocationsController } from './locations.controller.js';
import { checkPermissions } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new LocationsController();

router.get('/', checkPermissions(['location.view']), controller.getAll);
router.post('/', checkPermissions(['location.manage']), controller.create);
router.put('/:id', checkPermissions(['location.manage']), controller.update);
router.delete('/:id', checkPermissions(['location.manage']), controller.delete);

export default router;
