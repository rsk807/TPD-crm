import { Router } from 'express';
import { InventoryController } from './inventory.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();
const controller = new InventoryController();

const canEditProduct = checkAnyPermission(['product.update', 'product.manage']);

router.get('/', checkPermissions(['product.view']), controller.list);
router.get('/dashboard', checkAnyPermission(['stock.view', 'product.view']), controller.dashboard);
router.get('/warehouses', checkPermissions(['stock.view']), controller.warehouses);
router.get('/categories', checkPermissions(['product.view']), controller.categories);
router.post('/categories', checkAnyPermission(['product.create', 'product.manage']), controller.createCategory);
router.put('/categories/:id', canEditProduct, controller.updateCategory);
router.delete('/categories/:id', checkAnyPermission(['product.delete', 'product.manage']), controller.deleteCategory);
router.post('/adjust-stock', checkPermissions(['stock.manage']), controller.adjustStock);
router.post('/products/adjust', checkPermissions(['stock.manage']), controller.adjustStock);
router.get('/movements', checkPermissions(['stock.view']), controller.movementHistory);
router.get('/stock', checkPermissions(['stock.view']), controller.list);
router.get('/products', checkPermissions(['product.view']), controller.list);
router.get('/products/:id', checkPermissions(['product.view']), controller.get);
router.post('/products', checkPermissions(['product.create']), controller.create);
router.put('/products/:id', canEditProduct, controller.update);
router.delete('/products/:id', checkPermissions(['product.delete']), controller.delete);
router.post('/products/:id/adjust', checkPermissions(['stock.manage']), controller.adjustStock);

export default router;
