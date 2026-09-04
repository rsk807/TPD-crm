import { getStorageData } from "./safe-storage";

export function getFinancialReportData(startDate?: string, endDate?: string) {
  const invoices = getStorageData<any>("sales_invoices") || [];
  const salesPayments = getStorageData<any>("sales_payments") || [];
  const expenses = getStorageData<any>("finance_expenses") || [];
  const bills = getStorageData<any>("purchase_bills") || [];
  const billPayments = getStorageData<any>("purchase_bill_payments") || [];
  const categories = getStorageData<any>("finance_categories") || [];

  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;
  if (end) end.setHours(23, 59, 59, 999);

  const isInRange = (dateStr: string) => {
    if (!start || !end) return true;
    const d = new Date(dateStr);
    return d >= start && d <= end;
  };

  // 1. REVENUE (from customer payments in period)
  const filteredSalesPayments = salesPayments.filter((p: any) => isInRange(p.date || p.paymentDate || p.createdAt));
  const totalRevenue = filteredSalesPayments.reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

  // 2. COSTS (finance expenses + bill payments in period)
  const filteredExpenses = expenses.filter((e: any) => isInRange(e.expenseDate || e.date || e.createdAt));
  const expenseTotal = filteredExpenses.reduce((sum: number, e: any) => sum + Number(e.amount || 0), 0);

  const filteredBillPayments = billPayments.filter((p: any) => isInRange(p.date || p.paymentDate || p.createdAt));
  const billPaymentTotal = filteredBillPayments.reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

  const totalCosts = expenseTotal + billPaymentTotal;

  // 3. NET PROFIT
  const netProfit = totalRevenue - totalCosts;
  const profitMargin = totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : "0.0";

  // 4. AR AGING
  const today = new Date();
  const arAging = invoices
    .filter((inv: any) => (inv.status || "").toLowerCase() !== "paid" && (inv.status || "").toLowerCase() !== "void")
    .map((inv: any) => {
      const dueDate = new Date(inv.dueDate || inv.date || inv.issueDate);
      const diffTime = today.getTime() - dueDate.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      
      let bucket = "Current";
      if (diffDays > 90) bucket = "90+ Days";
      else if (diffDays > 60) bucket = "61-90 Days";
      else if (diffDays > 30) bucket = "31-60 Days";
      else if (diffDays > 0) bucket = "1-30 Days";

      return {
        id: inv.id,
        number: inv.number,
        customer: typeof inv.customer === "string" ? inv.customer : (inv.customer?.name || inv.customerName || "Unknown"),
        dueDate: inv.dueDate,
        diffDays: Math.max(0, diffDays),
        amount: Number(inv.balance ?? (inv.totalAmount || inv.total || 0)),
        bucket
      };
    });

  const arTotal = arAging.reduce((sum, item) => sum + item.amount, 0);

  // 5. AP AGING
  const apAging = bills
    .filter((bill: any) => (bill.status || "").toLowerCase() !== "paid" && (bill.status || "").toLowerCase() !== "void")
    .map((bill: any) => {
      const dueDate = new Date(bill.dueDate || bill.date || bill.issueDate);
      const diffTime = today.getTime() - dueDate.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      
      let bucket = "Current";
      if (diffDays > 90) bucket = "90+ Days";
      else if (diffDays > 60) bucket = "61-90 Days";
      else if (diffDays > 30) bucket = "31-60 Days";
      else if (diffDays > 0) bucket = "1-30 Days";

      return {
        id: bill.id,
        number: bill.number,
        vendor: typeof bill.vendor === "string" ? bill.vendor : (bill.vendor?.name || bill.vendorName || "Unknown"),
        dueDate: bill.dueDate,
        diffDays: Math.max(0, diffDays),
        amount: Number(bill.balance ?? (bill.totalAmount || bill.total || 0)),
        bucket
      };
    });

  const apTotal = apAging.reduce((sum, item) => sum + item.amount, 0);

  // 6. EXPENSES BY CATEGORY
  const expenseByCategory: Record<any, number> = {};
  filteredExpenses.forEach((e: any) => {
    const cat = e.category || "Uncategorized";
    expenseByCategory[cat] = (expenseByCategory[cat] || 0) + Number(e.amount || 0);
  });
  
  const categoryStats = Object.entries(expenseByCategory).map(([name, total]) => ({
    name,
    total,
    percentage: expenseTotal > 0 ? ((total / expenseTotal) * 100).toFixed(1) : "0.0"
  })).sort((a, b) => b.total - a.total);

  // 7. MONTHLY P&L (last 6 months)
  const monthlyMap: Record<string, { month: string; revenue: number; costs: number }> = {};
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const now = new Date();
  
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    monthlyMap[key] = { month: key, revenue: 0, costs: 0 };
  }

  // Populate Monthly Revenue
  salesPayments.forEach((p: any) => {
    const d = new Date(p.date || p.paymentDate || p.createdAt);
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    if (monthlyMap[key]) {
      monthlyMap[key].revenue += Number(p.amount || 0);
    }
  });

  // Populate Monthly Costs (Expenses)
  expenses.forEach((e: any) => {
    const d = new Date(e.expenseDate || e.date || e.createdAt);
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    if (monthlyMap[key]) {
      monthlyMap[key].costs += Number(e.amount || 0);
    }
  });

  // Populate Monthly Costs (Bill Payments)
  billPayments.forEach((p: any) => {
    const d = new Date(p.date || p.paymentDate || p.createdAt);
    const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
    if (monthlyMap[key]) {
      monthlyMap[key].costs += Number(p.amount || 0);
    }
  });

  const monthlyPL = Object.values(monthlyMap);

  return {
    totalRevenue,
    totalCosts,
    netProfit,
    profitMargin,
    accountsReceivable: arTotal,
    accountsPayable: apTotal,
    arAging,
    apAging,
    categoryStats,
    monthlyPL,
    expenseBreakdown: {
      directExpenses: expenseTotal,
      billPayments: billPaymentTotal
    }
  };
}
