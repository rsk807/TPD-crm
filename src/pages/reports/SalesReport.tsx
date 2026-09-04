import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
  BarChart3, 
  Calendar, 
  Download, 
  Filter, 
  TrendingUp, 
  Target, 
  Users, 
  Clock, 
  FileText, 
  RefreshCcw, 
  X, 
  Search, 
  ShoppingCart, 
  CheckCircle2, 
  AlertCircle, 
  DollarSign 
} from "lucide-react";
import { 
  LineChart, 
  Line, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  Cell, 
  PieChart, 
  Pie, 
  Legend 
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { api } from "@/lib/api";

const COLORS = ["#3b82f6", "#10b981", "#6366f1", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6"];

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount || 0);
};

export default function SalesReport() {
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/reports/sales", {
        startDate: fromDate || undefined,
        endDate: toDate || undefined
      });
      if (res.success && res.data) {
        setReportData(res.data);
      }
    } catch (error) {
      toast.error("Failed to load sales report from database");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const resetFilters = () => {
    setFromDate("");
    setToDate("");
    toast.info("Filters reset");
  };

  const exportCSV = () => {
    if (!reportData?.invoices || reportData.invoices.length === 0) {
      toast.error("No sales invoices to export");
      return;
    }
    
    const headers = ["Invoice #", "Customer", "Date", "Due Date", "Status", "Total Amount"];
    const rows = reportData.invoices.map((inv: any) => [
      inv.invoiceNumber || inv.id,
      `"${inv.customerName || inv.customerId || 'Customer'}"`,
      new Date(inv.issueDate || inv.createdAt).toLocaleDateString(),
      new Date(inv.dueDate).toLocaleDateString(),
      inv.status,
      inv.totalAmount || 0
    ]);
    
    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast.success("Sales report exported successfully");
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] gap-4 font-jakarta italic">
        <RefreshCcw className="h-10 w-10 text-blue-600 animate-spin" />
        <p className="text-slate-500 font-bold">Querying PostgreSQL sales metrics...</p>
      </div>
    );
  }

  const stats = reportData?.stats || { totalRevenue: 0, paidRevenue: 0, outstanding: 0 };
  const aging = reportData?.aging || { current: 0, "30_days": 0, "60_days": 0, "90_plus": 0 };
  const topCustomers = reportData?.topCustomers || [];
  const invoices = reportData?.invoices || [];

  const agingChartData = [
    { name: "Current", amount: aging.current || 0 },
    { name: "1-30 Days", amount: aging["30_days"] || 0 },
    { name: "31-60 Days", amount: aging["60_days"] || 0 },
    { name: "90+ Days", amount: aging["90_plus"] || 0 },
  ];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 font-jakarta italic pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <BarChart3 className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100 italic">Sales Analysis & Revenue</h1>
            <p className="text-sm text-slate-500 font-medium italic">PostgreSQL invoice metrics & accounts receivable analysis</p>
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
            Export CSV
          </Button>
        </div>
      </div>

      {/* Date Filter Bar */}
      <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
        <CardContent className="p-4 flex flex-col md:flex-row items-center gap-4">
          <div className="flex items-center gap-2 text-slate-500 font-bold text-xs">
            <Calendar className="h-4 w-4" />
            Date Range:
          </div>
          <Input 
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-[160px] h-10 rounded-xl border-slate-200 italic"
          />
          <span className="text-slate-400 font-bold">to</span>
          <Input 
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Invoiced Revenue</p>
                <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                  {formatCurrency(stats.totalRevenue)}
                </h3>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <DollarSign className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Collected Revenue</p>
                <h3 className="text-2xl font-black text-emerald-600 mt-1">
                  {formatCurrency(stats.paidRevenue)}
                </h3>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Outstanding Receivables</p>
                <h3 className="text-2xl font-black text-amber-600 mt-1">
                  {formatCurrency(stats.outstanding)}
                </h3>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Clock className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AR Aging Chart */}
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Accounts Receivable Aging</CardTitle>
            <CardDescription>Overdue invoice distribution</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              {invoices.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={agingChartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                    <Tooltip formatter={(value: any) => [`$${Number(value).toLocaleString()}`, "Outstanding"]} />
                    <Bar dataKey="amount" fill="#f59e0b" radius={[8, 8, 0, 0]} />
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

        {/* Top Customers Breakdown */}
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Top Customers by Revenue</CardTitle>
            <CardDescription>Highest revenue contributors</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full flex items-center justify-center">
              {topCustomers.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={topCustomers}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={({ name, percent }: any) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                    >
                      {topCustomers.map((_: any, index: number) => (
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

      {/* Invoices List */}
      <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
        <CardHeader>
          <CardTitle className="text-lg font-bold">Sales Invoices</CardTitle>
          <CardDescription>Live database invoice records included in this report</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50/50 dark:bg-slate-800/50">
              <TableRow className="border-slate-100 dark:border-slate-800">
                <TableHead className="pl-6 text-[10px] uppercase font-bold tracking-widest text-slate-400">Invoice Number</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Customer</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Due Date</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Status</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-right pr-6">Total Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {invoices.length > 0 ? (
                invoices.map((inv: any) => (
                  <TableRow key={inv.id} className="hover:bg-slate-50/50">
                    <TableCell className="pl-6 font-bold font-mono text-blue-600">
                      {inv.invoiceNumber || inv.id.slice(0, 8)}
                    </TableCell>
                    <TableCell className="font-bold text-slate-800 dark:text-slate-100">
                      {inv.customerName || inv.customerId || "Customer"}
                    </TableCell>
                    <TableCell className="text-slate-500">
                      {new Date(inv.dueDate).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge className={cn("text-[10px] uppercase font-bold", (inv.status || '').toLowerCase() === 'paid' ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600")}>
                        {inv.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right pr-6 font-mono font-bold text-slate-800 dark:text-slate-100">
                      {formatCurrency(inv.totalAmount)}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12 text-slate-400 italic">
                    No business data available yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
