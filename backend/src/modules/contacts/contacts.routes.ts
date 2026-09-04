import { Router } from 'express';
import { ContactsController } from './contacts.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new ContactsController();

router.get('/', checkPermissions(['contact.view']), controller.getAll);
router.get('/:id', checkPermissions(['contact.view']), controller.getById);
router.post('/', checkPermissions(['contact.create']), controller.create);
router.put('/:id', checkAnyPermission(['contact.update', 'contact.manage']), controller.update);
router.delete('/:id', checkPermissions(['contact.delete']), controller.delete);

export default router;
