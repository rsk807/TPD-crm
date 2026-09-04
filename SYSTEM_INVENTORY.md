# TPD_CRM PHASE 1 — SYSTEM INVENTORY

**Audit Date:** August 14, 2026  
**Status:** Comprehensive Forensic Inventory  
**Audited Stack:** React 19 + TypeScript + Vite (Frontend) | Express 4 + TypeScript (Backend) | Prisma 6 + PostgreSQL 17 (Database)

---

## 1. Technology Stack & Frameworks

| Layer | Technology | Version | Location / Entry Point |
|---|---|---|---|
| **Runtime** | Node.js / tsx | Node v24.18.0 / tsx 4.21.0 | `server.ts` |
| **Backend Framework** | Express | 4.21.2 | `server.ts` |
| **Database ORM** | Prisma Client | 6.19.3 | `prisma/schema.prisma`, `backend/src/prisma/index.ts` |
| **Database Engine** | PostgreSQL (Embedded & External supported) | 17.10 | `local_postgres/data` |
| **Frontend Framework** | React + React DOM | 19.0.1 | `src/main.tsx`, `src/App.tsx` |
| **Frontend Bundler** | Vite | 6.2.3 | `vite.config.ts`, embedded in `server.ts` |
| **Routing** | React Router DOM | 7.14.2 | `src/App.tsx` |
| **State & UI** | Tailwind CSS + Lucide Icons + Shadcn UI | Tailwind v4.1.14 | `src/index.css`, `components.json`, `src/components/ui/` |
| **Data Viz** | Recharts | 3.8.1 | `src/pages/reports/`, `src/pages/Dashboard.tsx` |
| **Authentication** | JWT + Bcrypt | jsonwebtoken 9.0.3, bcrypt 6.0.0 | `backend/src/modules/auth/` |
| **Email Service** | Resend (REST API) | N/A (Direct fetch) | `backend/src/services/email.service.ts` |

---

## 2. Backend Inventory

