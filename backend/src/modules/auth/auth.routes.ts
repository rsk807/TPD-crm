import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { PasswordResetController } from './password-reset.controller.js';
import { validate } from '../../middleware/validate.middleware.js';
import { loginSchema } from '../../validators/auth.validator.js';
import { authMiddleware } from '../../middleware/auth.middleware.js';

import { authRateLimiter } from '../../middleware/security.middleware.js';

const router = Router();
const controller = new AuthController();
const resetController = new PasswordResetController();

router.post('/login', authRateLimiter, validate(loginSchema), controller.login);
router.get('/invitation/:token', authRateLimiter, controller.getInvitationDetails);
router.post('/accept-invitation', authRateLimiter, controller.acceptInvitation);
router.post('/logout', authMiddleware, controller.logout);
router.get('/me', authMiddleware, controller.getMe);
router.put('/profile', authMiddleware, controller.updateProfile);
router.put('/change-password', authRateLimiter, authMiddleware, controller.changePassword);
router.post('/upload-avatar', authMiddleware, controller.uploadAvatar);

// Password Reset Workflow Endpoints
router.post('/request-password-reset', authRateLimiter, resetController.requestReset);
router.get('/password-reset-requests', authMiddleware, resetController.listRequests);
router.post('/password-reset-requests/:id/approve', authMiddleware, resetController.approveReset);
router.post('/password-reset-requests/:id/reject', authMiddleware, resetController.rejectReset);

// Notifications Endpoints
router.get('/notifications', authMiddleware, resetController.getNotifications);
router.get('/notifications/unread-count', authMiddleware, resetController.getUnreadCount);
router.patch('/notifications/:id', authMiddleware, resetController.updateNotification);
router.post('/notifications/mark-all-read', authMiddleware, resetController.markAllRead);

export default router;
