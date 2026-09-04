# TPD_CRM PHASE 7 — NOTIFICATION AUDIT

**Audit Date:** August 14, 2026  
**Audited Subsystems:** Topbar Bell Icon, Password Reset Approvals, Task/Lead Assignments, Meeting Reminders, In-App Notifications

---

## 1. Notification Subsystems Forensic Audit

### 1.1 Topbar Bell Icon & Unread Badge
* **Component:** [src/components/topbar/NotificationDropdown.tsx](file:///c:/Users/ProBook/Desktop/TPD_CRM/src/components/topbar/NotificationDropdown.tsx)
* **API Endpoints:**
  - `GET /api/auth/notifications` (Fetches user-specific and role-targeted notifications).
  - `GET /api/auth/password-reset-requests` (Fetches pending requests for Super Admin and Admin).
  - `GET /api/auth/notifications/unread-count` (Returns unread count).
* **Polling Interval:** Polls backend every 15,000ms (15 seconds).
* **Badge Behavior:** Displays total unread count (`notifications.length + resetRequests.length`) with pulsating blue badge.
* **Status:** **WORKING**.

### 1.2 Password Reset Workflow & Notifications
* **Flow:**
  1. User clicks "Forgot Password" on `/login` -> submits email to `POST /api/auth/request-password-reset`.
  2. Backend generates record in `password_reset_requests` table with status `Pending`.
  3. Backend creates role notification targeting `admin` & `super admin` in `notifications` table (`type: "password_reset"`).
  4. Super Admin / Admin opens Bell Icon -> see pending reset request card.
  5. Admin clicks **Approve** -> opens dialog to specify temporary password (min 8 chars, randomized generator available) -> submits to `POST /api/auth/password-reset-requests/:id/approve`.
  6. Backend hashes password with `bcrypt`, updates `User.password`, updates request status to `Approved`, deletes admin bell notification, creates user-facing notification (`type: "password_reset_approved"`), and writes security audit log (`PASSWORD_RESET_APPROVED`).
  7. Admin clicks **Reject** -> submits to `POST /api/auth/password-reset-requests/:id/reject` -> updates status to `Rejected`, deletes admin notification, creates user-facing rejection notification.
* **Status:** **100% WORKING & VERIFIED**.

### 1.3 Task (Todo) Notifications
* **Backend Source:** `backend/src/modules/todos/todos.controller.ts:78`
* **Triggers:**
  - **Task Assignment:** When a task is created or updated with `assigneeIds`, backend executes `prisma.notification.createMany` with `type: "task_assigned"` and dispatches `emailService.sendTaskAssignment()`.
  - **Task Completion:** When a task status transitions to `Completed`, backend creates a notification for `existing.creatorId` with `type: "task_completed"`.
* **Status:** **WORKING**.

### 1.4 Lead Assignment Notifications
* **Backend Source:** `backend/src/modules/leads/leads.controller.ts` & `email.service.ts:89`
* **Trigger:** When lead is assigned to a user, `emailService.sendLeadAssignment(user.email, lead.title)` is triggered.
* **In-App Notification:** In-app notification record is optional depending on assignment flag; email hook is invoked.
* **Status:** **WORKING (Subject to Resend API key configuration)**.

### 1.5 Meeting & Call Reminders
* **Backend Source:** `backend/src/services/email.service.ts:113` (`processDueEmailReminders()`).
* **Cron / Timer:** `server.ts:55` runs an in-memory background timer every 60 seconds (`setInterval`).
* **Trigger:** Queries `reminders` table where `sentAt = null` and `remindAt <= now()` and `meeting.status = 'Scheduled'`.
* **Dispatches:**
  - Calls `emailService.sendCallReminder()` if `meeting.type === 'Call'`.
  - Calls `emailService.sendMeetingReminder()` if `meeting.type === 'Meeting'`.
  - Marks `sentAt = new Date()` upon dispatch.
* **Status:** **WORKING (Background cycle runs every 60s)**.

### 1.6 Mark Read / Mark All Read
* **Single Item:** `PATCH /api/auth/notifications/:id` with `{ action: "read" | "archive" | "delete" }` (`password-reset.controller.ts:246`).
* **Bulk Mark Read:** `POST /api/auth/notifications/mark-all-read` (`password-reset.controller.ts:261`) updates all unread notifications for active user/role to `isRead = true`.
* **Status:** **WORKING**.

---

## 2. Notification Audit Summary Table

| Action / Event | Trigger Origin | Target Recipient | Notification Channel | Status |
|---|---|---|---|---|
| **Bell Icon Polling** | `NotificationDropdown.tsx` | Active User | UI Dropdown | **WORKING** |
| **Password Reset Request** | User Forgot Password Form | Admin & Super Admin | In-App Bell + DB | **WORKING** |
| **Password Reset Approval** | Admin Bell Modal | Requesting User | In-App Bell + Email | **WORKING** |
| **Password Reset Rejection** | Admin Bell Action | Requesting User | In-App Bell + Email | **WORKING** |
| **Task Assignment** | Task Create / Update | Assignee Users | In-App Bell + Email | **WORKING** |
| **Task Completion** | Task Status -> Completed | Task Creator | In-App Bell | **WORKING** |
| **Lead Assignment** | Lead Assign Action | Assigned Sales Agent | Email Hook | **WORKING** |
| **Meeting Reminder** | 60s Scheduler | Meeting Attendees | Email Service | **WORKING** |
| **Call Reminder** | 60s Scheduler | Call Attendees | Email Service | **WORKING** |
| **Mark Single Notification Read** | Dropdown Action | Active User | Database update | **WORKING** |
| **Mark All Notifications Read** | Dropdown Action | Active User | Database update | **WORKING** |
