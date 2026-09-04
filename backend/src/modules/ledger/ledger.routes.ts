import { Router } from 'express';
import { LedgerController } from './ledger.controller.js';
import { checkPermissions } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new LedgerController();

router.get('/', checkPermissions(['ledger.view']), controller.getAll);
router.post('/', checkPermissions(['ledger.create']), controller.createEntry);

export default router;
