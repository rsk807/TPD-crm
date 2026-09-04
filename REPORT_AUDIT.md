# TPD_CRM PHASE 6 — REPORTING AUDIT

**Audit Date:** August 14, 2026  
**Audited Report Suite:** Sales, Purchase, Stock, Finance, CRM Efficiency

---

## 1. Executive Reporting Overview

The TPD_CRM codebase contains **two conflicting reporting implementations**:
1. **Real Backend Aggregators** (`backend/src/modules/reports/reports.controller.ts`): Fully implemented Express endpoints querying PostgreSQL models via Prisma (`/api/reports/sales`, `/api/reports/purchase`, `/api/reports/stock`, `/api/reports/finance`, `/api/reports/efficiency`).
2. **Client-Side Storage Calculators** (`src/lib/*-reports.ts`): Client-side helper functions reading from `localStorage` (`safe-storage.ts`).

---

## 2. Forensic Breakdown of Individual Reports

### 2.1 Sales Report (`src/pages/reports/SalesReport.tsx`)
* **Data Pipeline:** Calls `getSalesReportData()` from `src/lib/sales-reports.ts`.
* **Backend Endpoint:** `GET /api/reports/sales` exists on backend, but the page **does not call it**.
* **Calculations:**
  - `totalRevenue`: Sum of `orders.totalAmount` from `localStorage.getItem("sales_orders")`.
  - `paidInvoicesCount` / `pendingInvoicesCount`: Filtered from `localStorage.getItem("sales_invoices")`.
  - `averageOrderValue`: `totalRevenue / totalOrders`.
  - `monthlyMap`: Aggregates 6-month historical array from storage.
* **Chart Rendering:** Recharts AreaChart & BarChart render dynamically based on `monthlyMap`.
* **Forensic Status:** **DISCONNECTED (CLIENT LOCALSTORAGE)**. When database contains real sales invoices, this report remains empty unless the browser's `localStorage` was manually primed.

### 2.2 Purchase Report (`src/pages/reports/PurchaseReport.tsx`)
* **Data Pipeline:** Attempts to fetch `/api/purchase/orders`, `/api/vendors`, and `/api/purchase/bills` on mount, saves responses to `localStorage`, then passes control to `getPurchaseReportData()`.
* **Backend Endpoint:** `GET /api/reports/purchase` exists on backend, but the page **does not call it**.
* **Bug / Failure Root Cause:**
  - Backend `/api/purchase/orders` returns `{ success: true, data: { items: [...], total: N } }`.
  - `PurchaseReport.tsx` writes `localStorage.setItem("purchase_orders", JSON.stringify(poRes.data))` (stores an object `{ items: [], total: 0 }`).
  - `getPurchaseReportData()` calls `getStorageData("purchase_orders")` which validates `Array.isArray(parsed) ? parsed : []`.
  - Because `poRes.data` is an Object and not an Array, `getStorageData` **always returns an empty array `[]`**.
* **Forensic Status:** **BROKEN (STORAGE PARSE ERROR / ZERO DATA)**. Always renders $0.00 and 0 orders even when POs exist in PostgreSQL.

### 2.3 Stock Report (`src/pages/reports/StockReport.tsx`)
* **Data Pipeline:** Attempts to fetch `/api/inventory/products`, `/api/inventory/warehouses`, and `/api/inventory/categories`, then passes to `getStockReportData()`.
* **Backend Endpoint:** `GET /api/reports/stock` exists on backend, but the page **does not call it**.
* **Bug / Failure Root Cause:**
  - Page calls `GET /api/inventory/products` which **returns HTTP 404** (the backend inventory router is mounted at `/api/inventory`, without a `/products` sub-path).
  - The API call fails with 404, triggers the catch block, and reads empty `localStorage`.
* **Forensic Status:** **BROKEN (404 URL MISMATCH)**.

### 2.4 Finance Report (`src/pages/reports/FinanceReport.tsx`)
* **Data Pipeline:** Attempts to fetch 6 endpoints on mount, then computes from `src/lib/finance-reports.ts`.
* **Backend Endpoint:** `GET /api/reports/finance` exists on backend, but the page **does not call it**.
* **Bug / Failure Root Cause:**
  - Page calls 5 non-existent prefixed URLs:
    - `GET /api/sales/invoices` -> **HTTP 404** (Real route is `/api/invoices`)
    - `GET /api/sales/payments` -> **HTTP 404** (Real route is `/api/payments`)
    - `GET /api/finance/expenses` -> **HTTP 404** (Real route is `/api/expenses`)
    - `GET /api/finance/categories` -> **HTTP 404** (Real route is `/api/categories`)
    - `GET /api/purchase/bill-payments` -> **HTTP 404** (Endpoint does not exist)
  - All API calls fail with 404, trigger the catch block, and fall back to empty `localStorage`.
* **Forensic Status:** **BROKEN (404 URL MISMATCHES)**.

### 2.5 CRM Efficiency & Productivity Report (`src/pages/reports/CRMEfficiencyReport.tsx`)
* **Data Pipeline:** Calls `api.get("/reports/efficiency")`.
* **Backend Endpoint:** `GET /api/reports/efficiency` (`backend/src/modules/reports/reports.controller.ts:182`).
* **Calculations (100% Real SQL Aggregations):**
  - `totalLeads`, `assignedLeads`, `convertedLeads` (count where `pipelineStage = 'Won'`), `leadConversionRate`.
  - `totalTasks`, `completedTasks`, `inProgressTasks`, `pendingTasks`, `taskCompletionRate`.
  - `totalCustomers`, `activeCustomers`, `inactiveCustomers`, `newCustomersThisMonth`, `totalContacts`.
  - `userProductivity`: Per-user count of assigned customers, managed leads, and assigned todos.
* **Forensic Status:** **100% WORKING (REAL POSTGRESQL AGGREGATION)**.

---

## 3. Reporting Audit Summary Matrix

| Report Name | UI Component | Backend Calculation | Frontend Connection | Status | Primary Defect |
|---|---|---|---|---|---|
| **Sales Report** | `SalesReport.tsx` | Real in Controller | Disconnected | **PARTIAL** | Reads `localStorage` instead of `/api/reports/sales`. |
| **Purchase Report** | `PurchaseReport.tsx` | Real in Controller | Broken API Pre-fetch | **BROKEN** | Pagination object `{ items: [] }` stored to array key. |
| **Stock Report** | `StockReport.tsx` | Real in Controller | 404 Prefixed Route | **BROKEN** | Calls `/api/inventory/products` (404) instead of `/api/inventory`. |
| **Finance Report** | `FinanceReport.tsx` | Real in Controller | 404 Prefixed Routes | **BROKEN** | Calls 5 invalid paths (`/sales/invoices`, `/finance/expenses`, etc.). |
| **CRM Efficiency** | `CRMEfficiencyReport.tsx` | Real in Controller | Real API (`/api/reports/efficiency`) | **WORKING** | Correctly connected to PostgreSQL aggregation endpoint. |