### 2.1 Routes
* **Main Router:** [backend/src/routes/index.ts](file:///c:/Users/ProBook/Desktop/TPD_CRM/backend/src/routes/index.ts)
* **Registered Module Route Groups (25 Mounted Routers):**
  1. `/api/auth` -> `authRoutes`
  2. `/api/roles` -> `roleRoutes`
  3. `/api/users` -> `userRoutes`
  4. `/api/customers` -> `customerRoutes`
  5. `/api/contacts` -> `contactRoutes`
  6. `/api/vendors` -> `vendorsRoutes`
  7. `/api/meetings` -> `meetingsRoutes`
  8. `/api/user-invitations` -> `userInvitationRoutes`
  9. `/api/departments` -> `departmentRoutes`
  10. `/api/locations` -> `locationRoutes`
  11. `/api/crm` -> `crmRoutes`
  12. `/api/todos` -> `todoRoutes`
  13. `/api/todo-groups` -> `todoGroupRoutes`
  14. `/api/permissions` -> `permissionRoutes`
  15. `/api/categories` -> `categoryRoutes`
  16. `/api/expenses` -> `expenseRoutes`
  17. `/api/ledger` -> `ledgerRoutes`
  18. `/api/finance` -> `financeRoutes`
  19. `/api/reports` -> `reportsRoutes`
  20. `/api/system` -> `systemRoutes`
  21. `/api/leads` -> `leadsRoutes`
  22. `/api/quotations` -> `quotationRoutes`
  23. `/api/invoices` -> `invoiceRoutes`
  24. `/api/orders` -> `ordersRoutes`
  25. `/api/payments` -> `paymentsRoutes`
  26. `/api/purchase` -> `purchaseRoutes`
  27. `/api/inventory` -> `inventoryRoutes`
  28. `/api/support/tickets` -> `ticketsRoutes`
  29. `/api/dashboard` -> `dashboardRoutes`

### 2.2 Controllers
* `BaseController` (`backend/src/controllers/base.controller.ts`)
* `AuthController` (`backend/src/modules/auth/auth.controller.ts`)
* `PasswordResetController` (`backend/src/modules/auth/password-reset.controller.ts`)
* `RolesController` (`backend/src/modules/roles/roles.controller.ts`)
* `PermissionsController` (`backend/src/modules/permissions/permissions.controller.ts`)
* `UsersController` (`backend/src/modules/users/users.controller.ts`)
* `UserInvitationsController` (`backend/src/modules/users/user-invitations.controller.ts`)
* `DepartmentsController` (`backend/src/modules/departments/departments.controller.ts`)
* `LocationsController` (`backend/src/modules/locations/locations.controller.ts`)
* `CustomersController` (`backend/src/modules/customers/customers.controller.ts`)
* `ContactsController` (`backend/src/modules/contacts/contacts.controller.ts`)
* `LeadsController` (`backend/src/modules/leads/leads.controller.ts`)
* `TodosController` (`backend/src/modules/todos/todos.controller.ts`)
* `TodoGroupsController` (`backend/src/modules/todo-groups/todo-groups.controller.ts`)
* `MeetingsController` (`backend/src/modules/meetings/meetings.controller.ts`)
* `QuotationsController` (`backend/src/modules/sales/quotations.controller.ts`)
* `InvoicesController` (`backend/src/modules/sales/invoices.controller.ts`)
* `OrdersController` (`backend/src/modules/sales/orders.controller.ts`)
* `PaymentsController` (`backend/src/modules/sales/payments.controller.ts`)
* `VendorsController` (`backend/src/modules/vendors/vendors.controller.ts`)
* `PurchaseController` (`backend/src/modules/purchase/purchase.controller.ts`)
* `PurchaseOrdersController` (`backend/src/modules/purchase/purchase-orders.controller.ts`)
* `BillsController` (`backend/src/modules/purchase/bills.controller.ts`)
* `InventoryController` (`backend/src/modules/inventory/inventory.controller.ts`)
* `InventoryCategoriesController` (`backend/src/modules/inventory/categories.controller.ts`)
* `StockController` (`backend/src/modules/inventory/stock.controller.ts`)
* `TicketsController` (`backend/src/modules/support/tickets.controller.ts`)
* `FinanceController` (`backend/src/modules/finance/finance.controller.ts`)
* `ExpensesController` (`backend/src/modules/expenses/expenses.controller.ts`)
* `LedgerController` (`backend/src/modules/ledger/ledger.controller.ts`)
* `CategoriesController` (`backend/src/modules/categories/categories.controller.ts`)
* `ReportsController` (`backend/src/modules/reports/reports.controller.ts`)
* `SystemController` (`backend/src/modules/system/system.controller.ts`)
* `SettingsController` (`backend/src/modules/system/settings.controller.ts`)
* `ModulesLogsController` (`backend/src/modules/system/modules-logs.controller.ts`)
* `DataExplorerController` (`backend/src/modules/system/explorer.controller.ts`)
* `CrmController` (`backend/src/modules/system/crm.controller.ts`)
* `DashboardController` (`backend/src/modules/dashboard/dashboard.controller.ts`)

### 2.3 Services
* `RolesService` (`backend/src/modules/roles/roles.service.ts`)
* `EmailService` (`backend/src/services/email.service.ts`)

### 2.4 Middleware
* `authMiddleware` (`backend/src/middleware/auth.middleware.ts`): JWT token extraction, live account verification, caller scope loading.
* `checkPermissions` / `checkAnyPermission` (`backend/src/middleware/auth.middleware.ts`): Fine-grained permission guards.
* `auditMiddleware` (`backend/src/middleware/audit.middleware.ts`): Intercepts state-changing operations and logs user actions / access denials.
* `validate` (`backend/src/middleware/validate.middleware.ts`): Zod request schema validation.
* `errorMiddleware` (`backend/src/middleware/error.middleware.ts`): Global unhandled exception handler.

---

## 3. Database Schema & Prisma Models

Total Prisma Models: **50 Models** mapped to PostgreSQL tables.

| Model Name | PostgreSQL Table | Purpose |
|---|---|---|
| `User` | `users` | User accounts, managers, approvers, credentials |
| `Department` | `departments` | Organizational departments |
| `Location` | `locations` | Geographic office/branch locations |
| `UserInvitation` | `user_invitations` | Pending staff invitations |
| `TodoGroup` | `todo_groups` | Task categorization categories |
| `Todo` | `todos` | Task management & assignments |
| `Role` | `roles` | RBAC role definitions |
| `Permission` | `permissions` | Granular capability catalog |
| `RolePermission` | `role_permissions` | Role-to-permission mapping join table |
| `Setting` | `settings` | System-wide key/value settings |
| `Category` | `categories` | Generic financial category table |
| `Expense` | `expenses` | Corporate expenditure entries |
| `LedgerEntry` | `ledger_entries` | Financial double-entry / debit-credit ledger |
| `Activity` | `activities` | Generic activity log |
| `InventoryCategory` | `inventory_categories` | Product stock taxonomy |
| `Warehouse` | `warehouses` | Storage locations |
| `Inventory` | `inventory_products` | Products, SKUs, inventory tracking |
| `StockMovement` | `inventory_movements` | Stock in/out/adjustment logs |
| `InventoryAdjustment` | `inventory_adjustments` | Stock count reconciliation records |
| `Vendor` | `vendors` | Supplier profiles & payment terms |
| `Lead` | `leads` | Sales opportunities & pipeline stages |
| `Customer` | `customers` | Client accounts |
| `Contact` | `contacts` | Individual customer personnel |
| `Ticket` | `tickets` | Customer support cases |
| `TicketActivity` | `ticket_activities` | Support ticket audit trails |
| `TicketNote` | `ticket_notes` | Internal agent discussion notes |
| `TicketMessage` | `ticket_messages` | Customer communication threads |
| `Invoice` | `invoices` | Sales receivables & tax invoices |
| `Payment` | `payments` | Customer payment receipts |
| `Quotation` | `quotations` | Sales estimates/proposals |
| `Order` | `orders` | Confirmed sales orders |
| `PurchaseOrder` | `purchase_orders` | Supplier procurement orders |
| `PurchaseOrderItem` | `purchase_order_items` | Line items for purchase orders |
| `GoodsReceipt` | `goods_receipts` | Warehouse delivery receipts |
| `GoodsReceiptItem` | `goods_receipt_items` | Line items for goods receipts |
| `VendorBill` | `vendor_bills` | Payables bills from vendors |
| `VendorBillItem` | `vendor_bill_items` | Line items for vendor bills |
| `VendorBillPayment` | `vendor_bill_payments` | Vendor payment vouchers |
| `FinanceDashboardCache` | `finance_dashboard_cache` | Cached KPI metrics |
| `Currency` | `currencies` | Multi-currency exchange tables |
| `TaxRate` | `tax_rates` | Regional GST/VAT tax configs |
| `EmailTemplate` | `email_templates` | Email notification templates |
| `AppModule` | `app_modules` | Feature flags / module toggles |
| `NumberSeries` | `number_series` | Document numbering generators (INV, PO, SO, etc.) |
| `AuditLog` | `audit_logs` | Comprehensive security activity audit trail |
| `PasswordResetRequest`| `password_reset_requests`| User password reset approval workflow |
| `Notification` | `notifications` | In-app user notifications & badges |
| `Meeting` | `meetings` | Scheduled CRM meetings & calls |
| `Reminder` | `reminders` | Time-triggered meeting email reminders |
| `CrmActivity` | `crm_activities` | Lead and Customer audit trail entries |

---

## 4. Frontend Inventory

### 4.1 Routed Pages (`src/App.tsx`)
1. `/login` -> `LoginPage` (`src/pages/Login.tsx`)
2. `/dashboard` -> `DashboardPage` (`src/pages/Dashboard.tsx`)
3. `/crm/dashboard` -> `CRMDashboard` (`src/pages/crm/CRMDashboard.tsx`)
4. `/crm/todos` -> `CRM_Todos` (`src/pages/crm/Todos.tsx`)
5. `/crm/todo-groups` -> `TodoGroups` (`src/pages/crm/TodoGroups.tsx`)
6. `/crm/users` -> `UsersPage` (`src/pages/crm/Users.tsx`)
7. `/crm/departments` -> `DepartmentsPage` (`src/pages/crm/Departments.tsx`)
8. `/crm/customers` -> `CRMCustomers` (`src/pages/crm/Customers.tsx`)
9. `/crm/contacts` -> `ContactsPage` (`src/pages/crm/Contacts.tsx`)
10. `/sales/dashboard` -> `SalesDashboard` (`src/pages/sales/SalesDashboard.tsx`)
11. `/sales/marketing-leads` -> `MarketingLeadsPage` (`src/pages/sales/MarketingLeads.tsx`)
12. `/sales/leads` -> `LeadsPage` (`src/pages/sales/Leads.tsx`)
13. `/sales/leads/new` -> `LeadCreatePage` (`src/pages/sales/LeadCreate.tsx`)
14. `/sales/leads/:id/edit` -> `LeadEditPage` (`src/pages/sales/LeadEdit.tsx`)
15. `/sales/pipeline` -> `PipelinePage` (`src/pages/sales/Pipeline.tsx`)
16. `/sales/forecast` -> `SalesForecastingPage` (`src/pages/sales/Forecast.tsx`)
17. `/sales/quotations` -> `QuotationsPage` (`src/pages/sales/Quotations.tsx`)
18. `/sales/quotations/new` & `:id/edit` -> `QuotationCreatePage` (`src/pages/sales/QuotationCreate.tsx`)
19. `/sales/quotations/:id` -> `QuotationViewPage` (`src/pages/sales/QuotationView.tsx`)
20. `/sales/orders` -> `OrdersPage` (`src/pages/sales/Orders.tsx`)
21. `/sales/orders/new` & `:id/edit` -> `OrderCreatePage` (`src/pages/sales/OrderCreate.tsx`)
22. `/sales/orders/:id` -> `OrderViewPage` (`src/pages/sales/OrderView.tsx`)
23. `/sales/invoices` -> `InvoicesPage` (`src/pages/sales/Invoices.tsx`)
24. `/sales/invoices/new` & `:id/edit` -> `InvoiceCreatePage` (`src/pages/sales/InvoiceCreate.tsx`)
25. `/sales/invoices/:id` -> `InvoiceViewPage` (`src/pages/sales/InvoiceView.tsx`)
26. `/sales/invoices/:id/record-payment` -> `InvoiceRecordPaymentPage` (`src/pages/sales/InvoiceRecordPayment.tsx`)
27. `/sales/payments` -> `PaymentsPage` (`src/pages/sales/Payments.tsx`)
28. `/sales/payments/create` -> `PaymentCreatePage` (`src/pages/sales/PaymentCreate.tsx`)
29. `/sales/payments/:id` -> `PaymentViewPage` (`src/pages/sales/PaymentView.tsx`)
30. `/purchase/dashboard` -> `PurchaseDashboard` (`src/pages/purchase/PurchaseDashboard.tsx`)
31. `/purchase/vendors` -> `VendorsPage` (`src/pages/purchase/Vendors.tsx`)
32. `/purchase/vendors/:id` -> `VendorDetailPage` (`src/pages/purchase/VendorDetail.tsx`)
33. `/purchase/orders` -> `PurchaseOrdersPage` (`src/pages/purchase/PurchaseOrders.tsx`)
34. `/purchase/orders/new` & `:id/edit` -> `PurchaseOrderCreatePage` (`src/pages/purchase/PurchaseOrderCreate.tsx`)
35. `/purchase/orders/:id` -> `PurchaseOrderViewPage` (`src/pages/purchase/PurchaseOrderView.tsx`)
36. `/purchase/orders/:id/receive` -> `GoodsReceiptPage` (`src/pages/purchase/GoodsReceipt.tsx`)
37. `/purchase/bills` -> `BillsPage` (`src/pages/purchase/Bills.tsx`)
38. `/purchase/bills/new` & `:id/edit` -> `BillCreatePage` (`src/pages/purchase/BillCreate.tsx`)
39. `/purchase/bills/:id` -> `BillViewPage` (`src/pages/purchase/BillView.tsx`)
40. `/inventory/dashboard` -> `InventoryDashboard` (`src/pages/inventory/InventoryDashboard.tsx`)
41. `/inventory/products` -> `InvProductsPage` (`src/pages/inventory/Products.tsx`)
42. `/inventory/products/new` & `:id/edit` -> `ProductCreatePage` (`src/pages/inventory/ProductCreate.tsx`)
43. `/inventory/products/:id` -> `ProductViewPage` (`src/pages/inventory/ProductView.tsx`)
44. `/inventory/categories` -> `InvCategoriesPage` (`src/pages/inventory/Categories.tsx`)
45. `/inventory/stock` -> `StockPage` (`src/pages/inventory/Stock.tsx`)
46. `/support/dashboard` -> `SupportDashboard` (`src/pages/support/SupportDashboard.tsx`)
47. `/support/tickets` -> `TicketsPage` (`src/pages/support/Tickets.tsx`)
48. `/support/tickets/new` -> `TicketCreatePage` (`src/pages/support/TicketCreate.tsx`)
49. `/support/tickets/:id` -> `TicketDetailPage` (`src/pages/support/TicketDetail.tsx`)
50. `/support/tickets/:id/edit` -> `TicketEditPage` (`src/pages/support/TicketEdit.tsx`)
51. `/support/categories` -> `SupportCategoriesPage` (`src/pages/support/SupportCategories.tsx`)
52. `/finance/dashboard` -> `FinanceDashboard` (`src/pages/finance/FinanceDashboard.tsx`)
53. `/finance/expenses` -> `ExpensesPage` (`src/pages/finance/Expenses.tsx`)
54. `/finance/expenses/new` & `:id/edit` -> `ExpenseCreatePage` (`src/pages/finance/ExpenseCreate.tsx`)
55. `/finance/ledger` -> `LedgerPage` (`src/pages/finance/Ledger.tsx`)
56. `/finance/categories` -> `ExpenseCategoriesPage` (`src/pages/finance/ExpenseCategories.tsx`)
57. `/reports/sales` -> `SalesReport` (`src/pages/reports/SalesReport.tsx`)
58. `/reports/purchase` -> `PurchaseReport` (`src/pages/reports/PurchaseReport.tsx`)
59. `/reports/stock` -> `StockReport` (`src/pages/reports/StockReport.tsx`)
60. `/reports/finance` -> `FinanceReport` (`src/pages/reports/FinanceReport.tsx`)
61. `/reports/efficiency` -> `CRMEfficiencyReport` (`src/pages/reports/CRMEfficiencyReport.tsx`)
62. `/system/roles` -> `RolesPage` (`src/pages/system/Roles.tsx`)
63. `/system/permissions` -> `PermissionsPage` (`src/pages/system/Permissions.tsx`)
64. `/system/docs` -> `DocumentationPage` (`src/pages/system/Documentation.tsx`)
65. `/system/settings/general` -> `GeneralSettings` (`src/pages/system/settings/General.tsx`)
66. `/system/settings/email` -> `EmailSettings` (`src/pages/system/settings/Email.tsx`)
67. `/system/settings/modules` -> `ModuleManager` (`src/pages/system/settings/Modules.tsx`)
68. `/system/settings/currencies` -> `CurrenciesPage` (`src/pages/system/settings/Currencies.tsx`)
69. `/system/settings/tax-rates` -> `TaxRatesPage` (`src/pages/system/settings/TaxRates.tsx`)
70. `/system/settings/templates` -> `EmailTemplatesPage` (`src/pages/system/settings/EmailTemplates.tsx`)
71. `/system/settings/number-series` -> `NumberSeriesPage` (`src/pages/system/settings/NumberSeries.tsx`)
72. `/system/settings/audit-log` -> `AuditLogPage` (`src/pages/system/settings/AuditLog.tsx`)
73. `/system/settings/system-info` -> `SystemInfoPage` (`src/pages/system/settings/SystemInfo.tsx`)
74. `/system/explorer` -> `DataExplorerPage` (`src/pages/system/DataExplorer.tsx`)
75. `/system/operations` -> `SystemOperationsPage` (`src/pages/system/SystemOperations.tsx`)

### 4.2 Orphaned / Dead Page Files in `src/pages/`
These files exist in the repository root `src/pages/` but are **not imported or routed** in `src/App.tsx`:
1. `src/pages/Customers.tsx` (9,086 bytes) - Dead prototype.
2. `src/pages/Expenses.tsx` (9,768 bytes) - Dead prototype.
3. `src/pages/Invoices.tsx` (9,666 bytes) - Dead prototype.
4. `src/pages/Leads.tsx` (12,149 bytes) - Dead prototype using hardcoded `MOCK_LEADS`.
5. `src/pages/Products.tsx` (10,143 bytes) - Dead prototype.
6. `src/pages/Todos.tsx` (9,906 bytes) - Dead prototype importing `firebase/firestore`.

---

## 5. Scripts & Automation

| Script Path | Purpose | State |
|---|---|---|
| `start-all.ps1` / `start-all.bat` | Production startup automation (Postgres + Prisma + Node) | Working |
| `stop-all.ps1` / `stop-all.bat` | Shuts down background postgres & node processes | Working |
| `status.ps1` / `status.bat` | Health probe checking port 5432 & 3001 | Working |
| `backend/src/seed/seed.ts` | Seeds roles, permissions, admin account, number series | Working |
| `scripts/seed-users-full.ts` | Seeds departmental staff accounts | Working |
| `scripts/startup-verifier.ts` | Pre-flight validation checks | Working |
| `scripts/security-production-check.ts` | Security sanity tester | Working |
| `scripts/e2e-business-simulation.ts` | End-to-end multi-department workflow simulation | Working |
| `scripts/email-readiness-check.ts` | Resend email configuration validator | Working |
| `scripts/auth-forensics.ts` | Tests token signing & password reset | Working |
| `scripts/verify-api.ts` | Tests live HTTP response status codes | Working |
| `scripts/clean-data.ts` | Database truncation & reset utility | Working |

---

## 6. Schedulers & Background Jobs

* **Meeting/Call Reminder Dispatcher:** `setInterval` loop in `server.ts` (runs `processDueEmailReminders()` every 60 seconds).
* **Automated Overdue Task Escalation:** Inline query update inside `backend/src/modules/todos/todos.controller.ts` (marks past-due incomplete todos as `Overdue` on list fetch).
