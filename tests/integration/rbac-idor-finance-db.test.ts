import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import type { Server } from 'node:http';
import { Prisma, PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import express from 'express';
import type { ExtendedPrismaClient } from '../../backend/src/prisma/index.js';

dotenv.config({ quiet: true });

function deriveTestDbUrl(): { testDbUrl: string; adminDbUrl: string } {
  const baseRaw = process.env.DATABASE_URL;
  if (!baseRaw) {
    throw new Error('DATABASE_URL must be configured in environment to run PostgreSQL integration tests.');
  }
  const testUrl = new URL(baseRaw);
  testUrl.pathname = '/crm_db_test';
  testUrl.searchParams.set('connection_limit', '10');
  testUrl.searchParams.set('pool_timeout', '20');

  const adminUrl = new URL(baseRaw);
  adminUrl.pathname = '/postgres';

  return {
    testDbUrl: testUrl.toString(),
    adminDbUrl: adminUrl.toString(),
  };
}

let prisma!: ExtendedPrismaClient;
let server: Server;
let baseUrl = '';

let superToken = '';
let adminToken = '';
let fakeAdminToken = '';
let repAToken = '';
let repBToken = '';

let superUserId = '';
let adminRoleId = '';
let superRoleId = '';
let salesRoleId = '';
let repAId = '';
let repBId = '';
let customerAId = '';
let vendorId = '';
let warehouseId = '';
let productId = '';
let expenseCategoryId = '';

interface ApiResult<T = Record<string, unknown>> {
  status: number;
  body: {
    success?: boolean;
    message?: string;
    data?: T;
    error?: string;
    [key: string]: unknown;
  };
}

async function apiCall<T = Record<string, unknown>>(
  method: string,
  path: string,
  token?: string,
  payload?: unknown
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (payload !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
  });

  const text = await res.text();
  let parsed: Record<string, unknown>;
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = { raw: text };
  }
  return { status: res.status, body: parsed };
}

async function loginAs(email: string, password: string): Promise<string> {
  const res = await apiCall<{ token: string }>('POST', '/api/auth/login', undefined, {
    email,
    password,
  });
  expect(res.status).toBe(200);
  const token = res.body.data?.token;
  expect(typeof token).toBe('string');
  return token as string;
}

