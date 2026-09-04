# TPD_CRM PHASE 5 — DATABASE AUDIT

**Audit Date:** August 14, 2026  
**Database Engine:** PostgreSQL 17.10 (Database Name: `crm_db`)  
**ORM:** Prisma Client 6.19.3 (`prisma/schema.prisma`)

---

## 1. Table Inventory & Record Count

Direct query execution on PostgreSQL `crm_db` yielded the following exact record counts across all 50 tables:

| # | Model Name | Table Name | Live Count | Purpose / Status |
|---|---|---|:---:|---|
| 1 | `User` | `users` | **3** | Active users: Super Admin (`admin@example.com`), Sales Agent (`sales.alex@acmecorp.com`), Temp User. |
| 2 | `Department` | `departments` | **9** | Executive, Sales, Marketing, Customer Support, IT, HR, Finance, Operations, Legal. |
| 3 | `Location` | `locations` | **3** | Head Office, Regional Hub North, Regional Hub South. |
| 4 | `UserInvitation` | `user_invitations` | **0** | Empty (ready for staff invitations). |
| 5 | `TodoGroup` | `todo_groups` | **0** | Empty. |
| 6 | `Todo` | `todos` | **1** | 1 seeded task with assignee linkage. |
| 7 | `Role` | `roles` | **15** | Seeded system roles (Super Admin, Admin, Sales, Finance, Purchase, Support, etc.). |
| 8 | `Permission` | `permissions` | **116** | 116 granular permissions spanning all business modules. |
| 9 | `RolePermission` | `role_permissions` | **350** | Join table linking roles to permissions. |
| 10 | `Setting` | `settings` | **5** | System config keys (company_name, timezone, currency, date_format, language). |
| 11 | `Category` | `categories` | **1** | General expense category. |
| 12 | `Expense` | `expenses` | **0** | Empty (Frontend currently writes to `localStorage` instead of DB). |
| 13 | `LedgerEntry` | `ledger_entries` | **0** | Empty (Frontend currently computes from `localStorage`). |
| 14 | `Activity` | `activities` | **0** | Legacy vendor activity table (superseded by `crm_activities` and `audit_logs`). |
| 15 | `InventoryCategory` | `inventory_categories` | **0** | Empty. |
| 16 | `Warehouse` | `warehouses` | **0** | Empty. |
| 17 | `Inventory` | `inventory_products` | **0** | Empty. |
| 18 | `StockMovement` | `inventory_movements` | **0** | Empty. |
| 19 | `InventoryAdjustment` | `inventory_adjustments` | **0** | Empty. |
| 20 | `Vendor` | `vendors` | **0** | Empty. |
| 21 | `Lead` | `leads` | **1** | 1 active sales opportunity in pipeline. |
| 22 | `Customer` | `customers` | **0** | Empty. |
| 23 | `Contact` | `contacts` | **0** | Empty. |
| 24 | `Ticket` | `tickets` | **0** | Empty. |
| 25 | `TicketActivity` | `ticket_activities` | **0** | Empty. |
| 26 | `TicketNote` | `ticket_notes` | **0** | Empty. |
| 27 | `TicketMessage` | `ticket_messages` | **0** | Empty. |
| 28 | `Invoice` | `invoices` | **0** | Empty. |
| 29 | `Payment` | `payments` | **0** | Empty. |
| 30 | `Quotation` | `quotations` | **0** | Empty. |
| 31 | `Order` | `orders` | **0** | Empty. |
| 32 | `PurchaseOrder` | `purchase_orders` | **0** | Empty. |
| 33 | `PurchaseOrderItem` | `purchase_order_items` | **0** | Empty. |
| 34 | `GoodsReceipt` | `goods_receipts` | **0** | Empty. |
| 35 | `GoodsReceiptItem` | `goods_receipt_items` | **0** | Empty. |
| 36 | `VendorBill` | `vendor_bills` | **0** | Empty. |
| 37 | `VendorBillItem` | `vendor_bill_items` | **0** | Empty. |
| 38 | `VendorBillPayment` | `vendor_bill_payments` | **0** | Empty. |
| 39 | `FinanceDashboardCache` | `finance_dashboard_cache` | **0** | Empty. |
| 40 | `Currency` | `currencies` | **4** | USD, EUR, GBP, INR (USD set as default). |
| 41 | `TaxRate` | `tax_rates` | **3** | Standard VAT (20%), Reduced VAT (5%), Zero Rate (0%). |
| 42 | `EmailTemplate` | `email_templates` | **0** | Templates stored in codebase default config. |
| 43 | `AppModule` | `app_modules` | **5** | CRM, Sales, Purchase, Inventory, Support modules enabled. |
| 44 | `NumberSeries` | `number_series` | **12** | Sequence generators for INV, QUOT, SO, PO, BILL, RCPT, TKT, CUST, VEND. |
| 45 | `AuditLog` | `audit_logs` | **51** | Live security activity trail records. |
| 46 | `PasswordResetRequest` | `password_reset_requests` | **3** | 3 historical reset requests. |
| 47 | `Notification` | `notifications` | **1** | 1 system notification. |
| 48 | `Meeting` | `meetings` | **0** | Empty. |
| 49 | `Reminder` | `reminders` | **0** | Empty. |
| 50 | `CrmActivity` | `crm_activities` | **0** | Empty. |

---

## 2. Foreign Key & Relation Integrity Audit

