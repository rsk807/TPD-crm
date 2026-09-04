import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function cleanData() {
  console.log('====================================================');
  console.log('ORBIT CRM — PRODUCTION DATA CLEANSE');
  console.log('====================================================');
  console.log('Starting data purge of all development, test, and demo records...');

  const deletedCounts: Record<string, number> = {};

  try {
    // 1. Transactional sales / finance
    const p1 = await prisma.payment.deleteMany({});
    deletedCounts['payments'] = p1.count;

    const p2 = await prisma.invoice.deleteMany({});
    deletedCounts['invoices'] = p2.count;

    const p3 = await prisma.order.deleteMany({});
    deletedCounts['orders'] = p3.count;

    const p4 = await prisma.quotation.deleteMany({});
    deletedCounts['quotations'] = p4.count;

    const p5 = await prisma.expense.deleteMany({});
    deletedCounts['expenses'] = p5.count;

    const p6 = await prisma.ledgerEntry.deleteMany({});
    deletedCounts['ledger_entries'] = p6.count;

    const p7 = await prisma.financeDashboardCache.deleteMany({});
    deletedCounts['finance_dashboard_cache'] = p7.count;

    // 2. Purchase / Vendor
    const poItems = await prisma.purchaseOrderItem.deleteMany({});
    deletedCounts['purchase_order_items'] = poItems.count;

    const grItems = await prisma.goodsReceiptItem.deleteMany({});
    deletedCounts['goods_receipt_items'] = grItems.count;

    const gr = await prisma.goodsReceipt.deleteMany({});
    deletedCounts['goods_receipts'] = gr.count;

    const vbItems = await prisma.vendorBillItem.deleteMany({});
    deletedCounts['vendor_bill_items'] = vbItems.count;

    const vbPayments = await prisma.vendorBillPayment.deleteMany({});
    deletedCounts['vendor_bill_payments'] = vbPayments.count;

    const vb = await prisma.vendorBill.deleteMany({});
    deletedCounts['vendor_bills'] = vb.count;

    const po = await prisma.purchaseOrder.deleteMany({});
    deletedCounts['purchase_orders'] = po.count;

    const act = await prisma.activity.deleteMany({});
    deletedCounts['activities'] = act.count;

    // 3. Inventory / Stock
    const sm = await prisma.stockMovement.deleteMany({});
    deletedCounts['stock_movements'] = sm.count;

    const ia = await prisma.inventoryAdjustment.deleteMany({});
    deletedCounts['inventory_adjustments'] = ia.count;

    const inv = await prisma.inventory.deleteMany({});
    deletedCounts['inventory_products'] = inv.count;

    const invCat = await prisma.inventoryCategory.deleteMany({});
    deletedCounts['inventory_categories'] = invCat.count;

    const wh = await prisma.warehouse.deleteMany({});
    deletedCounts['warehouses'] = wh.count;

    const v = await prisma.vendor.deleteMany({});
    deletedCounts['vendors'] = v.count;

    // 4. Support Tickets
    const ta = await prisma.ticketActivity.deleteMany({});
    deletedCounts['ticket_activities'] = ta.count;

    const tm = await prisma.ticketMessage.deleteMany({});
    deletedCounts['ticket_messages'] = tm.count;

    const tn = await prisma.ticketNote.deleteMany({});
    deletedCounts['ticket_notes'] = tn.count;

    const tk = await prisma.ticket.deleteMany({});
    deletedCounts['tickets'] = tk.count;

    // 5. CRM Core
    const leads = await prisma.lead.deleteMany({});
    deletedCounts['leads'] = leads.count;

    const contacts = await prisma.contact.deleteMany({});
    deletedCounts['contacts'] = contacts.count;

    const customers = await prisma.customer.deleteMany({});
    deletedCounts['customers'] = customers.count;

    const todos = await prisma.todo.deleteMany({});
    deletedCounts['todos'] = todos.count;

    // 6. Auth / Password Reset / Notifications
    const prr = await prisma.passwordResetRequest.deleteMany({});
    deletedCounts['password_reset_requests'] = prr.count;

    const notifs = await prisma.notification.deleteMany({});
    deletedCounts['notifications'] = notifs.count;

    const invites = await prisma.userInvitation.deleteMany({});
    deletedCounts['user_invitations'] = invites.count;

    const audits = await prisma.auditLog.deleteMany({});
    deletedCounts['audit_logs'] = audits.count;

    // 7. Non-admin users (preserve admin@example.com ONLY)
    const adminUser = await prisma.user.findUnique({
      where: { email: 'admin@example.com' },
      include: { roles: true },
    });

    if (!adminUser) {
      throw new Error('CRITICAL ERROR: admin@example.com not found in database! Aborting purge.');
    }

    const nonAdminUsers = await prisma.user.deleteMany({
      where: {
        email: { not: 'admin@example.com' },
      },
    });
    deletedCounts['non_admin_users'] = nonAdminUsers.count;

    // Verify System Data Integrity
    const deptCount = await prisma.department.count();
    const locCount = await prisma.location.count();
    const roleCount = await prisma.role.count();
    const permCount = await prisma.permission.count();
    const rolePermCount = await prisma.rolePermission.count();
    const settingCount = await prisma.setting.count();
    const moduleCount = await prisma.appModule.count();
    const currencyCount = await prisma.currency.count();
    const taxCount = await prisma.taxRate.count();
    const seriesCount = await prisma.numberSeries.count();
    const groupCount = await prisma.todoGroup.count();

    console.log('\n--- PURGE SUMMARY ---');
    let totalPurged = 0;
    for (const [table, count] of Object.entries(deletedCounts)) {
      console.log(`  ${table.padEnd(30)}: ${count} removed`);
      totalPurged += count;
    }
    console.log(`  TOTAL RECORDS PURGED         : ${totalPurged}`);

    console.log('\n--- SYSTEM CONFIGURATION PRESERVED ---');
    console.log(`  Admin User (admin@example.com): Preserved (Roles: ${adminUser.roles.map(r => r.name).join(', ')})`);
    console.log(`  Departments                  : ${deptCount} (PRESERVED)`);
    console.log(`  Locations                    : ${locCount} (PRESERVED)`);
    console.log(`  Todo Groups                  : ${groupCount} (PRESERVED)`);
    console.log(`  Roles                        : ${roleCount} (PRESERVED)`);
    console.log(`  Permissions                  : ${permCount} (PRESERVED)`);
    console.log(`  Role-Permission Mappings     : ${rolePermCount} (PRESERVED)`);
    console.log(`  System Settings              : ${settingCount} (PRESERVED)`);
    console.log(`  App Modules                  : ${moduleCount} (PRESERVED)`);
    console.log(`  Currencies                   : ${currencyCount} (PRESERVED)`);
    console.log(`  Tax Rates                    : ${taxCount} (PRESERVED)`);
    console.log(`  Number Series                : ${seriesCount} (PRESERVED)`);

    // Log initial system audit log entry
    await prisma.auditLog.create({
      data: {
        userId: adminUser.id,
        action: 'SYSTEM_CLEANSE',
        module: 'system',
        details: `Production data cleanse completed. Purged ${totalPurged} development records. System ready for real business data.`,
      },
    });

    console.log('\n✅ System is clean, fresh, and production-ready.');
  } catch (error: any) {
    console.error('❌ Data cleanup error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

cleanData();