describe('TPD_CRM integration: Auth, RBAC, IDOR, Decimal & Concurrency', () => {
  beforeAll(async () => {
    const { testDbUrl, adminDbUrl } = deriveTestDbUrl();

    // Ensure test database exists without ever mutating main crm_db
    const adminClient = new PrismaClient({ datasources: { db: { url: adminDbUrl } } });
    try {
      const existing = await adminClient.$queryRaw<Array<{ datname: string }>>`
        SELECT datname FROM pg_database WHERE datname = 'crm_db_test'
      `;
      if (existing.length === 0) {
        await adminClient.$executeRawUnsafe('CREATE DATABASE "crm_db_test"');
      }
    } finally {
      await adminClient.$disconnect();
    }

    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = testDbUrl;
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
    }

    // Reproducible migration deploy check on isolated test database
    execSync('bunx prisma migrate deploy', {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: testDbUrl },
      stdio: 'pipe',
    });

    const prismaMod = await import('../../backend/src/prisma/index.js');
    prisma = await prismaMod.reconfigurePrisma(testDbUrl);

    const dbCheck = await prisma.$queryRaw<Array<{ db: string }>>`SELECT current_database() AS db`;
    if (dbCheck[0]?.db !== 'crm_db_test') {
      throw new Error(`Safety abort: expected crm_db_test, connected to ${dbCheck[0]?.db}`);
    }

    // Clean test DB cleanly inside crm_db_test only
    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
    `;
    if (tables.length > 0) {
      const quoted = tables.map((t) => `"${t.tablename}"`).join(', ');
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE`);
    }

    const { PERMISSIONS } = await import('../../backend/src/permissions/index.js');
    const permRecords = await Promise.all(
      PERMISSIONS.map((p) =>
        prisma.permission.upsert({
          where: { name: p.name },
          update: { module: p.module, description: p.description },
          create: p,
        })
      )
    );
    const permByName = new Map(permRecords.map((p) => [p.name, p.id]));

    const createRole = async (name: string, permNames: string[], description: string) => {
      const role = await prisma.role.create({
        data: { name, description },
      });
      const validIds = permNames
        .map((n) => permByName.get(n))
        .filter((id): id is string => Boolean(id));
      if (validIds.length > 0) {
        await prisma.rolePermission.createMany({
          data: validIds.map((permissionId) => ({ roleId: role.id, permissionId })),
          skipDuplicates: true,
        });
      }
      return role;
    };

    const superRole = await createRole('Super Admin', PERMISSIONS.map((p) => p.name), 'Root role');
    superRoleId = superRole.id;

    const adminRole = await createRole(
      'Admin',
      [
        'dashboard.view',
        'user.view',
        'user.create',
        'user.update',
        'user.delete',
        'role.view',
        'settings.view',
        'audit.view',
      ],
      'Standard administrator'
    );
    adminRoleId = adminRole.id;

    const fakeAdminRole = await createRole(
      'Customer Admin',
      ['dashboard.view', 'customer.view'],
      'Role containing substring admin — must NOT grant admin bypass'
    );

    const salesRole = await createRole(
      'Sales Rep',
      [
        'dashboard.view',
        'lead.view',
        'lead.create',
        'lead.update',
        'lead.delete',
        'customer.view',
        'customer.create',
        'customer.update',
        'customer.delete',
        'contact.view',
        'contact.create',
        'contact.update',
        'contact.delete',
        'ticket.view',
        'ticket.create',
        'ticket.update',
        'todo.view',
        'todo.create',
        'todo.update',
        'todo.delete',
        'meeting.view',
        'meeting.create',
        'meeting.update',
        'order.view',
        'order.create',
        'order.update',
        'invoice.view',
        'invoice.create',
        'invoice.update',
        'payment.view',
        'payment.create',
        'vendor.view',
        'vendor.create',
        'purchase_order.view',
        'purchase_order.create',
        'purchase_order.manage',
        'bill.view',
        'bill.create',
        'bill.update',
        'stock.view',
        'stock.manage',
        'product.view',
        'expense.view',
        'expense.create',
        'ledger.view',
        'ledger.create',
      ],
      'Scoped sales operator'
    );
    salesRoleId = salesRole.id;

    const pwHash = await bcrypt.hash('TestPass!2026', 8);

    const superUser = await prisma.user.create({
      data: {
        email: 'super@tpd-test.local',
        firstName: 'Super',
        lastName: 'Root',
        password: pwHash,
        isActive: true,
        loginAccess: true,
        status: 'Active',
        roles: { connect: [{ id: superRole.id }] },
      },
    });
    superUserId = superUser.id;

    await prisma.user.create({
      data: {
        email: 'admin@tpd-test.local',
        firstName: 'Admin',
        lastName: 'Operator',
        password: pwHash,
        isActive: true,
        loginAccess: true,
        status: 'Active',
        roles: { connect: [{ id: adminRole.id }] },
      },
    });

    await prisma.user.create({
      data: {
        email: 'fakeadmin@tpd-test.local',
        firstName: 'Fake',
        lastName: 'Admin',
        password: pwHash,
        isActive: true,
        loginAccess: true,
        status: 'Active',
        roles: { connect: [{ id: fakeAdminRole.id }] },
      },
    });

    const repA = await prisma.user.create({
      data: {
        email: 'repa@tpd-test.local',
        firstName: 'Rep',
        lastName: 'Alpha',
        password: pwHash,
        isActive: true,
        loginAccess: true,
        status: 'Active',
        roles: { connect: [{ id: salesRole.id }] },
      },
    });
    repAId = repA.id;

    const repB = await prisma.user.create({
      data: {
        email: 'repb@tpd-test.local',
        firstName: 'Rep',
        lastName: 'Beta',
        password: pwHash,
        isActive: true,
        loginAccess: true,
        status: 'Active',
        roles: { connect: [{ id: salesRole.id }] },
      },
    });
    repBId = repB.id;

    // Seed supporting domain records
    await prisma.numberSeries.createMany({
      data: [
        { name: 'Invoice', prefix: 'INV-', lastNumber: 0, padding: 4 },
        { name: 'Order', prefix: 'ORD-', lastNumber: 0, padding: 4 },
        { name: 'Receipt', prefix: 'RCP-', lastNumber: 0, padding: 4 },
        { name: 'Ticket', prefix: 'TCK-', lastNumber: 0, padding: 4 },
        { name: 'Purchase Order', prefix: 'PO-', lastNumber: 0, padding: 4 },
        { name: 'Goods Receipt', prefix: 'GRN-', lastNumber: 0, padding: 4 },
        { name: 'Vendor Bill', prefix: 'BILL-', lastNumber: 0, padding: 4 },
      ],
    });

    const cat = await prisma.category.create({
      data: { name: 'Software Licenses', type: 'expense', description: 'Test expenses' },
    });
    expenseCategoryId = cat.id;

    const wh = await prisma.warehouse.create({
      data: { name: 'Main Warehouse', location: 'Bengaluru Hub' },
    });
    warehouseId = wh.id;

    const prod = await prisma.inventory.create({
      data: {
        sku: 'SKU-TEST-001',
        name: 'Enterprise Widget',
        warehouseId: wh.id,
        currentStock: 10,
        minimumStock: 2,
        reorderLevel: 4,
        costPrice: new Prisma.Decimal('40.00'),
        sellingPrice: new Prisma.Decimal('100.00'),
        status: 'In Stock',
      },
    });
    productId = prod.id;

    const vendor = await prisma.vendor.create({
      data: { name: 'Test Supplier Inc', contactPerson: 'Sam Supplier', email: 'vendor@tpd-test.local' },
    });
    vendorId = vendor.id;

    const customerA = await prisma.customer.create({
      data: {
        name: 'Acme Alpha Client',
        companyName: 'Acme Alpha Pvt Ltd',
        email: 'alpha@client-test.local',
        assignedUserId: repAId,
      },
    });
    customerAId = customerA.id;

    // Mount isolated Express API server
    const [{ default: apiRoutes }, { pathSanitizationMiddleware }, { errorMiddleware }] = await Promise.all([
      import('../../backend/src/routes/index.js'),
      import('../../backend/src/middleware/security.middleware.js'),
      import('../../backend/src/middleware/error.middleware.js'),
    ]);

    const app = express();
    app.use(pathSanitizationMiddleware);
    app.use(express.json({ limit: '2mb' }));
    app.use('/api', apiRoutes);
    app.use(errorMiddleware);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    [superToken, adminToken, fakeAdminToken, repAToken, repBToken] = await Promise.all([
      loginAs('super@tpd-test.local', 'TestPass!2026'),
      loginAs('admin@tpd-test.local', 'TestPass!2026'),
      loginAs('fakeadmin@tpd-test.local', 'TestPass!2026'),
      loginAs('repa@tpd-test.local', 'TestPass!2026'),
      loginAs('repb@tpd-test.local', 'TestPass!2026'),
    ]);
  }, 60_000);

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      if (server) {
        server.close(() => resolve());
      } else {
        resolve();
      }
    });
    if (prisma) {
      await prisma.$disconnect();
    }
  });

  test('Authentication, inactive account revocation, path sanitization, and non-admin role isolation', async () => {
    // Missing or malformed token -> 401
    const unauth = await apiCall('GET', '/api/users');
    expect(unauth.status).toBe(401);

    // Role containing substring "admin" ("Customer Admin") gets NO bypass on admin endpoints
    const fakeUsers = await apiCall('GET', '/api/users', fakeAdminToken);
    expect(fakeUsers.status).toBe(403);

    const fakeAudit = await apiCall('GET', '/api/system/audit-logs', fakeAdminToken);
    expect(fakeAudit.status).toBe(403);

    const fakeHealthDetails = await apiCall('GET', '/api/health/details', fakeAdminToken);
    expect(fakeHealthDetails.status).toBe(403);

    // Regular Admin cannot access /api/health/details either (Super Admin only)
    const adminHealthDetails = await apiCall('GET', '/api/health/details', adminToken);
    expect(adminHealthDetails.status).toBe(403);

    const superHealthDetails = await apiCall('GET', '/api/health/details', superToken);
    expect(superHealthDetails.status).toBe(200);

    // Legacy support ticket seed endpoint is removed (cannot wipe database)
    const seedRes = await apiCall('POST', '/api/support/tickets/seed', superToken, {});
    expect(seedRes.status).toBe(404);

    // Path traversal & invalid URL encoding rejected cleanly without 500
    const badEncoding = await fetch(`${baseUrl}/api/users/%E0%A4%A`, {
      headers: { Authorization: `Bearer ${superToken}` },
    });
    expect(badEncoding.status).toBe(400);

    // Deactivating a user revokes both existing JWTs and new logins
    const pwHash = await bcrypt.hash('TempPass!2026', 8);
    const victim = await prisma.user.create({
      data: {
        email: 'deactivated@tpd-test.local',
        firstName: 'Deactivated',
        lastName: 'User',
        password: pwHash,
        isActive: true,
        loginAccess: true,
        status: 'Active',
        roles: { connect: [{ id: salesRoleId }] },
      },
    });
    const issuedToken = await loginAs('deactivated@tpd-test.local', 'TempPass!2026');
    await prisma.user.update({ where: { id: victim.id }, data: { isActive: false } });

    const withOldToken = await apiCall('GET', '/api/auth/me', issuedToken);
    expect([401, 403]).toContain(withOldToken.status);

    const relogin = await apiCall('POST', '/api/auth/login', undefined, {
      email: 'deactivated@tpd-test.local',
      password: 'TempPass!2026',
    });
    expect([401, 403]).toContain(relogin.status);
  });

  test('Privilege escalation blocks: Admin cannot touch Super Admin or invite privileged roles', async () => {
    // Admin cannot create a user with Super Admin role
    const createSuperAttempt = await apiCall('POST', '/api/users', adminToken, {
      email: 'escalated@tpd-test.local',
      firstName: 'Escalated',
      lastName: 'User',
      roleIds: [superRoleId],
    });
    expect(createSuperAttempt.status).toBe(403);

    // Admin cannot update, reset password, or delete a Super Admin account
    const editSuperAttempt = await apiCall('PUT', `/api/users/${superUserId}`, adminToken, {
      firstName: 'Hijacked',
    });
    expect(editSuperAttempt.status).toBe(403);

    const deleteSuperAttempt = await apiCall('DELETE', `/api/users/${superUserId}`, adminToken);
    expect(deleteSuperAttempt.status).toBe(403);

    // Admin cannot invite a user with Admin or Super Admin role
    const inviteAdminAttempt = await apiCall('POST', '/api/user-invitations', adminToken, {
      email: 'invited-admin@tpd-test.local',
      name: 'Invited Admin',
      roleId: adminRoleId,
    });
    expect(inviteAdminAttempt.status).toBe(403);

    // Non-privileged role invitation stores SHA-256 token hash only
    const inviteOk = await apiCall<{ id: string }>('POST', '/api/user-invitations', adminToken, {
      email: 'invited-rep@tpd-test.local',
      name: 'Invited Rep',
      roleId: salesRoleId,
    });
    expect([200, 201]).toContain(inviteOk.status);
    const invRow = await prisma.userInvitation.findUnique({ where: { id: inviteOk.body.data?.id } });
    expect(invRow?.token).toMatch(/^[a-f0-9]{64}$/);
  });

  test('Invitation token verification and single-use atomic activation', async () => {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await prisma.userInvitation.create({
      data: {
        email: 'new-hire@tpd-test.local',
        name: 'New Hire',
        roleId: salesRoleId,
        token: tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const invalidPreview = await apiCall('GET', '/api/auth/invitation/nonexistent-token');
    expect(invalidPreview.status).toBe(404);

    const preview = await apiCall<{ email: string }>('GET', `/api/auth/invitation/${rawToken}`);
    expect(preview.status).toBe(200);
    expect(preview.body.data?.email).toBe('new-hire@tpd-test.local');

    const activate = await apiCall('POST', '/api/auth/accept-invitation', undefined, {
      token: rawToken,
      firstName: 'New',
      lastName: 'Hire',
      password: 'StrongNewPassword!9',
    });
    expect(activate.status).toBe(200);

    // Replay with the same token MUST fail
    const replay = await apiCall('POST', '/api/auth/accept-invitation', undefined, {
      token: rawToken,
      password: 'AnotherPassword!9',
    });
    expect(replay.status).toBe(404);

    // Newly activated user can log in immediately
    const newToken = await loginAs('new-hire@tpd-test.local', 'StrongNewPassword!9');
    expect(newToken.length).toBeGreaterThan(20);
  });

  test('IDOR protection isolates records across Leads, Contacts, Customers, Tickets, Todos, Calendar & Expenses', async () => {
    // Rep A creates Lead A, Contact A, Ticket A, private Todo A, Calendar Event A
    const leadA = await apiCall<{ id: string }>('POST', '/api/leads', repAToken, {
      title: 'Alpha Confidential Deal',
      companyName: 'Alpha Co',
      contactPerson: 'Alice Alpha',
      email: 'alice-lead@tpd-test.local',
      phone: '+1-555-0101',
    });
    expect([200, 201]).toContain(leadA.status);
    const leadAId = leadA.body.data!.id;

    const contactA = await apiCall<{ id: string }>('POST', '/api/contacts', repAToken, {
      firstName: 'Charlie',
      lastName: 'Alpha',
      email: 'charlie@client-test.local',
      customerId: customerAId,
    });
    expect([200, 201]).toContain(contactA.status);
    const contactAId = contactA.body.data!.id;

    const ticketA = await apiCall<{ id: string }>('POST', '/api/support/tickets', repAToken, {
      subject: 'Confidential Bug',
      description: 'Customer data issue',
      customerId: customerAId,
    });
    expect([200, 201]).toContain(ticketA.status);
    const ticketAId = ticketA.body.data!.id;

    const todoA = await apiCall<{ id: string }>('POST', '/api/todos', repAToken, {
      title: 'Private Rep A Followup',
      isPrivate: true,
    });
    expect([200, 201]).toContain(todoA.status);
    const todoAId = todoA.body.data!.id;

    const meetingA = await apiCall<{ id: string }>('POST', '/api/meetings', repAToken, {
      title: 'Private Exec Call',
      startsAt: new Date(Date.now() + 3600_000).toISOString(),
      endsAt: new Date(Date.now() + 7200_000).toISOString(),
      attendeeIds: [repAId],
    });
    expect([200, 201]).toContain(meetingA.status);
    const meetingAId = meetingA.body.data!.id;

    // Rep B attempts IDOR reads / updates / deletes on Rep A records
    expect((await apiCall('GET', `/api/leads/${leadAId}`, repBToken)).status).toBeGreaterThanOrEqual(403);
    expect((await apiCall('PUT', `/api/leads/${leadAId}`, repBToken, { title: 'Stolen' })).status).toBeGreaterThanOrEqual(403);
    expect((await apiCall('DELETE', `/api/leads/${leadAId}`, repBToken)).status).toBeGreaterThanOrEqual(403);

    expect((await apiCall('GET', `/api/customers/${customerAId}`, repBToken)).status).toBeGreaterThanOrEqual(403);
    expect((await apiCall('DELETE', `/api/customers/${customerAId}`, repBToken)).status).toBeGreaterThanOrEqual(403);

    expect((await apiCall('GET', `/api/contacts/${contactAId}`, repBToken)).status).toBeGreaterThanOrEqual(403);
    expect((await apiCall('DELETE', `/api/contacts/${contactAId}`, repBToken)).status).toBeGreaterThanOrEqual(403);

    expect((await apiCall('GET', `/api/support/tickets/${ticketAId}`, repBToken)).status).toBeGreaterThanOrEqual(403);
    expect(
      (
        await apiCall('POST', `/api/support/tickets/${ticketAId}/messages`, repBToken, {
          content: 'Spoofed reply',
          userId: repAId,
        })
      ).status
    ).toBeGreaterThanOrEqual(403);

    const ownReply = await apiCall<{ userId: string }>(
      'POST',
      `/api/support/tickets/${ticketAId}/messages`,
      repAToken,
      {
        content: 'Legit reply with attempted userId spoof',
        userId: repBId,
      }
    );
    expect([200, 201]).toContain(ownReply.status);
    expect(ownReply.body.data?.userId).toBe(repAId);

    expect((await apiCall('GET', `/api/todos/${todoAId}`, repBToken)).status).toBeGreaterThanOrEqual(403);
    expect((await apiCall('PUT', `/api/todos/${todoAId}`, repBToken, { status: 'Completed' })).status).toBeGreaterThanOrEqual(403);

    expect(
      (await apiCall('PUT', `/api/meetings/${meetingAId}`, repBToken, { title: 'Hijacked Meeting' })).status
    ).toBeGreaterThanOrEqual(403);
    const repBCal = await apiCall<{ events?: Array<{ id: string }> }>(
      'GET',
      `/api/calendar/events?start=${encodeURIComponent(new Date().toISOString())}&end=${encodeURIComponent(new Date(Date.now() + 10_800_000).toISOString())}`,
      repBToken
    );
    expect(repBCal.status).toBe(200);
    expect(JSON.stringify(repBCal.body.data || {})).not.toContain(meetingAId);

    // Expenses cannot self-approve on creation without expense.approve permission
    const selfApprovedExpense = await apiCall('POST', '/api/expenses', repAToken, {
      categoryId: expenseCategoryId,
      amount: 250,
      description: 'Client dinner',
      status: 'approved',
    });
    expect(selfApprovedExpense.status).toBe(403);

    // Verify Rep A's customer is strictly excluded from Rep B's scoped list
    const repBCustomers = await apiCall<{ items?: Array<{ id: string }> }>('GET', '/api/customers', repBToken);
    expect(repBCustomers.status).toBe(200);
    const ids = (repBCustomers.body.data?.items || []).map((c) => c.id);
    expect(ids).not.toContain(customerAId);
    expect(repBId).not.toBe(repAId);
  });

  test('Concurrent invoice payments prevent overpayment & preserve Decimal precision + ledger consistency', async () => {
    const invRes = await apiCall<{ id: string; totalAmount: number }>('POST', '/api/invoices', repAToken, {
      customerId: customerAId,
      customerName: 'Acme Alpha Client',
      items: [
        {
          description: 'Consulting Retainer',
          quantity: 1,
          unitPrice: 100,
          taxPercent: 0,
          discountType: 'Fixed',
          discountValue: 0,
        },
      ],
    });
    expect([200, 201]).toContain(invRes.status);
    const invoiceId = invRes.body.data!.id;

    // Fire two concurrent $60 payments against a $100 invoice under Serializable isolation
    const [p1, p2] = await Promise.all([
      apiCall('POST', `/api/invoices/${invoiceId}/payment`, repAToken, {
        amount: '60.00',
        method: 'Bank Transfer',
        reference: 'TXN-CONC-1',
      }),
      apiCall('POST', `/api/invoices/${invoiceId}/payment`, repAToken, {
        amount: '60.00',
        method: 'Bank Transfer',
        reference: 'TXN-CONC-2',
      }),
    ]);

    const statuses = [p1.status, p2.status].sort();
    expect(statuses.filter((s) => s === 200 || s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s >= 400)).toHaveLength(1);

    // Pay the exact remaining $40.00
    const p3 = await apiCall('POST', `/api/invoices/${invoiceId}/payment`, repAToken, {
      amount: '40.00',
      method: 'UPI',
      reference: 'TXN-FINAL',
    });
    expect([200, 201]).toContain(p3.status);

    const updatedInvoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { payments: true },
    });
    expect(updatedInvoice?.balance.toFixed(2)).toBe('0.00');
    expect(updatedInvoice?.status).toBe('paid');
    const paidSum = (updatedInvoice?.payments || [])
      .filter((p) => p.status === 'Success')
      .reduce((acc, p) => acc.plus(p.amount), new Prisma.Decimal(0));
    expect(paidSum.toFixed(2)).toBe('100.00');
  });

  test('Concurrent order fulfillment prevents double stock deduction', async () => {
    const orderRes = await apiCall<{ id: string }>('POST', '/api/orders', repAToken, {
      customerId: customerAId,
      customerName: 'Acme Alpha Client',
      items: [
        {
          productId,
          description: 'Enterprise Widget',
          quantity: 6,
          unitPrice: 100,
          taxPercent: 0,
        },
      ],
    });
    expect([200, 201]).toContain(orderRes.status);
    const orderId = orderRes.body.data!.id;

    // Product stock starts at 10; fulfilling 6 concurrently MUST deduct 6 once (final stock = 4, NEVER -2)
    const [f1, f2] = await Promise.all([
      apiCall('POST', `/api/orders/${orderId}/fulfill`, repAToken, {}),
      apiCall('POST', `/api/orders/${orderId}/fulfill`, repAToken, {}),
    ]);

    const fulfillStatuses = [f1.status, f2.status];
    expect(fulfillStatuses.filter((s) => s === 200)).toHaveLength(1);
    expect(fulfillStatuses.filter((s) => s === 409)).toHaveLength(1);

    const prodAfter = await prisma.inventory.findUnique({ where: { id: productId } });
    expect(prodAfter?.currentStock).toBe(4);
  });

  test('Purchase Order goods receipt & vendor bill settlement maintain transactional integrity + Ledger running balance', async () => {
    const poRes = await apiCall<{ id: string; items: Array<{ id: string }> }>(
      'POST',
      '/api/purchase/orders',
      repAToken,
      {
        vendorId,
        vendorName: 'Test Supplier Inc',
        status: 'Sent',
        items: [
          {
            productId,
            productName: 'Enterprise Widget',
            quantity: 5,
            unitCost: 40,
            taxPercent: 10,
          },
        ],
      }
    );
    expect([200, 201]).toContain(poRes.status);
    const poId = poRes.body.data!.id;
    const poItemId = poRes.body.data!.items[0].id;

    // Receive 5 units -> stock goes from 4 -> 9 inside Serializable tx
    const receiptRes = await apiCall('POST', `/api/purchase/orders/${poId}/receive`, repAToken, {
      receivedBy: 'Warehouse Lead',
      notes: 'Box sealed',
      items: [
        {
          purchaseOrderItemId: poItemId,
          productId,
          productName: 'Enterprise Widget',
          quantity: 5,
        },
      ],
    });
    expect([200, 201]).toContain(receiptRes.status);

    const prodAfterReceive = await prisma.inventory.findUnique({ where: { id: productId } });
    expect(prodAfterReceive?.currentStock).toBe(9);
    expect(warehouseId.length).toBeGreaterThan(0);

    // Create Vendor Bill & pay in full
    const billRes = await apiCall<{ id: string; totalAmount: number }>(
      'POST',
      '/api/purchase/bills',
      repAToken,
      {
        vendorId,
        vendorName: 'Test Supplier Inc',
        purchaseOrderId: poId,
        dueDate: new Date(Date.now() + 7 * 86400_000).toISOString(),
        items: [
          {
            productId,
            description: 'Enterprise Widget Batch',
            quantity: 5,
            unitPrice: 40,
            taxPercent: 10,
          },
        ],
      }
    );
    expect([200, 201]).toContain(billRes.status);
    const billId = billRes.body.data!.id;

    const billPay = await apiCall('POST', `/api/purchase/bills/${billId}/payments`, repAToken, {
      amount: '220.00',
      paymentMethod: 'Bank Transfer',
      referenceNo: 'BILL-PAY-1',
    });
    expect([200, 201]).toContain(billPay.status);

    const billAfter = await prisma.vendorBill.findUnique({ where: { id: billId } });
    expect(billAfter?.paidAmount.toFixed(2)).toBe('220.00');
    expect(billAfter?.balance.toFixed(2)).toBe('0.00');
    expect(billAfter?.status).toBe('paid');

    // Concurrent manual ledger entries under Serializable tx keep exact running balance
    const beforeLatest = await prisma.ledgerEntry.findFirst({ orderBy: { createdAt: 'desc' } });
    const opening = beforeLatest ? new Prisma.Decimal(beforeLatest.balance.toString()) : new Prisma.Decimal(0);

    const ledgerCalls = await Promise.all([
      apiCall('POST', '/api/ledger', repAToken, {
        type: 'income',
        amount: '35.25',
        description: 'Concurrent income 1',
      }),
      apiCall('POST', '/api/ledger', repAToken, {
        type: 'income',
        amount: '14.75',
        description: 'Concurrent income 2',
      }),
      apiCall('POST', '/api/ledger', repAToken, {
        type: 'expense',
        amount: '10.00',
        description: 'Concurrent expense 1',
      }),
    ]);
    for (const r of ledgerCalls) {
      expect([200, 201]).toContain(r.status);
    }

    const expectedFinal = opening.plus('35.25').plus('14.75').minus('10.00');
    const finalEntries = await prisma.ledgerEntry.findMany({ orderBy: { createdAt: 'asc' } });
    const latestAfter = finalEntries[finalEntries.length - 1];
    expect(latestAfter.balance.toFixed(2)).toBe(expectedFinal.toFixed(2));
  });
});
