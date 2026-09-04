import React, { useState, useEffect, useCallback, useMemo } from "react";
import { 
  BarChart3, 
  Calendar, 
  Download, 
  TrendingUp, 
  DollarSign, 
  CreditCard, 
  Briefcase, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCcw,
  X
} from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const COLORS = ["#10b981", "#ef4444", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899"];

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount || 0);
};

export default function FinanceReport() {
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/reports/finance", {
        startDate: startDate || undefined,
        endDate: endDate || undefined
      });
      if (res.success && res.data) {
        setReportData(res.data);
      }
    } catch (error) {
      toast.error("Failed to load financial statement from database");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const resetFilters = () => {
    setStartDate("");
    setEndDate("");
    toast.info("Filters reset");
  };

  const exportCSV = () => {
    if (!reportData) {
      toast.error("No financial statement data to export");
      return;
    }

    const rows = [
      ["Metric", "Amount (USD)"],
      ["Total Income (Invoiced)", reportData.totalIncome || 0],
      ["Total Expenses (Approved)", reportData.totalExpenses || 0],
      ["Net Operating Profit", reportData.profit || 0],
      ["Accounts Receivable (Unpaid Invoices)", reportData.unpaidInvoices || 0],
      ["Accounts Payable (Unpaid Bills)", reportData.unpaidBills || 0],
    ];

    const csvContent = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `financial_statement_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast.success("Financial statement exported successfully");
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] gap-4 font-jakarta italic">
        <RefreshCcw className="h-10 w-10 text-blue-600 animate-spin" />
        <p className="text-slate-500 font-bold">Reconciling ledger & computing P&L from database...</p>
      </div>
    );
  }

  const totalIncome = reportData?.totalIncome || 0;
  const totalExpenses = reportData?.totalExpenses || 0;
  const profit = reportData?.profit || 0;
  const unpaidInvoices = reportData?.unpaidInvoices || 0;
  const unpaidBills = reportData?.unpaidBills || 0;
  const invoices = reportData?.invoices || [];
  const expenses = reportData?.expenses || [];

  const comparisonData = [
    { name: "Total Income", amount: totalIncome },
    { name: "Total Expenses", amount: totalExpenses },
  ];

  const pieData = [
    { name: "Net Profit", amount: Math.max(0, profit) },
    { name: "Total Expenses", amount: totalExpenses }
  ].filter(d => d.amount > 0);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 font-jakarta italic pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <BarChart3 className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100 italic">Financial Profit & Loss Statement</h1>
            <p className="text-sm text-slate-500 font-medium italic">PostgreSQL income vs expenses & AR/AP balances</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            onClick={loadReports}
            className="rounded-xl border-slate-200 gap-2 font-bold italic"
          >
            <RefreshCcw className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh
          </Button>

          <Button 
            variant="outline" 
            onClick={exportCSV}
            className="rounded-xl border-slate-200 gap-2 font-bold italic"
          >
            <Download className="h-4 w-4" />
            Export Statement
          </Button>
        </div>
      </div>

      {/* Date Filter */}
      <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
        <CardContent className="p-4 flex flex-col md:flex-row items-center gap-4">
          <div className="flex items-center gap-2 text-slate-500 font-bold text-xs">
            <Calendar className="h-4 w-4" />
            Accounting Period:
          </div>
          <Input 
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-[160px] h-10 rounded-xl border-slate-200 italic"
          />
          <span className="text-slate-400 font-bold">to</span>
          <Input 
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-[160px] h-10 rounded-xl border-slate-200 italic"
          />
          <Button 
            variant="ghost" 
            onClick={resetFilters}
            className="h-10 px-4 rounded-xl text-slate-500 hover:text-rose-600 gap-2 font-bold italic"
          >
            <X className="h-4 w-4" />
            Reset
          </Button>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Invoiced Revenue</p>
            <h3 className="text-2xl font-black text-emerald-600 mt-1">
              {formatCurrency(totalIncome)}
            </h3>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Operating Expenses</p>
            <h3 className="text-2xl font-black text-rose-600 mt-1">
              {formatCurrency(totalExpenses)}
            </h3>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Net Profit / (Loss)</p>
            <h3 className={cn("text-2xl font-black mt-1", profit >= 0 ? "text-blue-600" : "text-rose-600")}>
              {formatCurrency(profit)}
            </h3>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Uncollected AR</p>
            <h3 className="text-2xl font-black text-amber-600 mt-1">
              {formatCurrency(unpaidInvoices)}
            </h3>
          </CardContent>
        </Card>
      </div>

      {/* Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Revenue vs Expense Ratio</CardTitle>
            <CardDescription>Fiscal inflow vs operational outflow</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              {totalIncome > 0 || totalExpenses > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                    <Tooltip formatter={(value: any) => [`$${Number(value).toLocaleString()}`, "Amount"]} />
                    <Bar dataKey="amount" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400 font-medium">
                  No business data available yet.
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Profit Margin Distribution</CardTitle>
            <CardDescription>Net retained earnings vs costs</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full flex items-center justify-center">
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={({ name, percent }: any) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                    >
                      {pieData.map((_: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any) => formatCurrency(Number(val))} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-slate-400 text-sm text-center">No business data available yet.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Transaction Records Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Invoices */}
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Included Sales Invoices ({invoices.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow>
                  <TableHead className="pl-6 text-[10px] uppercase font-bold text-slate-400">Invoice</TableHead>
                  <TableHead className="text-[10px] uppercase font-bold text-slate-400">Status</TableHead>
                  <TableHead className="text-[10px] uppercase font-bold text-slate-400 text-right pr-6">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.length > 0 ? (
                  invoices.slice(0, 5).map((inv: any) => (
                    <TableRow key={inv.id}>
                      <TableCell className="pl-6 font-bold font-mono text-blue-600">{inv.invoiceNumber || inv.id.slice(0, 8)}</TableCell>
                      <TableCell><Badge variant="outline">{inv.status}</Badge></TableCell>
                      <TableCell className="text-right pr-6 font-mono font-bold text-emerald-600">{formatCurrency(inv.totalAmount)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-6 text-slate-400 italic">No business data available yet.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Recent Expenses */}
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Included Expenses ({expenses.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow>
                  <TableHead className="pl-6 text-[10px] uppercase font-bold text-slate-400">Description</TableHead>
                  <TableHead className="text-[10px] uppercase font-bold text-slate-400">Status</TableHead>
                  <TableHead className="text-[10px] uppercase font-bold text-slate-400 text-right pr-6">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.length > 0 ? (
                  expenses.slice(0, 5).map((exp: any) => (
                    <TableRow key={exp.id}>
                      <TableCell className="pl-6 font-bold truncate max-w-[180px]">{exp.description || exp.merchant || "Expense"}</TableCell>
                      <TableCell><Badge variant="outline">{exp.status}</Badge></TableCell>
                      <TableCell className="text-right pr-6 font-mono font-bold text-rose-600">{formatCurrency(exp.amount)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-6 text-slate-400 italic">No business data available yet.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
