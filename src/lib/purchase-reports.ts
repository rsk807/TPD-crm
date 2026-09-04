import { getStorageData } from "./safe-storage";

export function getPurchaseReportData() {
  const purchaseOrdersInput = getStorageData<any>("purchase_orders") || [];
  const billsInput = getStorageData<any>("purchase_bills") || [];
  const paymentsInput = getStorageData<any>("purchase_bill_payments") || [];
  const vendors = getStorageData<any>("purchase_vendors") || [];

  const getVendorName = (v: any) => {
    if (!v) return "Unknown Vendor";
    if (typeof v === "string") return v;
    if (typeof v === "object" && v.name) return v.name;
    return "Unknown Vendor";
  };

  // ============================================
  // STEP 3 - NORMALIZE DATA
  // ============================================
  const normalizedOrders = purchaseOrdersInput.map((order: any) => ({
    id: order.id || order.orderId,
    number: order.number || order.poNumber || order.orderId,
    vendor: getVendorName(order.vendorName || order.vendor),
    amount: Number(order.totalAmount || order.total || order.amount || 0),
    status: (order.status || "draft").toLowerCase(),
    createdAt: order.issueDate || order.orderDate || order.date || order.createdAt,
    items: order.items || []
  }));

  const normalizedBills = billsInput.map((bill: any) => ({
    id: bill.id,
    number: bill.number,
    vendor: getVendorName(bill.vendorName || bill.vendor),
    amount: Number(bill.totalAmount || bill.total || bill.amount || 0),
    balance: Number(bill.balance ?? (bill.totalAmount || bill.total || bill.amount || 0)),
    status: (bill.status || "unpaid").toLowerCase(),
    dueDate: bill.dueDate,
    issueDate: bill.issueDate || bill.date
  }));

  const normalizedPayments = paymentsInput.map((p: any) => ({
    id: p.id || p.paymentId,
    amount: Number(p.amount || 0),
    vendor: getVendorName(p.vendorName || p.vendor),
    date: p.date || p.paymentDate || p.createdAt
  }));

  // ============================================
  // STEP 4 - PURCHASE REPORT KPI CARDS
  // ============================================
  const totalPurchaseAmount = normalizedOrders.reduce((sum, order) => sum + order.amount, 0);
  const totalOrders = normalizedOrders.length;
  const paidBillsCount = normalizedBills.filter(b => b.status === "paid").length;
  const pendingBillsCount = normalizedBills.filter(b => b.status !== "paid" && b.status !== "void").length;
  
  const activeVendorsCount = vendors.filter((v: any) => (v.status || "").toLowerCase() === "active").length;
  const pendingFulfillmentCount = normalizedOrders.filter(o => o.status !== "received" && o.status !== "cancelled").length;

  const averagePurchaseValue = totalOrders > 0 ? totalPurchaseAmount / totalOrders : 0;

  // ============================================
  // VENDOR ANALYTICS
  // ============================================
  const vendorStats: Record<string, { orders: number; amount: number }> = {};

  normalizedOrders.forEach((order) => {
    const vendor = order.vendor;
    if (!vendorStats[vendor]) {
      vendorStats[vendor] = { orders: 0, amount: 0 };
    }
    vendorStats[vendor].orders += 1;
    vendorStats[vendor].amount += order.amount;
  });

  const topVendorEntry = Object.entries(vendorStats).sort((a, b) => b[1].amount - a[1].amount)[0];
  const topVendor = topVendorEntry ? { name: topVendorEntry[0], amount: topVendorEntry[1].amount } : { name: "N/A", amount: 0 };

  // ============================================
  // MONTHLY TREND
  // ============================================
  const monthlyMap: Record<string, { month: string; purchases: number; payments: number }> = {};
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "August", "Sep", "Oct", "Nov", "Dec"];
  const now = new Date();
  
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    monthlyMap[key] = { month: key, purchases: 0, payments: 0 };
  }

  normalizedBills.forEach((bill) => {
    const d = new Date(bill.issueDate || new Date().toISOString());
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    if (monthlyMap[key]) {
      monthlyMap[key].purchases += bill.amount;
    }
  });

  normalizedPayments.forEach((p) => {
    const d = new Date(p.date || new Date().toISOString());
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    if (monthlyMap[key]) {
      monthlyMap[key].payments += p.amount;
    }
  });

  const monthlyTrend = Object.values(monthlyMap);

  // ============================================
  // TOP VENDORS DATA TABLE
  // ============================================
  const topVendorsData = Object.entries(vendorStats).map(([name, stats]) => {
    const vendorPending = normalizedBills
      .filter(b => b.vendor === name && b.status !== "paid" && b.status !== "void")
      .reduce((sum, b) => sum + b.balance, 0);

    return {
      name,
      orders: stats.orders,
      amount: stats.amount,
      pending: vendorPending
    };
  }).sort((a, b) => b.amount - a.amount).slice(0, 10);

  return {
    raw: {
      orders: normalizedOrders,
      bills: normalizedBills,
      payments: normalizedPayments,
      vendors: vendors || []
    },
    
    totalSpend: totalPurchaseAmount,
    totalOrders,
    paidBillsCount,
    pendingBillsCount,
    activeVendorsCount,
    pendingFulfillmentCount,
    averagePurchaseValue,
    topVendor,
    
    monthlyTrend,
    topVendorsData,
    recentOrders: normalizedOrders.slice(0, 5),
    pendingBills: normalizedBills.filter(b => b.status !== "paid" && b.status !== "void").slice(0, 5)
  };
}
