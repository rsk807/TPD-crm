import { getStorageData } from "./safe-storage";

export function getSalesReportData() {
  const ordersInput = getStorageData<any>("sales_orders") || [];
  const invoicesInput = getStorageData<any>("sales_invoices") || [];
  const paymentsInput = getStorageData<any>("sales_payments") || [];
  const customers = getStorageData<any>("sales_customers") || [];
  const products = getStorageData<any>("inventory_products") || [];

  const getCustomerName = (c: any) => {
    if (!c) return "Unknown Customer";
    if (typeof c === "string") return c;
    if (typeof c === "object" && c.name) return c.name;
    return "Unknown Customer";
  };

  // ============================================
  // STEP 3 - NORMALIZE DATA
  // ============================================
  const normalizedOrders = ordersInput.map((order: any) => ({
    id: order.id || order.orderId,
    customer: getCustomerName(order.customerName || order.customer),
    amount: Number(order.totalAmount || order.total || order.amount || 0),
    status: (order.status || "draft").toLowerCase(),
    createdAt: order.createdAt || order.issueDate || order.orderDate || order.date,
    items: order.items || []
  }));

  const normalizedInvoices = invoicesInput.map((inv: any) => ({
    id: inv.id,
    number: inv.number,
    customer: getCustomerName(inv.customerName || inv.customer),
    amount: Number(inv.totalAmount || inv.total || inv.amount || 0),
    balance: Number(inv.balance ?? (inv.totalAmount || inv.total || inv.amount || 0)),
    status: (inv.status || "unpaid").toLowerCase(),
    dueDate: inv.dueDate,
    issueDate: inv.issueDate || inv.date
  }));

  const normalizedPayments = paymentsInput.map((p: any) => ({
    id: p.id,
    amount: Number(p.amount || 0),
    customer: getCustomerName(p.customerName || p.customer),
    date: p.date || p.paymentDate || p.createdAt
  }));

  // ============================================
  // TOTAL REVENUE (Based on orders total as requested by user in "REVENUE aggregated from orders")
  // OR usually revenue = collected payments. The user says "TOTAL REVENUE = sum of order totals".
  // Let's stick to their requirement. 
  // ============================================
  const totalRevenue = normalizedOrders.reduce((sum, order) => sum + order.amount, 0);

  // ============================================
  // TOTAL ORDERS
  // ============================================
  const totalOrders = normalizedOrders.length;

  // ============================================
  // PAID INVOICES / PENDING
  // ============================================
  const paidInvoicesCount = normalizedInvoices.filter(inv => inv.status === "paid").length;
  const pendingInvoicesCount = normalizedInvoices.filter(inv => inv.status !== "paid" && inv.status !== "void").length;

  // ============================================
  // AVG ORDER VALUE
  // ============================================
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  // ============================================
  // TOP CUSTOMER
  // ============================================
  const customerStats: Record<string, { orders: number; revenue: number }> = {};

  normalizedOrders.forEach((order) => {
    const customer = order.customer;
    if (!customerStats[customer]) {
      customerStats[customer] = { orders: 0, revenue: 0 };
    }
    customerStats[customer].orders += 1;
    customerStats[customer].revenue += order.amount;
  });

  const topCustomerEntry = Object.entries(customerStats).sort((a, b) => b[1].revenue - a[1].revenue)[0];
  const topCustomer = topCustomerEntry ? { name: topCustomerEntry[0], revenue: topCustomerEntry[1].revenue } : { name: "N/A", revenue: 0 };

  // ============================================
  // MONTHLY SALES TREND
  // ============================================
  const monthlyMap: Record<string, { month: string; revenue: number; payments: number }> = {};
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "August", "Sep", "Oct", "Nov", "Dec"];
  const now = new Date();
  
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    monthlyMap[key] = { month: key, revenue: 0, payments: 0 };
  }

  normalizedInvoices.forEach((inv) => {
    const d = new Date(inv.issueDate || new Date().toISOString());
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    if (monthlyMap[key]) {
      monthlyMap[key].revenue += inv.amount;
    }
  });

  normalizedPayments.forEach((p) => {
    const d = new Date(p.date || new Date().toISOString());
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    if (monthlyMap[key]) {
      monthlyMap[key].payments += p.amount;
    }
  });

  const monthlyTrendData = Object.values(monthlyMap);

  // ============================================
  // SALES BY PRODUCT
  // ============================================
  const productSalesMap: Record<string, number> = {};
  normalizedOrders.forEach((order) => {
    order.items.forEach((item: any) => {
      const name = item.productName || item.description || "Unknown Product";
      productSalesMap[name] = (productSalesMap[name] || 0) + Number(item.quantity || 0);
    });
  });
  const salesByProduct = Object.entries(productSalesMap)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  // ============================================
  // TOP CUSTOMERS DATA TABLE
  // ============================================
  const topCustomersData = Object.entries(customerStats).map(([name, stats]) => {
    // Calculate pending for this customer using normalized invoices
    const customerPending = normalizedInvoices
      .filter(inv => inv.customer === name && inv.status !== "paid" && inv.status !== "void")
      .reduce((sum, inv) => sum + inv.balance, 0);

    return {
      name,
      orders: stats.orders,
      revenue: stats.revenue,
      pending: customerPending
    };
  }).sort((a, b) => b.revenue - a.revenue).slice(0, 10);

  return {
    orders: normalizedOrders,
    invoices: normalizedInvoices,
    payments: normalizedPayments,
    customers: customers || [],
    products: products || [],

    totalRevenue,
    totalOrders,
    paidInvoicesCount,
    pendingInvoicesCount,
    averageOrderValue,
    topCustomer,
    
    monthlyTrendData,
    salesByProduct,
    topCustomersData,
    pendingPayments: normalizedInvoices.filter(inv => inv.status !== "paid" && inv.status !== "void").slice(0, 5),
    recentOrders: normalizedOrders.slice(0, 5)
  };
}
