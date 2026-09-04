import prisma from '../backend/src/prisma/index.js';

async function forensicScan() {
  console.log('=== FULL FORENSIC DATABASE SCAN ===\n');

  // 1. Scan Users
  const users = await prisma.user.findMany({
    include: {
      roles: true,
      department: true,
      location: true,
      _count: {
        select: {
          assignedLeads: true,
          assignedContacts: true,
          assignedCustomers: true,
          assignedTickets: true,
          createdTodos: true,
          todos: true,
          createdMeetings: true,
          meetingAttendees: true,
          assignedFollowUps: true,
          createdFollowUps: true,
          notifications: true,
          auditLogs: true,
          passwordResetRequests: true
        }
      }
    }
  });

  console.log(`Total Users in DB: ${users.length}`);
  for (const u of users) {
    console.log(`- User [${u.id}] ${u.email} | Name: "${u.firstName} ${u.lastName}" | Active: ${u.isActive} | Status: ${u.status} | Deleted: ${u.deletedAt} | Roles: [${u.roles.map(r => r.name).join(', ')}]`);
    console.log(`  Counts: Leads=${u._count.assignedLeads}, Contacts=${u._count.assignedContacts}, Custs=${u._count.assignedCustomers}, Tickets=${u._count.assignedTickets}, TodosCreated=${u._count.createdTodos}, TodosAssigned=${u._count.todos}, FollowUpsAssigned=${u._count.assignedFollowUps}, Notifs=${u._count.notifications}, Audits=${u._count.auditLogs}`);
  }

  // 2. Scan Notifications
  const notifs = await prisma.notification.findMany({
    include: { user: true }
  });
  console.log(`\nTotal Notifications: ${notifs.length}`);
  for (const n of notifs) {
    console.log(`- Notif [${n.id}] Type: ${n.type} | User: ${n.userId ? `${n.user?.email || 'DANGLING USER'}` : `None (Role: ${n.targetRole})`} | ReqId: ${n.requestId} | Read: ${n.isRead} | Title: "${n.title}" | Msg: "${n.message.substring(0, 40)}..."`);
  }

  // 3. Scan Dangling References
  const userIds = new Set(users.map(u => u.id));
  
  // Leads
  const leads = await prisma.lead.findMany();
  const danglingLeads = leads.filter(l => l.assignedUserId && !userIds.has(l.assignedUserId));
  console.log(`\nLeads Total: ${leads.length}, Dangling assignedUser: ${danglingLeads.length}`);

  // Contacts
  const contacts = await prisma.contact.findMany();
  const danglingContacts = contacts.filter(c => c.assignedUserId && !userIds.has(c.assignedUserId));
  console.log(`Contacts Total: ${contacts.length}, Dangling assignedUser: ${danglingContacts.length}`);

  // Customers
  const customers = await prisma.customer.findMany();
  const danglingCustomers = customers.filter(c => c.assignedUserId && !userIds.has(c.assignedUserId));
  console.log(`Customers Total: ${customers.length}, Dangling assignedUser: ${danglingCustomers.length}`);

  // Todos
  const todos = await prisma.todo.findMany({ include: { assignees: true } });
  const danglingTodoCreators = todos.filter(t => t.creatorId && !userIds.has(t.creatorId));
  console.log(`Todos Total: ${todos.length}, Dangling creatorId: ${danglingTodoCreators.length}`);

  // FollowUps
  const followUps = await prisma.followUp.findMany();
  const danglingFollowUpAssignees = followUps.filter(f => f.assignedTo && !userIds.has(f.assignedTo));
  const danglingFollowUpCreators = followUps.filter(f => f.createdBy && !userIds.has(f.createdBy));
  console.log(`FollowUps Total: ${followUps.length}, Dangling assignedTo: ${danglingFollowUpAssignees.length}, Dangling createdBy: ${danglingFollowUpCreators.length}`);

  // Tickets
  const tickets = await prisma.ticket.findMany();
  const danglingTickets = tickets.filter(t => t.assignedUserId && !userIds.has(t.assignedUserId));
  console.log(`Tickets Total: ${tickets.length}, Dangling assignedUser: ${danglingTickets.length}`);

  // Meetings
  const meetings = await prisma.meeting.findMany({ include: { attendees: true } });
  const danglingMeetingCreators = meetings.filter(m => m.creatorId && !userIds.has(m.creatorId));
  console.log(`Meetings Total: ${meetings.length}, Dangling creatorId: ${danglingMeetingCreators.length}`);

  // Audit Logs
  const auditLogs = await prisma.auditLog.findMany();
  const danglingAuditLogs = auditLogs.filter(a => a.userId && !userIds.has(a.userId));
  console.log(`AuditLogs Total: ${auditLogs.length}, Dangling userId: ${danglingAuditLogs.length}`);

  // Password Reset Requests
  const resetRequests = await prisma.passwordResetRequest.findMany();
  const danglingResetRequests = resetRequests.filter(r => (!userIds.has(r.userId)) || (r.approverId && !userIds.has(r.approverId)));
  console.log(`PasswordResetRequests Total: ${resetRequests.length}, Dangling user/approver: ${danglingResetRequests.length}`);

  // Roles & Permissions
  const roles = await prisma.role.findMany({ include: { permissions: { include: { permission: true } }, users: true } });
  console.log(`\nRoles Total: ${roles.length}`);
  for (const r of roles) {
    console.log(`- Role [${r.id}] "${r.name}" (${r.users.length} users, ${r.permissions.length} perms)`);
  }

  const permissions = await prisma.permission.findMany();
  console.log(`Permissions Total: ${permissions.length}`);

  await prisma.$disconnect();
}

forensicScan().catch(err => {
  console.error('Forensic scan failed:', err);
  process.exit(1);
});
