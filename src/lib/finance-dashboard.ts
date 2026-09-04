import { getStorageData } from "./safe-storage";

export function getFinanceDashboardData() {
  const expenses = getStorageData<any>("finance_expenses");
  const salesPayments = getStorageData<any>("sales_payments");
  const purchaseBills = getStorageData<any>("purchase_bills");

  // ============================================
  // TOTAL REVENUE (From Customer Payments)
  // ============================================
  const totalRevenue = (salesPayments || []).reduce(
    (sum: number, item: any) => sum + Number(item.amount || 0),
    0
  );

  // ============================================
  // TOTAL EXPENSES (Approved Finance Expenses)
  // ============================================
  const approvedExpenses = (expenses || []).filter((e: any) => e.status === "Approved");
  const totalExpenses = approvedExpenses.reduce(
    (sum: number, item: any) => sum + Number(item.amount || 0),
    0
  );

  // ============================================
  // PENDING BILLS (Purchase Bills not paid)
  // ============================================
  const pendingBills = (purchaseBills || []).filter(
    (bill: any) => bill.status !== "paid" && bill.status !== "PAID" && bill.paymentStatus !== "paid"
  );

  const pendingBillsAmount = pendingBills.reduce(
    (sum: number, item: any) => sum + Number(item.amount || item.balance || 0),
    0
  );

  // ============================================
  // NET PROFIT
  // ============================================
  const netProfit = totalRevenue - totalExpenses;

  // ============================================
  // CHART DATA: EXPENSE BY CATEGORY
  // ============================================
  const expenseByCategoryMap: Record<string, number> = {};
  approvedExpenses.forEach((e: any) => {
    const cat = e.category || "Uncategorized";
    expenseByCategoryMap[cat] = (expenseByCategoryMap[cat] || 0) + Number(e.amount || 0);
  });
  const expenseCategoryData = Object.entries(expenseByCategoryMap).map(([name, value]) => ({
    name,
    value,
  }));

  // ============================================
  // CHART DATA: MONTHLY REVENUE VS EXPENSE
  // ============================================
  const monthlyMap: Record<string, { month: string; revenue: number; expense: number }> = {};
  
  // Initialize last 6 months
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    monthlyMap[key] = { month: key, revenue: 0, expense: 0 };
  }

  salesPayments.forEach((p: any) => {
    const dateStr = p.date || p.paymentDate || new Date().toISOString();
    const d = new Date(dateStr);
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    if (monthlyMap[key]) {
      monthlyMap[key].revenue += Number(p.amount || 0);
    }
  });

  approvedExpenses.forEach((e: any) => {
    const dateStr = e.expenseDate || e.date || new Date().toISOString();
    const d = new Date(dateStr);
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    if (monthlyMap[key]) {
      monthlyMap[key].expense += Number(e.amount || 0);
    }
  });

  const monthlyTrendData = Object.values(monthlyMap);

  return {
    totalRevenue,
    totalExpenses,
    pendingBillsAmount,
    netProfit,
    expenseCategoryData,
    monthlyTrendData,
    expenses: expenses || [],
    salesPayments: salesPayments || [],
    purchaseBills: purchaseBills || [],
    pendingBills: pendingBills || [],
  };
}