Prisma schema relation constraints and foreign keys were validated against PostgreSQL schema definitions:

1. **User Relations:**
   - `User.departmentId` -> `Department.id` (`onDelete: SetNull` / Nullable) — **VALID**
   - `User.locationId` -> `Location.id` (`onDelete: SetNull` / Nullable) — **VALID**
   - `User.reportingManagerId` -> `User.id` (Self-relation `ManagerToSubordinates`, `onDelete: SetNull`) — **VALID**
   - `User.approverId` -> `User.id` (Self-relation `ApproverToApprovees`, `onDelete: SetNull`) — **VALID**
   - `User.roles` <-> `Role.users` (Many-to-Many via implicit join) — **VALID**

2. **CRM & Sales Relations:**
   - `Customer.assignedUserId` -> `User.id` (`name: "CustomerAssignee"`, `onDelete: SetNull`) — **VALID**
   - `Contact.customerId` -> `Customer.id` (`onDelete: SetNull`) — **VALID**
   - `Lead.assignedUserId` -> `User.id` (`onDelete: SetNull`) — **VALID**
   - `Lead.customerId` -> `Customer.id` (`onDelete: SetNull`) — **VALID**
   - `Todo.creatorId` -> `User.id` (`onDelete: SetNull`), `Todo.groupId` -> `TodoGroup.id` — **VALID**
   - `Invoice.customerId` (UUID String reference, loosely coupled without foreign key constraint) — **LOOSELY COUPLED**
   - `Payment.invoiceId` -> `Invoice.id` (`onDelete: Restrict`) — **VALID**
   - `Order.quotationId` -> `Quotation.id` (`@unique`, 1-to-1) — **VALID**

3. **Procurement & Inventory Relations:**
   - `PurchaseOrder.vendorId` -> `Vendor.id` (`onDelete: Restrict`) — **VALID**
   - `PurchaseOrderItem.purchaseOrderId` -> `PurchaseOrder.id` (`onDelete: Cascade`) — **VALID**
   - `GoodsReceipt.purchaseOrderId` -> `PurchaseOrder.id` (`onDelete: Cascade`) — **VALID**
   - `GoodsReceiptItem.receiptId` -> `GoodsReceipt.id` (`onDelete: Cascade`) — **VALID**
   - `VendorBill.vendorId` -> `Vendor.id` (`onDelete: Restrict`) — **VALID**
   - `VendorBill.purchaseOrderId` -> `PurchaseOrder.id` (`onDelete: SetNull`) — **VALID**
   - `VendorBillItem.billId` -> `VendorBill.id` (`onDelete: Cascade`) — **VALID**
   - `VendorBillPayment.billId` -> `VendorBill.id` (`onDelete: Cascade`) — **VALID**
   - `Inventory.categoryId` -> `InventoryCategory.id` (`onDelete: SetNull`) — **VALID**
   - `Inventory.warehouseId` -> `Warehouse.id` (`onDelete: SetNull`) — **VALID**
   - `StockMovement.productId` -> `Inventory.id` (`onDelete: Restrict`) — **VALID**
   - `InventoryAdjustment.productId` -> `Inventory.id` (`onDelete: Restrict`) — **VALID**

4. **Support & System Relations:**
   - `Ticket.customerId` -> `Customer.id` (`onDelete: SetNull`) — **VALID**
   - `Ticket.assignedUserId` -> `User.id` (`onDelete: SetNull`) — **VALID**
   - `TicketActivity.ticketId` -> `Ticket.id` (`onDelete: Cascade`) — **VALID**
   - `TicketNote.ticketId` -> `Ticket.id` (`onDelete: Cascade`) — **VALID**
   - `TicketMessage.ticketId` -> `Ticket.id` (`onDelete: Cascade`) — **VALID**
   - `Meeting.creatorId` -> `User.id` (`onDelete: Restrict`) — **VALID**
   - `Reminder.meetingId` -> `Meeting.id` (`onDelete: Cascade`) — **VALID**
   - `CrmActivity.customerId` -> `Customer.id` (`onDelete: Cascade`) — **VALID**
   - `CrmActivity.leadId` -> `Lead.id` (`onDelete: Cascade`) — **VALID**
   - `PasswordResetRequest.userId` -> `User.id` (`onDelete: Cascade`) — **VALID**
   - `PasswordResetRequest.approverId` -> `User.id` (`onDelete: SetNull`) — **VALID**
   - `Notification.userId` -> `User.id` (`onDelete: Cascade`) — **VALID**

---

## 3. Orphan & Duplicate Model Findings

1. **Unused / Legacy Table: `Activity` (`activities`)**
   - Model `Activity` in `prisma/schema.prisma` is an early vendor-specific activity logger.
   - It is superseded by `CrmActivity` (`crm_activities`) and `AuditLog` (`audit_logs`).
   - Current record count: 0.

2. **Loosely Coupled References Without Strict FK Constraints:**
   - `Invoice.customerId` stores customer ID string, but does not declare a Prisma `@relation` to `Customer.id` (likely to allow guest/non-CRM invoices).
   - `Quotation.customerId` similarly stores ID string without strict FK.
   - `Order.customerId` stores ID string without strict FK.

3. **Schema Redundancy in Categories:**
   - `Category` (`categories` table) is used for generic expense/income categories.
   - `InventoryCategory` (`inventory_categories` table) is used for inventory taxonomy.
   - Both models are valid, but have distinct controllers.
