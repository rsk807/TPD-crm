import { Router } from 'express';
import { InvoicesController } from './invoices.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new InvoicesController();

router.get('/', checkPermissions(['invoice.view']), controller.getAll);
router.get('/:id', checkPermissions(['invoice.view']), controller.getById);
router.post('/', checkPermissions(['invoice.create']), controller.create);
router.put('/:id', checkAnyPermission(['invoice.update', 'invoice.manage']), controller.update);
router.delete('/:id', checkPermissions(['invoice.delete']), controller.delete);
router.post('/:id/payment', checkPermissions(['payment.create']), controller.recordPayment);
router.post('/:id/void', checkAnyPermission(['invoice.manage', 'invoice.delete']), controller.voidInvoice);
router.post('/:id/duplicate', checkPermissions(['invoice.create']), controller.duplicate);
router.post('/from-order/:id', checkPermissions(['invoice.create']), controller.createFromOrder);

export default router;
