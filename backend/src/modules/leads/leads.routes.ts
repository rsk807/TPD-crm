import { Router } from 'express';
import { LeadsController } from './leads.controller.js';
import { FollowUpsController } from './follow-ups.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new LeadsController();
const followUpsController = new FollowUpsController();

router.get('/', checkPermissions(['lead.view']), controller.getAll);
router.get('/debug-routes', (req, res) => {
  res.json({
    success: true,
    importRoute: true,
    controllerLoaded: typeof controller.importLeads === 'function',
    routes: [
      'GET /',
      'GET /debug-routes',
      'POST /import',
      'POST /bulk-assign',
      'POST /bulk-delete',
      'POST /bulk-status',
      'GET /:leadId/follow-ups',
      'POST /:leadId/follow-ups',
      'PUT /:leadId/follow-ups/:id',
      'PATCH /:leadId/follow-ups/:id/complete',
      'PATCH /:leadId/follow-ups/:id/cancel',
      'GET /:id',
      'POST /',
      'PUT /:id',
      'PATCH /:id/stage',
      'POST /:id/convert',
      'DELETE /:id'
    ]
  });
});
router.post('/import', checkPermissions(['lead.create']), controller.importLeads);
router.post('/bulk-assign', checkAnyPermission(['lead.assign', 'lead.update', 'lead.manage']), controller.bulkAssign);
router.post('/bulk-delete', checkPermissions(['lead.delete']), controller.bulkDelete);
router.post('/bulk-status', checkAnyPermission(['lead.update', 'lead.manage']), controller.bulkStatus);

// Lead Follow-Ups routes
router.get('/:leadId/follow-ups', checkPermissions(['lead.view']), followUpsController.getByLeadId);
router.post('/:leadId/follow-ups', checkAnyPermission(['lead.update', 'lead.create', 'lead.manage']), followUpsController.create);
router.put('/:leadId/follow-ups/:id', checkAnyPermission(['lead.update', 'lead.manage']), followUpsController.update);
router.patch('/:leadId/follow-ups/:id/complete', checkAnyPermission(['lead.update', 'lead.manage']), followUpsController.markComplete);
router.patch('/:leadId/follow-ups/:id/cancel', checkAnyPermission(['lead.update', 'lead.manage']), followUpsController.cancel);

router.get('/:id', checkPermissions(['lead.view']), controller.getById);
router.post('/', checkPermissions(['lead.create']), controller.create);
router.put('/:id', checkAnyPermission(['lead.update', 'lead.manage']), controller.update);
router.patch('/:id/stage', checkAnyPermission(['lead.update', 'lead.manage']), controller.updateStage);
router.post('/:id/convert', checkAnyPermission(['lead.update', 'lead.manage']), controller.convert);
router.delete('/:id', checkPermissions(['lead.delete']), controller.delete);

export default router;
