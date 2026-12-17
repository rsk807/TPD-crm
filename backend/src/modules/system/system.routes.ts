import { Router } from 'express';
import * as systemController from './system.controller.js';
import * as settingsController from './settings.controller.js';
import * as modulesLogsController from './modules-logs.controller.js';
import { checkPermissions, checkAnyPermission } from '../../middleware/auth.middleware.js';

const router = Router();

const canView = checkPermissions(['settings.view']);
const canManage = checkPermissions(['settings.manage']);

// General & System
router.get('/settings', canView, systemController.getSettings);
router.post('/settings', canManage, systemController.updateSettings);
router.get('/info', canView, systemController.getSystemInfo);
router.get('/email-health', canView, systemController.getEmailStatus);
router.get('/auth-health', canView, systemController.getAuthStatus);
router.post('/email/test', canManage, systemController.sendTestEmail);
router.post('/clear-cache', canManage, systemController.clearCache);

// Currencies
router.get('/currencies', canView, settingsController.getCurrencies);
router.post('/currencies', canManage, settingsController.createCurrency);
router.put('/currencies/:id', canManage, settingsController.updateCurrency);
router.delete('/currencies/:id', canManage, settingsController.deleteCurrency);

// Tax Rates
router.get('/tax-rates', canView, settingsController.getTaxRates);
router.post('/tax-rates', canManage, settingsController.createTaxRate);
router.put('/tax-rates/:id', canManage, settingsController.updateTaxRate);
router.delete('/tax-rates/:id', canManage, settingsController.deleteTaxRate);

// Email Templates
router.get('/email-templates', canView, settingsController.getEmailTemplates);
router.post('/email-templates', canManage, settingsController.createEmailTemplate);
router.put('/email-templates/:id', canManage, settingsController.updateEmailTemplate);
router.delete('/email-templates/:id', canManage, settingsController.deleteEmailTemplate);

// Number Series — pulling a number requires a relevant document creation or settings right.
router.get('/number-series', canView, settingsController.getNumberSeries);
router.get(
  '/number-series/next/:key',
  checkAnyPermission([
    'invoice.create',
    'quotation.create',
    'order.create',
    'payment.create',
    'purchase_order.create',
    'bill.create',
    'ticket.create',
    'lead.create',
    'settings.manage',
  ]),
  settingsController.getNextNumber
);
router.put('/number-series/:id', canManage, settingsController.updateNumberSeries);

// Modules
router.get('/modules', canView, modulesLogsController.getModules);
router.put('/modules/:id', canManage, modulesLogsController.toggleModule);

// Audit Logs — the Super Admin monitoring feed
router.get('/audit-logs', checkAnyPermission(['audit.view']), modulesLogsController.getAuditLogs);
router.get('/activity-summary', checkAnyPermission(['audit.view']), modulesLogsController.getActivitySummary);

// System Data Explorer & Operations Center
import { DataExplorerController } from './explorer.controller.js';
const explorerController = new DataExplorerController();
router.get('/explorer/overview', checkPermissions(['audit.view']), explorerController.getOverview);
router.get('/explorer/data', checkPermissions(['audit.view']), explorerController.getTableData);
router.get('/explorer/integrity', checkPermissions(['audit.view']), explorerController.getIntegrityReport);

export default router;
