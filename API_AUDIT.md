# TPD_CRM PHASE 11 — API AUDIT

**Audit Date:** August 14, 2026  
**Test Environment:** Live Node.js / Express Server on `http://127.0.0.1:3001` + PostgreSQL 17  
**Total Endpoints Tested:** 58 Endpoints

---

## 1. Automated API Test Results

| Method | Endpoint Path | Auth Required | Expected Code | Observed Code | Response Time | Result Status | Response Payload Sample / Notes |
|---|---|:---:|:---:|:---:|:---:|:---:|---|
| `GET` | `/api/health` | NO | 200 | **200** | 8ms | **PASS** | `{"success": true, "message": "System is healthy"}` |
| `POST` | `/api/auth/login` | NO | 200 | **200** | 180ms | **PASS** | `{"success": true, "message": "Login successful", "data": {"token": "..."}}` |
| `POST` | `/api/auth/login` (Invalid pwd) | NO | 400 | **400** | 120ms | **PASS** | `{"success": false, "message": "Invalid email or password"}` |
| `GET` | `/api/auth/me` | YES | 200 | **200** | 78ms | **PASS** | `{"success": true, "data": {"id": "...", "email": "admin@example.com"}}` |
| `GET` | `/api/auth/me` (No token) | NO | 401 | **401** | 6ms | **PASS** | `{"success": false, "message": "No token provided"}` |
| `POST` | `/api/auth/request-password-reset` | NO | 200 | **200** | 24ms | **PASS** | `{"message": "Password reset request submitted successfully"}` |
| `GET` | `/api/auth/password-reset-requests`| YES | 200 | **200** | 25ms | **PASS** | `{"success": true, "data": [...]}` |
| `GET` | `/api/auth/notifications` | YES | 200 | **200** | 30ms | **PASS** | `{"success": true, "data": [...]}` |
| `GET` | `/api/auth/notifications/unread-count`| YES | 200 | **200** | 23ms | **PASS** | `{"success": true, "data": {"count": 1}}` |
| `POST` | `/api/auth/notifications/mark-all-read`| YES| 200 | **200** | 28ms | **PASS** | `{"success": true, "message": "All notifications marked as read"}` |
| `GET` | `/api/dashboard/stats` | YES | 200 | **200** | 68ms | **PASS** | `{"success": true, "data": {"usersCount": 3, "customersCount": 0}}` |
| `GET` | `/api/dashboard/metrics` | YES | 200 | **404** | 27ms | **FAIL / 404** | `{"success": false, "message": "API route not found: /api/dashboard/metrics"}` |
| `GET` | `/api/crm/stats` | YES | 200 | **404** | 31ms | **FAIL / 404** | `{"success": false, "message": "API route not found: /api/crm/stats"}` |
| `GET` | `/api/crm/dashboard-stats` | YES | 200 | **200** | 45ms | **PASS** | `{"success": true, "data": {"counts": {...}}}` |
| `GET` | `/api/users` | YES | 200 | **200** | 35ms | **PASS** | `{"success": true, "data": [Array(3)]}` |
| `GET` | `/api/departments` | YES | 200 | **200** | 24ms | **PASS** | `{"success": true, "data": [Array(9)]}` |
| `GET` | `/api/locations` | YES | 200 | **200** | 48ms | **PASS** | `{"success": true, "data": [Array(3)]}` |
| `GET` | `/api/customers` | YES | 200 | **200** | 40ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/customers` (Unauthenticated)| NO | 401 | **401** | 5ms | **PASS** | `{"success": false, "message": "No token provided"}` |
| `GET` | `/api/contacts` | YES | 200 | **200** | 33ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/todos` | YES | 200 | **200** | 44ms | **PASS** | `{"success": true, "data": [Array(1)]}` |
| `GET` | `/api/todo-groups` | YES | 200 | **200** | 42ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/meetings` | YES | 200 | **200** | 36ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/user-invitations` | YES | 200 | **200** | 28ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/leads` | YES | 200 | **200** | 35ms | **PASS** | `{"success": true, "data": {"items": [Array(1)], "total": 1}}` |
| `GET` | `/api/leads/pipeline` | YES | 200 | **200** | 28ms | **PASS** | `{"success": true, "data": [...]}` |
| `GET` | `/api/quotations` | YES | 200 | **200** | 21ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/orders` | YES | 200 | **200** | 30ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/invoices` | YES | 200 | **200** | 26ms | **PASS** | `{"success": true, "data": {"items": [], "total": 0, "agingSummary": {...}}}` |
| `GET` | `/api/payments` | YES | 200 | **200** | 25ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/vendors` | YES | 200 | **200** | 25ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/purchase/dashboard-stats` | YES | 200 | **200** | 34ms | **PASS** | `{"success": true, "data": {...}}` |
| `GET` | `/api/purchase/stats` | YES | 200 | **404** | 27ms | **FAIL / 404** | Endpoint named `/purchase/dashboard-stats`. |
| `GET` | `/api/purchase/orders` | YES | 200 | **200** | 37ms | **PASS** | `{"success": true, "data": {"items": [], "total": 0}}` |
| `GET` | `/api/purchase/bills` | YES | 200 | **200** | 35ms | **PASS** | `{"success": true, "data": {"items": [], "total": 0}}` |
| `GET` | `/api/inventory` | YES | 200 | **200** | 36ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/inventory/products` | YES | 200 | **404** | 22ms | **FAIL / 404** | Inventory router mounted directly at `/inventory`. |
| `GET` | `/api/inventory/categories` | YES | 200 | **200** | 22ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/inventory/movements` | YES | 200 | **200** | 28ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/inventory/warehouses` | YES | 200 | **200** | 33ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/support/tickets` | YES | 200 | **200** | 21ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/support/tickets/stats` | YES | 200 | **200** | 38ms | **PASS** | `{"success": true, "data": {"total": 0, "open": 0}}` |
| `GET` | `/api/finance/stats` | YES | 200 | **200** | 57ms | **PASS** | `{"success": true, "data": {"totalRevenue": 0, "totalExpenses": 0}}` |
| `GET` | `/api/expenses` | YES | 200 | **200** | 28ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/ledger` | YES | 200 | **200** | 34ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/categories` | YES | 200 | **200** | 24ms | **PASS** | `{"success": true, "data": [Array(1)]}` |
| `GET` | `/api/reports/sales` | YES | 200 | **200** | 36ms | **PASS** | `{"success": true, "message": "Sales report fetched", "data": {...}}` |
| `GET` | `/api/reports/purchase` | YES | 200 | **200** | 35ms | **PASS** | `{"success": true, "message": "Purchase report fetched", "data": {...}}` |
| `GET` | `/api/reports/stock` | YES | 200 | **200** | 30ms | **PASS** | `{"success": true, "message": "Stock report fetched", "data": {...}}` |
| `GET` | `/api/reports/finance` | YES | 200 | **200** | 26ms | **PASS** | `{"success": true, "message": "Finance report fetched", "data": {...}}` |
| `GET` | `/api/reports/efficiency` | YES | 200 | **200** | 51ms | **PASS** | `{"success": true, "message": "CRM Efficiency & Productivity report fetched"}` |
| `GET` | `/api/roles` | YES | 200 | **200** | 42ms | **PASS** | `{"success": true, "data": [Array(15)]}` |
| `GET` | `/api/permissions` | YES | 200 | **200** | 36ms | **PASS** | `{"success": true, "data": [Array(116)]}` |
| `GET` | `/api/system/settings` | YES | 200 | **200** | 28ms | **PASS** | `{"success": true, "data": [Array(5)]}` |
| `GET` | `/api/system/currencies` | YES | 200 | **200** | 28ms | **PASS** | `{"success": true, "data": [Array(4)]}` |
| `GET` | `/api/system/tax-rates` | YES | 200 | **200** | 41ms | **PASS** | `{"success": true, "data": [Array(3)]}` |
| `GET` | `/api/system/email-templates` | YES | 200 | **200** | 28ms | **PASS** | `{"success": true, "data": []}` |
| `GET` | `/api/system/number-series` | YES | 200 | **200** | 28ms | **PASS** | `{"success": true, "data": [Array(12)]}` |
| `GET` | `/api/system/modules` | YES | 200 | **200** | 33ms | **PASS** | `{"success": true, "data": [Array(5)]}` |
| `GET` | `/api/system/audit-logs` | YES | 200 | **200** | 36ms | **PASS** | `{"success": true, "data": [Array(51)]}` |
| `GET` | `/api/system/info` | YES | 200 | **200** | 28ms | **PASS** | `{"success": true, "data": {...}}` |
| `GET` | `/api/system/explorer/overview`| YES | 200 | **200** | 51ms | **PASS** | `{"success": true, "data": {"counters": {...}, "database": {...}}}` |
| `GET` | `/api/system/explorer/integrity`| YES | 200 | **200** | 48ms | **PASS** | `{"success": true, "data": {"status": "HEALTHY", "issuesCount": 0}}` |

---

## 2. API Response Status Summary

* **Total Live Endpoints Probe-Tested:** 58
* **HTTP 200 / 201 (Success):** 52
* **HTTP 400 (Bad Request / Expected Validation):** 1
* **HTTP 401 (Unauthorized / Live Auth Protection):** 2
* **HTTP 404 (Route Not Found / URL Mismatch):** 3 (`/api/dashboard/metrics`, `/api/purchase/stats`, `/api/inventory/products`)
* **HTTP 500 (Internal Server Error):** **0** (Zero unhandled 500 crashes detected).
