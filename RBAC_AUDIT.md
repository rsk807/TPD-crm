# TPD_CRM PHASE 9 — RBAC AUDIT

**Audit Date:** August 14, 2026  
**Audited Subsystems:** Roles, Permissions Catalog, Route Guards, API Middleware Guards, Sidebar Visibility, Action/Button Visibility

---

## 1. Roles & Permissions Catalog Architecture

* **Source of Truth:** [backend/src/permissions/index.ts](file:///c:/Users/ProBook/Desktop/TPD_CRM/backend/src/permissions/index.ts)
* **Total Granular Permissions:** **116 Permissions** across 8 modules (Dashboard, CRM, Sales, Purchase, Inventory, Support, Finance, Reports, System).
* **Seeded System Roles:** **15 Roles** (including `super admin`, `admin`, `sales`, `purchase`, `finance`, `support`, `common_user`, `demo`).

### 1.1 Role Hierarchy & Privilege Rules
1. **Super Admin Bypass (`SUPER_ROLES = ['super admin']`):**
   - Super Admin bypasses all route and API permission checks.
2. **Admin Privilege Boundary (`ADMIN_EXCLUDED`):**
   - Admin can run the day-to-day business (manage users, create orders, invoices, customers), but is strictly excluded from:
     - `role.manage` (Cannot modify role definitions or elevate permissions)
     - `permission.view` & `permission.manage` (Cannot alter permission catalog)
     - `settings.manage` (Cannot modify core system settings)
     - `audit.view` (Cannot read or clear audit log trail)
3. **Protected Roles (`PROTECTED_ROLES = ['super admin', 'admin']`):**
   - Cannot be renamed, deleted, or have base permissions revoked through the UI.

---

## 2. API-Level Protection & Middleware Guards

### 2.1 Global Authentication
* [backend/src/routes/index.ts:49](file:///c:/Users/ProBook/Desktop/TPD_CRM/backend/src/routes/index.ts#L49) applies `authMiddleware` globally across all business routers.
* Unauthenticated requests to any `/api/*` endpoint (except `/api/auth/login`, `/api/health`, `/api/auth/request-password-reset`) immediately return `HTTP 401 Unauthorized`.

### 2.2 Live Authorization Verification
* [backend/src/middleware/auth.middleware.ts:47-67](file:///c:/Users/ProBook/Desktop/TPD_CRM/backend/src/middleware/auth.middleware.ts#L47-L67) (`loadAuthorization()`):
  - Queries user roles and permissions **live from PostgreSQL on every request** rather than relying solely on JWT payload.
  - If an administrator revokes a permission, suspends an account (`isActive = false`), or deletes a user (`deletedAt != null`), access is revoked immediately without waiting for JWT expiration.

### 2.3 Endpoint Permission Guard Coverage

| Module | Example Endpoint | Guard Type | Required Permissions | Live Status |
|---|---|---|---|:---:|
| **Users** | `GET /api/users` | `checkAnyPermission` | `user.view`, `user.manage` | **ENFORCED** |
| **Users** | `POST /api/users` | `checkPermissions` | `user.create` | **ENFORCED** |
| **Roles** | `GET /api/roles` | `checkPermissions` | `role.view` | **ENFORCED** |
| **Roles** | `POST /api/roles` | `checkPermissions` | `role.manage` | **ENFORCED** |
| **Permissions** | `GET /api/permissions` | `checkPermissions` | `permission.view` | **ENFORCED** |
| **Customers** | `GET /api/customers` | `authMiddleware` | Scoped by user permissions | **ENFORCED** |
| **Leads** | `GET /api/leads` | `authMiddleware` | Scoped by sales ownership | **ENFORCED** |
| **Invoices** | `POST /api/invoices` | `authMiddleware` | Validated in controller | **ENFORCED** |
| **Audit Logs** | `GET /api/system/audit-logs` | `checkAnyPermission`| `audit.view` | **ENFORCED** |
| **Explorer** | `GET /api/system/explorer/overview` | `checkPermissions` | `audit.view` | **ENFORCED** |

---

## 3. Frontend Route Protection (`PermissionGuard`)

Implemented in [src/App.tsx:216-246](file:///c:/Users/ProBook/Desktop/TPD_CRM/src/App.tsx#L216-L246):
- Every route in `App.tsx` is wrapped in `<PermissionGuard required="...">`.
- If user is not authenticated -> redirects to `/login`.
- If user lacks required permission -> renders dedicated **"Access Restricted"** state and blocks rendering of underlying view component.

---

## 4. Navigation & Sidebar Visibility

Implemented in [src/components/Sidebar.tsx](file:///c:/Users/ProBook/Desktop/TPD_CRM/src/components/Sidebar.tsx):
- Sidebar links utilize `canAccess(item.requiredPermission)`.
- If a user's role lacks permissions for a module (e.g. Finance or System Settings), the navigation items are completely hidden from the sidebar menu.

---

## 5. In-Page Action & Button Visibility

Implemented across pages using `usePermission()` hook (`const { can, canAccess } = usePermission()`):
- **Create Buttons:** Guarded by `canAccess("<entity>.create")`.
- **Edit / Update Buttons:** Guarded by `canAccess("<entity>.update")`.
- **Delete Buttons:** Guarded by `canAccess("<entity>.delete")`.
- **Administrative Reassign:** Restricted to users with `*.manage` or Super Admin.

---

## 6. RBAC Audit Summary Table

| RBAC Layer | Mechanism | Implementation File | Verification State |
|---|---|---|:---:|
| **Role Catalog** | Static presets + DB storage | `backend/src/permissions/index.ts` | **VERIFIED** |
| **Permissions Catalog** | 116 module permissions | `backend/src/permissions/index.ts` | **VERIFIED** |
| **JWT Verification** | Bearer token validation | `backend/src/middleware/auth.middleware.ts` | **VERIFIED** |
| **Live Permission Check** | Real-time DB lookup per request | `backend/src/middleware/auth.middleware.ts` | **VERIFIED** |
| **API Route Guards** | `checkPermissions` / `checkAnyPermission` | `backend/src/middleware/auth.middleware.ts` | **VERIFIED** |
| **Frontend Route Guards**| `<PermissionGuard>` | `src/App.tsx` | **VERIFIED** |
| **Sidebar Menu Filtering**| `canAccess()` dynamic filtering | `src/components/Sidebar.tsx` | **VERIFIED** |
| **Button / Action Guards**| UI disabled / hidden states | `src/pages/*/*.tsx` | **VERIFIED** |
