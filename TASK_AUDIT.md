# TPD_CRM PHASE 8 — TODO / TASK AUDIT

**Audit Date:** August 14, 2026  
**Audited Subsystems:** Todo Creation, Editing, Deletion, Assignment, Reassignment, Status Lifecycle, Overdue Escalation, Audit Logging

---

## 1. Task Lifecycle & Operation Forensic Audit

### 1.1 Create Task
* **API:** `POST /api/todos`
* **Controller:** `backend/src/modules/todos/todos.controller.ts:61`
* **Database Model:** `Todo` (`todos` table).
* **Behavior:**
  - Extracts `creatorId` from authenticated JWT (`req.user.id`).
  - Connects `assignees` (User array).
  - Sets initial status to `'Assigned'` if assignees exist, or `'Created'` if unassigned.
  - Automatically creates in-app notifications for all assignees (`type: "task_assigned"`).
  - Dispatches assignment email via `emailService.sendTaskAssignment()`.
* **Status:** **WORKING**.

### 1.2 Edit / Update Task
* **API:** `PUT /api/todos/:id`
* **Controller:** `backend/src/modules/todos/todos.controller.ts:87`
* **Permissions & Guards:**
  - Non-admin assignees can update task progress and status for tasks assigned to them.
  - Reassigning todos to other users is restricted to administrators (`hasAdminPerm` check at line 107).
* **Progress Normalization:** Clamps progress to 0-100%. Status transitions dynamically based on progress:
  - `progress === 100` -> `status: "Completed"`
  - `progress > 0 && progress < 100` -> `status: "Partially Completed"`
  - `progress === 0` -> `status: "Assigned"` or `"In Progress"`
* **Completion Event:** If status transitions to `'Completed'`, notifies task creator (`type: "task_completed"`).
* **Status:** **WORKING**.

### 1.3 Delete Task
* **API:** `DELETE /api/todos/:id`
* **Controller:** `backend/src/modules/todos/todos.controller.ts:144`
* **Permissions:** Guarded by `todo.delete` permission / Super Admin role.
* **Database Action:** Executes `prisma.todo.delete({ where: { id } })`.
* **Status:** **WORKING**.

### 1.4 Task Assignment & Reassignment
* **Initial Assignment:** Connects users via Prisma `assignees: { connect: [...] }` join table `_TodoAssignees`.
* **Reassignment Protection:** [todos.controller.ts:107-113](file:///c:/Users/ProBook/Desktop/TPD_CRM/backend/src/modules/todos/todos.controller.ts#L107-L113) enforces:
  ```typescript
  if (assigneeIds !== undefined && !hasAdminPerm) {
    const currentAssigneeIds = existing.assignees.map(a => a.id).sort();
    const newAssigneeIds = [...assigneeIds].sort();
    if (JSON.stringify(currentAssigneeIds) !== JSON.stringify(newAssigneeIds)) {
      throw { status: 403, message: 'Reassigning todos requires administrative permissions' };
    }
  }
  ```
* **Status:** **WORKING & SECURED**.

### 1.5 Task Status States & Auto-Overdue Escalation
The system supports the following exact status states:
1. **Created:** Unassigned new task.
2. **Assigned:** Task assigned to one or more staff members.
3. **In Progress:** Assignee commenced task.
4. **Partially Completed:** Progress between 1% and 99%.
5. **Completed:** Progress = 100%.
6. **Cancelled:** Explicitly cancelled.
7. **Overdue (Automated Escalation):**
   - Implemented in `todos.controller.ts:12-15`:
   ```typescript
   await prisma.todo.updateMany({
     where: { 
       dueDate: { lt: new Date() }, 
       progress: { lt: 100 }, 
       status: { notIn: ['Completed', 'Cancelled', 'Overdue'] } 
     },
     data: { status: 'Overdue' },
   });
   ```
   - Whenever any user opens or queries the Todos list, all expired incomplete tasks across the system are automatically transitioned to `Overdue`.
* **Status:** **WORKING**.

### 1.6 Audit Logs for Tasks
* State changes (POST, PUT, DELETE) pass through `auditMiddleware` (`backend/src/middleware/audit.middleware.ts`), recording action type (`CREATE`, `UPDATE`, `DELETE`), module (`todos`), user ID, IP address, and payload into `audit_logs` table.
* **Status:** **WORKING**.

---

## 2. Task Audit Summary Matrix

| Capability | Supported | Enforcement Mechanism | State |
|---|:---:|---|---|
| **Create Task** | YES | `POST /api/todos` with creator ID binding | **WORKING** |
| **Edit Task** | YES | `PUT /api/todos/:id` with permission check | **WORKING** |
| **Delete Task** | YES | `DELETE /api/todos/:id` | **WORKING** |
| **Assign Users** | YES | Many-to-many `_TodoAssignees` relation | **WORKING** |
| **Reassign Guard** | YES | Strict admin-only check on assignee modifications | **WORKING** |
| **Open / Created Status** | YES | Default initial state | **WORKING** |
| **In Progress Status** | YES | Manual state change | **WORKING** |
| **Partial Completion** | YES | Automatic when progress > 0% and < 100% | **WORKING** |
| **Completed Status** | YES | Automatic when progress = 100% | **WORKING** |
| **Overdue Escalation** | YES | Automatic database update on list query | **WORKING** |
| **Assignee Notification** | YES | In-app notification + Resend email hook | **WORKING** |
| **Creator Notification**| YES | Triggered upon task completion | **WORKING** |
| **Security Audit Logs** | YES | Automatic via Express audit middleware | **WORKING** |
