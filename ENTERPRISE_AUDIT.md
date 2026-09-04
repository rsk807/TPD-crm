# TPD_CRM Enterprise Discovery Audit

Audited 2026-08-14 by static inspection only. No application, migration, install, or test was run.

## Working modules

- Authentication: login/logout/current user, password hashing, live account checks in permission guards.
- RBAC: database roles and permissions, Super Admin bypass, route-level guards on most business routes.
- Users, roles, permissions, departments, locations, invitations.
- Customers, contacts, leads, todos and todo groups: persisted CRUD with ownership filtering.
- Sales, purchase, inventory, finance, expenses, ledger, vendors and support tickets.
- Audit middleware: successful mutations and denied mutations are persisted with actor and IP.
- Dashboard and reports: database-backed aggregation; no generated chart values in backend.
- Data Explorer: live counts, recent audit activity and basic orphan checks.

## Partially working modules

- Leads: persisted lifecycle stages exist, but no timeline, interaction entities or atomic conversion workflow.
- Customers: contacts and tickets are linked; leads, meetings, calls, tasks, notes, invoices and documents are not relationally connected.
- Todos: assignment and completion exist; progress, overdue transition, creator, notifications and activity links are absent.
- Notifications: password-reset notifications exist; archive/delete lifecycle, reminder generation and general CRM events are absent.
- Reporting: real data is used, but average sales cycle and attendance are unavailable because source fields/entities do not exist.
- Operations Center: UI consumes live system counts, but API/auth/SMTP/notification/audit health is incomplete.
- Audit logs: actor/action/module/details/IP exist; record ID and structured old/new values are absent.
- Email: templates exist; no SMTP transport or configuration health contract.

## Broken modules

- Startup security silently falls back to `supersecret` and continues after database connection failure.
- `GET /reports/efficiency` has no permission guard.
- Data Explorer routes rely on role names from the JWT instead of a live permission guard.
- `GET /system/number-series/next/:key` has no module permission check.
- Stock report dereferences an optional warehouse without a null guard.

## UI-only modules

- `src/pages/Leads.tsx` uses an in-file lead array instead of the lead API.
- `src/pages/Todos.tsx` uses Firestore and can seed sample tasks, separate from the Prisma todo backend.
- Customer 360, calendar/meetings, general CRM activity timeline, documents and reminders have no complete backend contract.

## Mock data modules

- `src/pages/Leads.tsx`: `MOCK_LEADS` powers the board and AI insights.
- `src/pages/Todos.tsx`: `initialTodos` creates sample Firestore records.
- `src/pages/purchase/PurchaseDashboard.tsx`: export is explicitly mock logic.
- `src/pages/finance/ExpenseCreate.tsx`: creator is hardcoded as `Current User`.
- Seed and simulation scripts intentionally create sample data and must never run in production startup.

## Under development / placeholders

- `backend/src/routes/index.ts` registers a placeholder documentation response.
- `src/pages/Customers.tsx` contains pagination placeholder markup.
- No meeting/calendar, reminder, opportunity, document, or lead conversion backend module exists.

## Relationship integrity findings

- Present: user-role-permission, lead-owner, customer-owner/contact/ticket, notification-user, audit-user, todo-assignees.
- Missing: customer-leads, customer/lead activities, customer/lead tasks, meetings, notes, documents, invoice-customer FK, audit structured record changes.
- Optional relations currently permit unassigned leads, unassigned tasks, contacts without customers, notifications without recipients and audit logs without actors. Some are valid system states, but they must be reported rather than silently treated as healthy.

## RBAC matrix (intended backend scope)

| Role | Scope |
|---|---|
| Super Admin | Full access |
| Admin | Administrative access except Super Admin assignment/protection |
| Manager | Team-owned CRM and reporting data |
| Sales | Assigned sales/customer/task data |
| Support | Assigned tickets/customer context |
| Finance | Finance, invoice, payment and finance reports |
| HR | Users/departments allowed by granted permissions |

Backend access is permission-driven; role names describe intended bundles and must be seeded accordingly.
