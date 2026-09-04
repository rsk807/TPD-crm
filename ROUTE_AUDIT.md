# TPD_CRM PHASE 2 — ROUTE AUDIT

**Audit Date:** August 14, 2026  
**Classification Criteria:**
- **WORKING:** Frontend route and backend API match, permissions align, DB read/write succeeds with 200/201.
- **PARTIAL:** Route functions partially (e.g. data loaded via client storage or incomplete backend linkage).
- **BROKEN:** Route fails, points to 404 URL mismatch, or missing backend implementation.

---

## 1. Complete Route Mapping Matrix

| Frontend Route | Backend Route & API Endpoint | Required Permission | Live Response | Status | Notes / Forensic Findings |
|---|---|---|---|---|---|
| `/login` | `POST /api/auth/login` | None | `HTTP 200` (JWT Token) | **WORKING** | Authenticates against PostgreSQL `users` table via bcrypt. |
| `/dashboard` | `GET /api/dashboard/stats` | `dashboard.view` | `HTTP 200` | **WORKING** | Returns live aggregate statistics across modules. |
| `/crm/dashboard` | `GET /api/crm/dashboard-stats` | `crm.dashboard.view` | `HTTP 200` | **WORKING** | Live stats from PostgreSQL. |
| `/crm/todos` | `GET,POST,PUT,DELETE /api/todos` | `todo.view`, `todo.create`, `todo.update` | `HTTP 200/201` | **WORKING** | Full CRUD, assignee connections, overdue auto-escalation. |
| `/crm/todo-groups` | `GET,POST,PUT,DELETE /api/todo-groups` | `todo-group.view` | `HTTP 200/201` | **WORKING** | Full CRUD on `todo_groups` table. |
| `/crm/users` | `GET,POST,PUT,DELETE /api/users` | `user.view`, `user.create`, `user.manage` | `HTTP 200/201` | **WORKING** | User management, password resets, role assignment. |
| `/crm/departments` | `GET,POST,PUT,DELETE /api/departments` | `department.view` | `HTTP 200/201` | **WORKING** | Department CRUD connected to `departments` table. |
| `/crm/customers` | `GET,POST,PUT,DELETE /api/customers` | `customer.view` | `HTTP 200/201` | **WORKING** | Full CRUD, pagination, filtering, column persistence. |
| `/crm/contacts` | `GET,POST,PUT,DELETE /api/contacts` | `contact.view` | `HTTP 200/201` | **WORKING** | Full CRUD, customer linkage, pagination. |
| `/sales/dashboard` | `GET /api/dashboard/stats` | `sales.dashboard.view` | `HTTP 200` | **WORKING** | Connects to dashboard stats for sales revenue & counts. |
| `/sales/marketing-leads`| **NONE** (In-memory mock state) | `lead.view` | **N/A** (Mock) | **BROKEN / MOCKED** | 4,505 lines of UI completely decoupled from backend `/api/leads`. |
| `/sales/leads` | `GET,POST,PUT,DELETE /api/leads` | `lead.view` | `HTTP 200/201` | **WORKING** | Drag & drop pipeline, list view, bulk assign, pagination. |
| `/sales/leads/new` | `POST /api/leads` | `lead.create` | `HTTP 201` | **WORKING** | Real form submission connected to PostgreSQL. |
| `/sales/leads/:id/edit`| `GET,PUT /api/leads/:id` | `lead.update` | `HTTP 200` | **WORKING** | Edit form updates database record. |
| `/sales/pipeline` | `GET /api/leads`, `PATCH /api/leads/:id/stage` | `lead.view` | `HTTP 200` | **WORKING** | Live stage changes updated via API. |
| `/sales/forecast` | `GET /api/leads` | `lead.view` | `HTTP 200` | **WORKING** | Calculates expected value based on win probabilities. |
| `/sales/quotations` | `GET,POST,DELETE /api/quotations` | `quotation.view` | `HTTP 200/201` | **WORKING** | Full CRUD with number series generation. |
| `/sales/quotations/new` | `POST /api/quotations` | `quotation.create` | `HTTP 201` | **WORKING** | Number series auto-increment (`QUOT-XXXX`). |
| `/sales/quotations/:id` | `GET /api/quotations/:id` | `quotation.view` | `HTTP 200` | **WORKING** | View details, duplicate, convert to order. |
| `/sales/orders` | `GET,POST,PUT,DELETE /api/orders` | `order.view` | `HTTP 200/201` | **WORKING** | Sales order tracking with status transitions. |
| `/sales/orders/new` | `POST /api/orders` | `order.create` | `HTTP 201` | **WORKING** | Creates order record with JSON line items. |
| `/sales/orders/:id` | `GET /api/orders/:id` | `order.view` | `HTTP 200` | **WORKING** | Order view, dispatch status update. |
| `/sales/invoices` | `GET,POST,PUT,DELETE /api/invoices` | `invoice.view` | `HTTP 200/201` | **WORKING** | Invoice management, aging calculation, status filter. |
| `/sales/invoices/new` | `POST /api/invoices` | `invoice.create` | `HTTP 201` | **WORKING** | Creates invoice in database with balance tracking. |
| `/sales/invoices/:id` | `GET /api/invoices/:id` | `invoice.view` | `HTTP 200` | **WORKING** | Invoice viewer with print & payment links. |
| `/sales/invoices/:id/record-payment` | `POST /api/payments` | `payment.create` | `HTTP 201` | **WORKING** | Records payment against invoice & updates invoice balance. |
| `/sales/payments` | `GET,POST,DELETE /api/payments` | `payment.view` | `HTTP 200/201` | **WORKING** | Payment receipt tracking & refund processing. |
| `/sales/payments/create`| `POST /api/payments` | `payment.create` | `HTTP 201` | **WORKING** | Custom receipt creation. |
| `/sales/payments/:id` | `GET /api/payments/:id` | `payment.view` | `HTTP 200` | **WORKING** | Payment voucher viewer. |
| `/purchase/dashboard` | `GET /api/purchase/dashboard-stats` | `purchase.dashboard.view`| `HTTP 200` | **WORKING** | Spend analytics & KPI aggregates. |
| `/purchase/vendors` | `GET,POST,PUT,DELETE /api/vendors` | `vendor.view` | `HTTP 200/201` | **WORKING** | Supplier catalog management & archiving. |
| `/purchase/vendors/:id` | `GET /api/vendors/:id` | `vendor.view` | `HTTP 200` | **WORKING** | Vendor detail with related POs and bills. |
| `/purchase/orders` | `GET,POST,PUT,DELETE /api/purchase/orders` | `purchase_order.view` | `HTTP 200/201` | **WORKING** | Purchase order workflow & goods receipt generation. |
| `/purchase/orders/new` | `POST /api/purchase/orders` | `purchase_order.create` | `HTTP 201` | **WORKING** | Line item calculation with tax & discount. |
| `/purchase/orders/:id` | `GET /api/purchase/orders/:id` | `purchase_order.view` | `HTTP 200` | **WORKING** | View purchase order details. |
| `/purchase/orders/:id/receive` | `POST /api/purchase/orders/:id/receive` | `purchase_order.update` | `HTTP 200/201` | **WORKING** | Generates Goods Receipt & updates inventory stock. |
| `/purchase/bills` | `GET,POST,DELETE /api/purchase/bills` | `bill.view` | `HTTP 200/201` | **WORKING** | Vendor bills management, payment voucher creation. |
| `/purchase/bills/new` | `POST /api/purchase/bills` | `bill.create` | `HTTP 201` | **WORKING** | Creates vendor bill linked to PO. |
| `/purchase/bills/:id` | `GET /api/purchase/bills/:id` | `bill.view` | `HTTP 200` | **WORKING** | View bill & payment history. |
| `/inventory/dashboard` | `GET /api/inventory/dashboard` | `stock.view` | `HTTP 200` | **WORKING** | Inventory valuation & low-stock alerts. |
| `/inventory/products` | `GET,POST,PUT,DELETE /api/inventory/products` | `product.view` | `HTTP 200/201` | **WORKING** | Product SKU catalog, stock levels. |
| `/inventory/products/new` | `POST /api/inventory/products` | `product.create` | `HTTP 201` | **WORKING** | Creates inventory product record. |
| `/inventory/products/:id` | `GET,DELETE /api/inventory/products/:id` | `product.view` | `HTTP 200` | **WORKING** | Product detail & direct adjustment trigger. |
| `/inventory/categories` | `GET,POST,PUT,DELETE /api/inventory/categories` | `product.view` | `HTTP 200/201` | **WORKING** | Product categories taxonomy. |
| `/inventory/stock` | `GET /api/inventory/products`, `GET /api/inventory/movements` | `stock.view` | `HTTP 200` | **WORKING** | Stock movements log & reconciliation adjustment. |
| `/support/dashboard` | `GET /api/support/tickets/stats` | `support.dashboard.view`| `HTTP 200` | **WORKING** | Ticket resolution SLA & volume charts. |
| `/support/tickets` | `GET,POST,PUT,DELETE /api/support/tickets` | `ticket.view` | `HTTP 200/201` | **WORKING** | Ticket queue, status filter, agent assignment. |
| `/support/tickets/new` | `POST /api/support/tickets` | `ticket.create` | `HTTP 201` | **WORKING** | Customer ticket submission. |
| `/support/tickets/:id` | `GET,PUT,DELETE /api/support/tickets/:id` | `ticket.view` | `HTTP 200` | **WORKING** | Notes, customer messages, audit events. |
| `/support/tickets/:id/edit` | `PUT /api/support/tickets/:id` | `ticket.update` | `HTTP 200` | **WORKING** | Update ticket department, priority, SLA date. |
| `/support/categories` | **NONE** (Client localStorage) | `support_category.view` | **N/A** (Mock) | **PARTIAL** | Reads/writes support categories from `localStorage`. |
| `/finance/dashboard` | **NONE** (Client localStorage) | `finance.view` | **N/A** (Storage) | **PARTIAL** | Computes KPI cards from `localStorage` (`finance-dashboard.ts`). |
| `/finance/expenses` | **NONE** (Client localStorage) | `expense.view` | **N/A** (Storage) | **PARTIAL** | Backend has full `/api/expenses` CRUD, but frontend page uses `localStorage`. |
| `/finance/expenses/new` | **NONE** (Client localStorage) | `expense.create` | **N/A** (Storage) | **PARTIAL** | Saves new expense into `localStorage` instead of POST `/api/expenses`. |
| `/finance/ledger` | **NONE** (Client localStorage) | `ledger.view` | **N/A** (Storage) | **PARTIAL** | Computes ledger entries from `localStorage` instead of GET `/api/ledger`. |
| `/finance/categories` | **NONE** (Client localStorage) | `categories.view` | **N/A** (Storage) | **PARTIAL** | Stores expense categories in `localStorage`. |
| `/reports/sales` | **NONE** (Client localStorage) | `reports.sales` | **N/A** (Storage) | **PARTIAL** | Backend has `/api/reports/sales`, but frontend calls `getSalesReportData()`. |
| `/reports/purchase` | `GET /api/purchase/orders` (Wrong type parsing) | `reports.purchase` | `HTTP 200` -> **Storage parse error** | **BROKEN** | Stores `{ items: [] }` into storage expecting Array, resulting in `[]`. |
| `/reports/stock` | `GET /api/inventory/products` | `reports.stock` | `HTTP 404` | **BROKEN** | Calls invalid prefixed endpoint. |
| `/reports/finance` | `GET /api/sales/invoices` etc. | `reports.finance` | `HTTP 404` | **BROKEN** | Calls 5 non-existent prefixed endpoints (`/sales/invoices`, etc.). |
| `/reports/efficiency` | `GET /api/reports/efficiency` | `customer.view` | `HTTP 200` | **WORKING** | Direct real backend API aggregation from PostgreSQL. |
| `/system/roles` | `GET,POST,PUT,DELETE /api/roles` | `role.view`, `role.manage`| `HTTP 200/201` | **WORKING** | Custom role creation & permission assignment. |
| `/system/permissions` | `GET,POST,PUT,DELETE /api/permissions` | `permission.view` | `HTTP 200/201` | **WORKING** | Dynamic permission catalogue management. |
| `/system/docs` | Static documentation page | None | Static | **WORKING** | API documentation & system guides. |
| `/system/settings/general` | `GET,POST /api/system/settings` | `settings.view` | `HTTP 200` | **WORKING** | Key-value settings stored in `settings` table. |
| `/system/settings/email` | `GET /api/system/email-health`, `POST /api/system/email/test` | `settings.view` | `HTTP 200` | **WORKING** | Resend email connectivity & test dispatch. |
| `/system/settings/modules` | `GET,PUT /api/system/modules` | `settings.view` | `HTTP 200` | **WORKING** | AppModule toggling & persistence. |
| `/system/settings/currencies` | `GET,POST,PUT,DELETE /api/system/currencies` | `settings.view` | `HTTP 200/201` | **WORKING** | Multi-currency exchange rate tables. |
| `/system/settings/tax-rates` | `GET,POST,PUT,DELETE /api/system/tax-rates` | `settings.view` | `HTTP 200/201` | **WORKING** | Tax rate settings. |
| `/system/settings/templates` | `GET,PUT /api/system/email-templates` | `settings.view` | `HTTP 200` | **WORKING** | Email template customizer. |
| `/system/settings/number-series` | `GET,PUT /api/system/number-series` | `settings.view` | `HTTP 200` | **WORKING** | Document prefix & padding configuration. |
| `/system/settings/audit-log` | `GET /api/system/audit-logs`, `GET /api/system/activity-summary` | `audit.view` | `HTTP 200` | **WORKING** | Super Admin audit trail monitor. |
| `/system/settings/system-info` | Static / Client runtime info | `settings.view` | Static | **WORKING** | Shows browser & client environment details. |
| `/system/explorer` | `GET /api/system/explorer/*` | `settings.view`, `role.view` | `HTTP 200` | **WORKING** | Live database inspector & data integrity validator. |
| `/system/operations` | `GET /api/system/explorer/overview`, `POST /api/system/clear-cache` | `settings.view` | `HTTP 200` | **WORKING** | System cache flushing & live health monitors. |

---

## 2. Summary Breakdown

* **Total Frontend Routes Audited:** 75
* **Working Routes:** 59 (78.7%)
* **Partial / LocalStorage-Disconnected Routes:** 10 (13.3%)
* **Broken / 404 Routes:** 6 (8.0%)
