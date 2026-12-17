import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import type { Server } from 'node:http';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import express from 'express';
import jwt from 'jsonwebtoken';
import type { ExtendedPrismaClient } from '../../backend/src/prisma/index.js';

dotenv.config({ quiet: true });

function deriveExtendedTestDbUrl(): { testDbUrl: string; adminDbUrl: string } {
  const baseRaw = process.env.DATABASE_URL;
  if (!baseRaw) {
    throw new Error('DATABASE_URL must be configured in environment to run PostgreSQL integration tests.');
  }
  const testUrl = new URL(baseRaw);
  testUrl.pathname = '/crm_db_test_ext';
  testUrl.searchParams.set('connection_limit', '10');
  testUrl.searchParams.set('pool_timeout', '20');

  const adminUrl = new URL(baseRaw);
  adminUrl.pathname = '/postgres';

  return { testDbUrl: testUrl.toString(), adminDbUrl: adminUrl.toString() };
}

let prisma!: ExtendedPrismaClient;
let server: Server;
let baseUrl = '';

let superToken = '';
let adminToken = '';
let repToken = '';
let basicToken = '';

let repId = '';
let customerId = '';
let expenseCatId = '';

interface ApiResult<T = Record<string, unknown>> {
  status: number;
  headers: Headers;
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
  return { status: res.status, headers: res.headers, body: parsed };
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

describe('TPD_CRM integration: Extended Security, Auth & Sales/Expense Workflows', () => {
  beforeAll(async () => {
    const { testDbUrl, adminDbUrl } = deriveExtendedTestDbUrl();

    const adminClient = new PrismaClient({ datasources: { db: { url: adminDbUrl } } });
    try {
      const existing = await adminClient.$queryRaw<Array<{ datname: string }>>`
        SELECT datname FROM pg_database WHERE datname = 'crm_db_test_ext'
      `;
      if (existing.length === 0) {
        await adminClient.$executeRawUnsafe('CREATE DATABASE "crm_db_test_ext"');
      }
    } finally {
      await adminClient.$disconnect();
    }

    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = testDbUrl;
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
    }

    execSync('bunx prisma migrate deploy', {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: testDbUrl },
      stdio: 'pipe',
    });

    const prismaMod = await import('../../backend/src/prisma/index.js');
    prisma = await prismaMod.reconfigurePrisma(testDbUrl);

    const dbCheck = await prisma.$queryRaw<Array<{ db: string }>>`SELECT current_database() AS db`;
    if (dbCheck[0]?.db !== 'crm_db_test_ext') {
      throw new Error(`Safety abort: expected crm_db_test_ext, connected to ${dbCheck[0]?.db}`);
    }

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
      const role = await prisma.role.create({ data: { name, description } });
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
    const adminRole = await createRole(
      'Admin',
      ['dashboard.view', 'user.view', 'user.manage', 'settings.view', 'settings.manage', 'department.manage', 'audit.view'],
      'Standard administrator'
    );
    const repRole = await createRole(
      'Sales Finance Rep',
      [
        'dashboard.view',
        'customer.view.all',
        'quotation.view.all',
        'quotation.create',
        'order.view.all',
        'order.create',
        'invoice.view.all',
        'invoice.create',
        'invoice.manage',
        'payment.view',
        'payment.create',
        'payment.manage',
        'expense.view',
        'expense.create',
        'expense.approve',
        'expense.delete',
        'ledger.view',
        'sales.dashboard.view',
      ],
      'Sales & expense operator'
    );
    const basicRole = await createRole('Viewer', ['dashboard.view'], 'Read-only dashboard');

    const pwHash = await bcrypt.hash('TestPass123!', 10);

    await prisma.user.create({
      data: {
        email: 'super@ext.local',
        password: pwHash,
        firstName: 'Super',
        lastName: 'Root',
        status: 'Active',
        isActive: true,
        loginAccess: true,
        roles: { connect: [{ id: superRole.id }] },
      },
    });

    await prisma.user.create({
      data: {
        email: 'admin@ext.local',
        password: pwHash,
        firstName: 'Admin',
        lastName: 'Manager',
        status: 'Active',
        isActive: true,
        loginAccess: true,
        roles: { connect: [{ id: adminRole.id }] },
      },
    });

    const repUser = await prisma.user.create({
      data: {
        email: 'rep@ext.local',
        password: pwHash,
        firstName: 'Rep',
        lastName: 'One',
        status: 'Active',
        isActive: true,
        loginAccess: true,
        roles: { connect: [{ id: repRole.id }] },
      },
    });
    repId = repUser.id;

    await prisma.user.create({
      data: {
        email: 'basic@ext.local',
        password: pwHash,
        firstName: 'Basic',
        lastName: 'Viewer',
        status: 'Active',
        isActive: true,
        loginAccess: true,
        roles: { connect: [{ id: basicRole.id }] },
      },
    });

    const customer = await prisma.customer.create({
      data: {
        name: 'Ext Workflow Corp',
        email: 'client@ext.local',
        assignedUserId: repId,
      },
    });
    customerId = customer.id;

    const category = await prisma.category.create({
      data: { name: 'Software Subscriptions', type: 'expense' },
    });
    expenseCatId = category.id;

    const { default: apiRoutes } = await import('../../backend/src/routes/index.js');
    const { securityHeadersMiddleware, pathSanitizationMiddleware } = await import(
      '../../backend/src/middleware/security.middleware.js'
    );
    const { errorMiddleware } = await import('../../backend/src/middleware/error.middleware.js');

    const app = express();
    app.use(pathSanitizationMiddleware);
    app.use(securityHeadersMiddleware);
    app.use(express.json({ limit: '2mb' }));
    app.use('/api', apiRoutes);
    app.use('/api', (req, res) => {
      res.status(404).json({ success: false, message: `API route not found: ${req.originalUrl}` });
    });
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

    superToken = await loginAs('super@ext.local', 'TestPass123!');
    adminToken = await loginAs('admin@ext.local', 'TestPass123!');
    repToken = await loginAs('rep@ext.local', 'TestPass123!');
    basicToken = await loginAs('basic@ext.local', 'TestPass123!');
  }, 60_000);

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (prisma) {
      await prisma.$disconnect();
    }
  });

  test('Enforces expired JWT rejection, security headers, unauthenticated API denial, and logout auditing', async () => {
    // Unauthenticated access to protected endpoints fails with 401
    for (const protectedPath of ['/api/health/details', '/api/system/audit-logs', '/api/users', '/api/expenses']) {
      const res = await apiCall('GET', protectedPath);
      expect(res.status).toBe(401);
    }

    // Security headers on API responses
    const healthRes = await apiCall('GET', '/api/health');
    expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(healthRes.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(healthRes.headers.get('x-powered-by')).toBeNull();

    // Expired JWT token rejected cleanly with 401
    const { config } = await import('../../backend/src/config/index.js');
    const expiredToken = jwt.sign(
      { id: repId, email: 'rep@ext.local', roles: ['Sales Finance Rep'] },
      config.jwt.secret,
      { expiresIn: -10 }
    );
    const expiredRes = await apiCall('GET', '/api/auth/me', expiredToken);
    expect(expiredRes.status).toBe(401);

    // Authenticated logout succeeds and records audit trail
    const logoutRes = await apiCall('POST', '/api/auth/logout', basicToken, {});
    expect(logoutRes.status).toBe(200);
    const logoutLog = await prisma.auditLog.findFirst({
      where: { action: 'LOGOUT' },
      orderBy: { createdAt: 'desc' },
    });
    expect(logoutLog).not.toBeNull();
  });

  test('Password reset approval/rejection enforces Super Admin & self-approval boundaries and updates credentials', async () => {
    // Request reset for basic user & super admin
    const reqBasic = await apiCall<{ requestId: string }>('POST', '/api/auth/request-password-reset', undefined, {
      email: 'basic@ext.local',
    });
    expect(reqBasic.status).toBe(200);
    const basicReqId = reqBasic.body.data!.requestId;

    const reqAdmin = await apiCall<{ requestId: string }>('POST', '/api/auth/request-password-reset', undefined, {
      email: 'admin@ext.local',
    });
    expect(reqAdmin.status).toBe(200);
    const adminReqId = reqAdmin.body.data!.requestId;

    const reqSuper = await apiCall<{ requestId: string }>('POST', '/api/auth/request-password-reset', undefined, {
      email: 'super@ext.local',
    });
    expect(reqSuper.status).toBe(200);
    const superReqId = reqSuper.body.data!.requestId;

    // Unknown email returns generic 200 without enumeration leak
    const reqUnknown = await apiCall('POST', '/api/auth/request-password-reset', undefined, {
      email: 'nonexistent@ext.local',
    });
    expect(reqUnknown.status).toBe(200);

    // Non-admin user cannot list or approve password reset requests
    const listBasic = await apiCall('GET', '/api/auth/password-reset-requests', basicToken);
    expect(listBasic.status).toBe(403);
    const approveBasic = await apiCall('POST', `/api/auth/password-reset-requests/${basicReqId}/approve`, basicToken, {
      newPassword: 'HackedPassword99!',
    });
    expect(approveBasic.status).toBe(403);

    // Admin CANNOT approve their own reset request
    const selfApprove = await apiCall('POST', `/api/auth/password-reset-requests/${adminReqId}/approve`, adminToken, {
      newPassword: 'SelfApproved99!',
    });
    expect(selfApprove.status).toBe(403);

    // Admin CANNOT approve or reject Super Admin reset request
    const adminApproveSuper = await apiCall('POST', `/api/auth/password-reset-requests/${superReqId}/approve`, adminToken, {
      newPassword: 'OverrideSuper99!',
    });
    expect(adminApproveSuper.status).toBe(403);
    const adminRejectSuper = await apiCall('POST', `/api/auth/password-reset-requests/${superReqId}/reject`, adminToken, {});
    expect(adminRejectSuper.status).toBe(403);

    // Admin CAN approve standard user reset with strong temporary password & new password works for login
    const adminApproveBasic = await apiCall('POST', `/api/auth/password-reset-requests/${basicReqId}/approve`, adminToken, {
      newPassword: 'ResetTempPassword88!',
    });
    expect(adminApproveBasic.status).toBe(200);

    const oldLogin = await apiCall('POST', '/api/auth/login', undefined, {
      email: 'basic@ext.local',
      password: 'TestPass123!',
    });
    expect(oldLogin.status).toBe(401);

    const newBasicToken = await loginAs('basic@ext.local', 'ResetTempPassword88!');
    expect(newBasicToken.length).toBeGreaterThan(20);

    // Basic user changes temporary password via /change-password
    const chgFail = await apiCall('PUT', '/api/auth/change-password', newBasicToken, {
      currentPassword: 'WrongPassword!',
      newPassword: 'FinalPassword99!',
    });
    expect(chgFail.status).toBe(400);

    const chgOk = await apiCall('PUT', '/api/auth/change-password', newBasicToken, {
      currentPassword: 'ResetTempPassword88!',
      newPassword: 'FinalPassword99!',
    });
    expect(chgOk.status).toBe(200);
    await loginAs('basic@ext.local', 'FinalPassword99!');

    // Super Admin can reject pending Super Admin & Admin reset requests
    const superRejectSelf = await apiCall('POST', `/api/auth/password-reset-requests/${superReqId}/reject`, superToken, {});
    expect(superRejectSelf.status).toBe(200);
    const duplicateReject = await apiCall('POST', `/api/auth/password-reset-requests/${superReqId}/reject`, superToken, {});
    expect(duplicateReject.status).toBe(400);
  });

  test('Quotation -> Order conversion, Invoice creation, Void protection, and Payment refund preserve Decimal balances', async () => {
    // 1. Create Quotation
    const qRes = await apiCall<{ id: string; totalAmount: number }>('POST', '/api/quotations', repToken, {
      customerId,
      customerName: 'Ext Workflow Corp',
      title: 'Enterprise SaaS License',
      discountType: 'Fixed',
      discountValue: 10,
      items: [
        { description: 'Annual Platform License', quantity: 2, unitPrice: 100.25, taxPercent: 10 },
      ],
    });
    expect([200, 201]).toContain(qRes.status);
    const quotationId = qRes.body.data!.id;
    // Subtotal = 200.50; minus discount 10 = 190.50; + tax 20.05 = 210.55
    const quotation = await prisma.quotation.findUnique({ where: { id: quotationId } });
    expect(quotation?.totalAmount.toFixed(2)).toBe('210.55');

    // 2. Convert Quotation -> Order (twice to verify idempotency)
    const conv1 = await apiCall<{ id: string; totalAmount: number }>('POST', `/api/quotations/${quotationId}/convert-to-order`, repToken, {});
    expect(conv1.status).toBe(200);
    const orderId = conv1.body.data!.id;

    const conv2 = await apiCall<{ id: string }>('POST', `/api/quotations/${quotationId}/convert-to-order`, repToken, {});
    expect(conv2.status).toBe(200);
    expect(conv2.body.data!.id).toBe(orderId);

    const orderInDb = await prisma.order.findUnique({ where: { id: orderId } });
    expect(orderInDb?.totalAmount.toFixed(2)).toBe('210.55');

    // 3. Create Invoice from Order
    const invFromOrder = await apiCall<{ id: string }>('POST', `/api/invoices/from-order/${orderId}`, repToken, {});
    expect([200, 201]).toContain(invFromOrder.status);
    const invoiceId = invFromOrder.body.data!.id;

    const invInitial = await prisma.invoice.findUnique({ where: { id: invoiceId } });
    expect(invInitial?.totalAmount.toFixed(2)).toBe('210.55');
    expect(invInitial?.balance.toFixed(2)).toBe('210.55');

    // 4. Record full payment
    const payRes = await apiCall<{ id: string }>('POST', `/api/invoices/${invoiceId}/payment`, repToken, {
      amount: '210.55',
      method: 'Bank Transfer',
      reference: 'WIRE-EXT-01',
    });
    expect([200, 201]).toContain(payRes.status);
    const paymentId = payRes.body.data!.id;

    // Void MUST fail when invoice has active payment
    const voidBlocked = await apiCall('POST', `/api/invoices/${invoiceId}/void`, repToken, {});
    expect(voidBlocked.status).toBe(400);

    // 5. Refund exceeding payment rejected
    const excessRefund = await apiCall('POST', `/api/payments/${paymentId}/refund`, repToken, {
      amount: '300.00',
      reason: 'Too large',
    });
    expect(excessRefund.status).toBe(400);

    // Partial refund restores exact Decimal invoice balance & updates status to partial
    const refundOk = await apiCall('POST', `/api/payments/${paymentId}/refund`, repToken, {
      amount: '50.25',
      reason: 'Partial credit',
    });
    expect(refundOk.status).toBe(200);

    const invAfterRefund = await prisma.invoice.findUnique({ where: { id: invoiceId } });
    expect(invAfterRefund?.balance.toFixed(2)).toBe('50.25');
    expect(invAfterRefund?.status).toBe('partial');

    // Duplicate refund blocked with 409
    const dupRefund = await apiCall('POST', `/api/payments/${paymentId}/refund`, repToken, {
      amount: '10.00',
    });
    expect(dupRefund.status).toBe(409);
  });

  test('Enforces expense receipt sanitization, TaxRate range bounds, and non-admin denial on audit logs', async () => {
    // Reject javascript: XSS receipt URL on expense create
    const badScheme = await apiCall('POST', '/api/expenses', repToken, {
      categoryId: expenseCatId,
      amount: 25,
      description: 'XSS receipt attempt',
      status: 'pending',
      receiptUrl: 'javascript:alert(1)',
    });
    expect(badScheme.status).toBe(400);

    // Valid pending expense -> approve -> cannot be deleted once posted to ledger
    const expCreate = await apiCall<{ id: string }>('POST', '/api/expenses', repToken, {
      categoryId: expenseCatId,
      amount: '42.50',
      description: 'Cloud Hosting',
      status: 'pending',
      receiptUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    });
    expect([200, 201]).toContain(expCreate.status);
    const expenseId = expCreate.body.data!.id;

    const expApprove = await apiCall('POST', `/api/expenses/${expenseId}/approve`, repToken, {});
    expect(expApprove.status).toBe(200);

    const expDeleteBlocked = await apiCall('DELETE', `/api/expenses/${expenseId}`, repToken);
    expect(expDeleteBlocked.status).toBe(400);

    // Tax rate validation rejects out-of-range rates and allows valid tax rates
    const badTax = await apiCall('POST', '/api/system/tax-rates', adminToken, {
      name: 'Invalid Tax',
      rate: 150,
    });
    expect(badTax.status).toBe(400);

    const okTax = await apiCall<{ id: string }>('POST', '/api/system/tax-rates', adminToken, {
      name: 'GST 18',
      rate: 18,
    });
    expect(okTax.status).toBe(201);

    // Basic user cannot access audit logs
    const auditDenied = await apiCall('GET', '/api/system/audit-logs', basicToken);
    expect(auditDenied.status).toBe(403);
  });

  test('Blocks cross-customer IDOR reassignment and recalculates totals server-side on Quotation, Order, and Invoice updates', async () => {
    const { PERMISSIONS } = await import('../../backend/src/permissions/index.js');
    const permByName = new Map(
      (await prisma.permission.findMany()).map((p) => [p.name, p.id])
    );
    const scopedPerms = [
      'quotation.view',
      'quotation.create',
      'quotation.manage',
      'order.view',
      'order.create',
      'order.manage',
      'invoice.view',
      'invoice.create',
      'invoice.manage',
    ];
    const scopedRole = await prisma.role.create({
      data: {
        name: `Scoped Sales ${crypto.randomUUID().slice(0, 6)}`,
        description: 'Customer-scoped rep without global sales view',
        permissions: {
          create: scopedPerms
            .filter((name) => PERMISSIONS.some((p) => p.name === name) && permByName.has(name))
            .map((name) => ({ permissionId: permByName.get(name)! })),
        },
      },
    });

    const pwHash = await bcrypt.hash('TestPass123!', 10);
    const scopedA = await prisma.user.create({
      data: {
        email: `scoped-a-${crypto.randomUUID().slice(0, 6)}@ext.local`,
        password: pwHash,
        firstName: 'ScopedA',
        lastName: 'Rep',
        status: 'Active',
        isActive: true,
        loginAccess: true,
        roles: { connect: [{ id: scopedRole.id }] },
      },
    });
    const scopedB = await prisma.user.create({
      data: {
        email: `scoped-b-${crypto.randomUUID().slice(0, 6)}@ext.local`,
        password: pwHash,
        firstName: 'ScopedB',
        lastName: 'Rep',
        status: 'Active',
        isActive: true,
        loginAccess: true,
        roles: { connect: [{ id: scopedRole.id }] },
      },
    });

    const custA = await prisma.customer.create({
      data: { name: 'Scoped Customer A', assignedUserId: scopedA.id },
    });
    const custB = await prisma.customer.create({
      data: { name: 'Scoped Customer B', assignedUserId: scopedB.id },
    });

    const scopedAToken = await loginAs(scopedA.email, 'TestPass123!');

    const qRes = await apiCall<{ id: string }>('POST', '/api/quotations', scopedAToken, {
      customerId: custA.id,
      customerName: custA.name,
      title: 'Scoped Quote',
      items: [{ description: 'Item A', quantity: 1, unitPrice: 100, taxPercent: 0 }],
    });
    expect([200, 201]).toContain(qRes.status);
    const qId = qRes.body.data!.id;

    const oRes = await apiCall<{ id: string }>('POST', '/api/orders', scopedAToken, {
      customerId: custA.id,
      customerName: custA.name,
      title: 'Scoped Order',
      items: [{ description: 'Item A', quantity: 1, unitPrice: 100, taxPercent: 0 }],
    });
    expect([200, 201]).toContain(oRes.status);
    const oId = oRes.body.data!.id;

    const iRes = await apiCall<{ id: string }>('POST', '/api/invoices', scopedAToken, {
      customerId: custA.id,
      customerName: custA.name,
      items: [{ description: 'Item A', quantity: 1, unitPrice: 100, taxPercent: 0 }],
    });
    expect([200, 201]).toContain(iRes.status);
    const iId = iRes.body.data!.id;

    // Cross-customer IDOR reassignment on update MUST return 403
    const qIdor = await apiCall('PUT', `/api/quotations/${qId}`, scopedAToken, { customerId: custB.id });
    const oIdor = await apiCall('PUT', `/api/orders/${oId}`, scopedAToken, { customerId: custB.id });
    const iIdor = await apiCall('PUT', `/api/invoices/${iId}`, scopedAToken, { customerId: custB.id });
    expect(qIdor.status).toBe(403);
    expect(oIdor.status).toBe(403);
    expect(iIdor.status).toBe(403);

    // Server-side recalculation MUST override spoofed totalAmount when line items are updated
    const updatedItems = [{ description: 'Upgraded License', quantity: 3, unitPrice: 50, taxPercent: 10 }];
    const qUpd = await apiCall('PUT', `/api/quotations/${qId}`, scopedAToken, { items: updatedItems, totalAmount: 1 });
    const oUpd = await apiCall('PUT', `/api/orders/${oId}`, scopedAToken, { items: updatedItems, totalAmount: 1 });
    const iUpd = await apiCall('PUT', `/api/invoices/${iId}`, scopedAToken, { items: updatedItems, totalAmount: 1 });
    expect(qUpd.status).toBe(200);
    expect(oUpd.status).toBe(200);
    expect(iUpd.status).toBe(200);

    const [qDb, oDb, iDb] = await Promise.all([
      prisma.quotation.findUnique({ where: { id: qId } }),
      prisma.order.findUnique({ where: { id: oId } }),
      prisma.invoice.findUnique({ where: { id: iId } }),
    ]);
    expect(qDb?.customerId).toBe(custA.id);
    expect(oDb?.customerId).toBe(custA.id);
    expect(iDb?.customerId).toBe(custA.id);
    expect(qDb?.totalAmount.toFixed(2)).toBe('165.00');
    expect(oDb?.totalAmount.toFixed(2)).toBe('165.00');
    expect(iDb?.totalAmount.toFixed(2)).toBe('165.00');
    expect(iDb?.balance.toFixed(2)).toBe('165.00');

    // Invalid dates return 400 rather than 500
    const badDate = await apiCall('POST', '/api/invoices', scopedAToken, {
      customerId: custA.id,
      issueDate: 'not-a-real-date',
      items: updatedItems,
    });
    expect(badDate.status).toBe(400);
  });

  test('Prevents PO duplicate-item receiving bypass, fractional inventory receipts, Partially Received item replacement, and Cancelled PO billing', async () => {
    const vendor = await prisma.vendor.create({
      data: { name: `PO Guard Vendor ${crypto.randomUUID().slice(0, 6)}` },
    });
    const product = await prisma.inventory.create({
      data: {
        sku: `SKU-EXT-${crypto.randomUUID().slice(0, 6)}`,
        name: 'Tracked Hardware Unit',
        currentStock: 10,
        minimumStock: 2,
        reorderLevel: 5,
        costPrice: '20.00',
        sellingPrice: '40.00',
      },
    });

    const poCreate = await apiCall<{ id: string; items: Array<{ id: string }> }>(
      'POST',
      '/api/purchase/orders',
      superToken,
      {
        vendorId: vendor.id,
        vendorName: vendor.name,
        items: [{ productId: product.id, productName: product.name, quantity: 5, unitPrice: 20 }],
      }
    );
    expect([200, 201]).toContain(poCreate.status);
    const poId = poCreate.body.data!.id;
    const poItemId = poCreate.body.data!.items[0].id;

    // Duplicate PO item rows in same receive payload cannot bypass ordered quantity (3 + 3 > 5)
    const dupBypass = await apiCall('POST', `/api/purchase/orders/${poId}/receive`, superToken, {
      items: [
        { purchaseOrderItemId: poItemId, quantity: 3 },
        { purchaseOrderItemId: poItemId, quantity: 3 },
      ],
    });
    expect(dupBypass.status).toBe(400);

    // Fractional receipt quantity for integer-tracked inventory rejects cleanly with 400
    const fractionalRes = await apiCall('POST', `/api/purchase/orders/${poId}/receive`, superToken, {
      items: [{ purchaseOrderItemId: poItemId, quantity: 1.5 }],
    });
    expect(fractionalRes.status).toBe(400);

    const stockBefore = await prisma.inventory.findUnique({ where: { id: product.id } });
    expect(stockBefore?.currentStock).toBe(10);

    // Valid partial receipt (2 units -> stock becomes 12)
    const partialRes = await apiCall('POST', `/api/purchase/orders/${poId}/receive`, superToken, {
      items: [{ purchaseOrderItemId: poItemId, quantity: 2 }],
    });
    expect([200, 201]).toContain(partialRes.status);

    const stockAfter = await prisma.inventory.findUnique({ where: { id: product.id } });
    expect(stockAfter?.currentStock).toBe(12);

    // Cannot replace line items once receipts exist
    const replaceBlocked = await apiCall('PUT', `/api/purchase/orders/${poId}`, superToken, {
      items: [{ productId: product.id, productName: product.name, quantity: 10, unitPrice: 20 }],
    });
    expect(replaceBlocked.status).toBe(400);

    // Updating header discount without re-sending items recalculates totals accurately
    const headerUpd = await apiCall('PUT', `/api/purchase/orders/${poId}`, superToken, {
      discountType: 'Fixed',
      discountValue: 10,
    });
    expect(headerUpd.status).toBe(200);
    const poAfterDisc = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
    expect(poAfterDisc?.totalAmount.toFixed(2)).toBe('90.00');

    // Cancelled PO cannot be edited or converted into a bill
    const cancelledPo = await apiCall<{ id: string }>('POST', '/api/purchase/orders', superToken, {
      vendorId: vendor.id,
      vendorName: vendor.name,
      status: 'Cancelled',
      items: [{ productName: 'Cancelled Item', quantity: 1, unitPrice: 50 }],
    });
    expect([200, 201]).toContain(cancelledPo.status);
    const cancelledId = cancelledPo.body.data!.id;

    const editCancelled = await apiCall('PUT', `/api/purchase/orders/${cancelledId}`, superToken, { notes: 'Should fail' });
    const billCancelled = await apiCall('POST', `/api/purchase/orders/${cancelledId}/create-bill`, superToken, {});
    expect(editCancelled.status).toBe(400);
    expect(billCancelled.status).toBe(400);
  });

  test('Validates payment statuses, query filter bounds, concurrent bill ledger integrity, and bill void races', async () => {
    const cust = await prisma.customer.create({ data: { name: 'Payment Guard Client' } });
    const inv = await apiCall<{ id: string }>('POST', '/api/invoices', superToken, {
      customerId: cust.id,
      customerName: cust.name,
      items: [{ description: 'Service', quantity: 1, unitPrice: 100 }],
    });
    expect([200, 201]).toContain(inv.status);

    // Creating a pre-refunded payment is forbidden
    const forgedRefund = await apiCall('POST', '/api/payments', superToken, {
      invoiceId: inv.body.data!.id,
      amount: 50,
      status: 'Refunded',
    });
    expect(forgedRefund.status).toBe(400);

    // Invalid query filters return 400 cleanly instead of 500
    const badMinAmt = await apiCall('GET', '/api/payments?minAmount=abc', superToken);
    const badLedgerDate = await apiCall('GET', '/api/ledger?startDate=not-a-date', superToken);
    const badLedgerType = await apiCall('GET', '/api/ledger?type=bogus', superToken);
    expect(badMinAmt.status).toBe(400);
    expect(badLedgerDate.status).toBe(400);
    expect(badLedgerType.status).toBe(400);

    // Concurrent VendorBill creation serializes cleanly with exact running ledger balance
    const vendor = await prisma.vendor.create({
      data: { name: `Concurrent Ledger Vendor ${crypto.randomUUID().slice(0, 6)}` },
    });
    const billPayload = {
      vendorId: vendor.id,
      vendorName: vendor.name,
      items: [{ productName: 'Cloud Infra', quantity: 1, unitPrice: 125.5 }],
    };

    const [b1, b2] = await Promise.all([
      apiCall<{ id: string }>('POST', '/api/purchase/bills', superToken, billPayload),
      apiCall<{ id: string }>('POST', '/api/purchase/bills', superToken, billPayload),
    ]);
    for (const res of [b1, b2]) {
      expect([200, 201, 409]).toContain(res.status);
    }

    const ledgerEntries = await prisma.ledgerEntry.findMany({
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    expect(ledgerEntries.length).toBeGreaterThan(0);
    const latestEntry = ledgerEntries[ledgerEntries.length - 1];
    const netSum = ledgerEntries.reduce(
      (sum, entry) => sum + Number(entry.credit) - Number(entry.debit),
      0
    );
    expect(Math.abs(Number(latestEntry.balance) - netSum)).toBeLessThan(0.01);

    // Voiding a clean bill succeeds once and rejects duplicate void with 400
    const billId = (b1.body.data?.id || b2.body.data?.id)!;
    const voidOnce = await apiCall('POST', `/api/purchase/bills/${billId}/void`, superToken, {});
    const voidTwice = await apiCall('POST', `/api/purchase/bills/${billId}/void`, superToken, {});
    expect(voidOnce.status).toBe(200);
    expect(voidTwice.status).toBe(400);
  });
});
