import { PrismaClient, Prisma } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('Seeding purchase data...');

  // 1. Create Vendors (idempotent)
  const vendors = [
    { name: "TechSupplies Ltd", contactPerson: "John Doe", email: "john@techsupplies.com", phone: "+1 234 567 890" },
    { name: "CloudWorks Inc", contactPerson: "Jane Smith", email: "jane@cloudworks.com", phone: "+1 987 654 321" },
    { name: "OfficePro Solutions", contactPerson: "Bob Miller", email: "bob@officepro.com", phone: "+1 555 123 456" },
    { name: "Global Logistics", contactPerson: "Alice Wong", email: "alice@gblogistics.com", phone: "+1 444 888 999" },
    { name: "Digital Assets Co", contactPerson: "Charlie Brown", email: "charlie@digitalassets.com", phone: "+1 222 333 444" },
  ];

  for (const v of vendors) {
    await prisma.vendor.upsert({
      where: { name: v.name },
      update: {
        contactPerson: v.contactPerson,
        email: v.email,
        phone: v.phone,
      },
      create: v,
    });
  }

  const allVendors = await prisma.vendor.findMany({ orderBy: { name: 'asc' } });

  // 2. Create Purchase Orders (idempotent upsert by PO number)
  const statuses = ['Draft', 'Sent', 'Confirmed', 'Pending Approval', 'Received', 'Cancelled'];
  const now = new Date();

  for (let i = 1; i <= 50; i++) {
    const vendor = allVendors[i % allVendors.length];
    const subtotal = new Prisma.Decimal(((i * 197) % 8500) + 500).toDecimalPlaces(2);
    const taxAmount = subtotal.mul('0.15').toDecimalPlaces(2);
    const totalAmount = subtotal.plus(taxAmount).toDecimalPlaces(2);
    const date = new Date(now);
    date.setMonth(now.getMonth() - (i % 12));
    date.setDate((i % 28) + 1);

    await prisma.purchaseOrder.upsert({
      where: { number: `PO-2026-${1000 + i}` },
      update: {},
      create: {
        number: `PO-2026-${1000 + i}`,
        vendorId: vendor.id,
        vendorName: vendor.name,
        totalAmount,
        subtotal,
        taxAmount,
        status: statuses[i % statuses.length],
        issueDate: date,
      }
    });
  }

  // 3. Create Vendor Bills (idempotent upsert by bill number)
  const poList = await prisma.purchaseOrder.findMany({
    where: { status: { in: ['Confirmed', 'Received'] } },
    orderBy: { number: 'asc' },
  });

  for (let i = 0; i < poList.length; i++) {
    const po = poList[i];
    const isPaid = i % 5 === 0;
    const dueDate = new Date(po.issueDate);
    dueDate.setDate(dueDate.getDate() + 30);

    await prisma.vendorBill.upsert({
      where: { number: `BILL-2026-${1000 + i}` },
      update: {},
      create: {
        number: `BILL-2026-${1000 + i}`,
        vendorId: po.vendorId,
        vendorName: po.vendorName,
        purchaseOrderId: po.id,
        issueDate: po.issueDate,
        dueDate,
        subtotal: po.subtotal,
        taxAmount: po.taxAmount,
        totalAmount: po.totalAmount,
        paidAmount: isPaid ? po.totalAmount : new Prisma.Decimal(0),
        balance: isPaid ? new Prisma.Decimal(0) : po.totalAmount,
        status: isPaid ? 'paid' : (dueDate < now ? 'overdue' : 'unpaid'),
      }
    });
  }

  console.log('Purchase data seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
