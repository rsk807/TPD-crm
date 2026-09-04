import { Router } from 'express';
import { UserInvitationsController } from './user-invitations.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new UserInvitationsController();

router.get('/', checkPermissions(['user.view']), controller.getAll);
router.post('/', checkAnyPermission(['user.create', 'user.manage']), controller.create);
router.delete('/:id', checkAnyPermission(['user.delete', 'user.manage']), controller.delete);

export default router;
