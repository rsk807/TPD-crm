import React, { useState, useEffect, useCallback } from "react";
import { 
  BarChart3, 
  Calendar, 
  Download, 
  TrendingUp, 
  Search, 
  Package, 
  Truck, 
  Clock, 
  DollarSign, 
  Filter, 
  CheckCircle2, 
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

export default function PurchaseReport() {
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/reports/purchase", {
        startDate: startDate || undefined,
        endDate: endDate || undefined
      });
      if (res.success && res.data) {
        setReportData(res.data);
      }
    } catch (error) {
      toast.error("Failed to load purchase report data from database");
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
    if (!reportData?.purchaseOrders || reportData.purchaseOrders.length === 0) {
      toast.error("No purchase orders to export");
      return;
    }

    const headers = ["PO Number", "Vendor", "Date", "Status", "Total Amount"];
    const rows = reportData.purchaseOrders.map((po: any) => [
      po.poNumber || po.id,
      `"${po.vendor?.name || po.vendorName || 'Vendor'}"`,
      new Date(po.date || po.createdAt).toLocaleDateString(),
      po.status,
      po.totalAmount || 0
    ]);

    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purchase_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast.success("Purchase report exported successfully");
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] gap-4 font-jakarta italic">
        <RefreshCcw className="h-10 w-10 text-blue-600 animate-spin" />
        <p className="text-slate-500 font-bold">Loading purchase analytics from database...</p>
      </div>
    );
  }

  const totalSpend = reportData?.totalSpend || 0;
  const topVendors = reportData?.topVendors || [];
  const purchaseOrders = reportData?.purchaseOrders || [];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 font-jakarta italic pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <Truck className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100 italic">Procurement & Spend Analysis</h1>
            <p className="text-sm text-slate-500 font-medium italic">PostgreSQL purchase order & vendor spend aggregates</p>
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

      {/* Date Filter */}
      <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
        <CardContent className="p-4 flex flex-col md:flex-row items-center gap-4">
          <div className="flex items-center gap-2 text-slate-500 font-bold text-xs">
            <Calendar className="h-4 w-4" />
            Date Range:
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

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Purchase Spend</p>
                <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                  {formatCurrency(totalSpend)}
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
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Purchase Orders</p>
                <h3 className="text-2xl font-black text-emerald-600 mt-1">
                  {purchaseOrders.length}
                </h3>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Package className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Active Vendors</p>
                <h3 className="text-2xl font-black text-purple-600 mt-1">
                  {topVendors.length}
                </h3>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <Truck className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Vendor Breakdown Bar */}
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Top Vendors by Procurement Volume</CardTitle>
            <CardDescription>Spend allocation by supplier</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              {topVendors.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topVendors}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                    <Tooltip formatter={(value: any) => [`$${Number(value).toLocaleString()}`, "Spend"]} />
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

        {/* Vendor Spend Pie */}
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Supplier Distribution</CardTitle>
            <CardDescription>Percentage share of total spend</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full flex items-center justify-center">
              {topVendors.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={topVendors}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={({ name, percent }: any) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                    >
                      {topVendors.map((_: any, index: number) => (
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

      {/* Purchase Orders List */}
      <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
        <CardHeader>
          <CardTitle className="text-lg font-bold">Purchase Orders</CardTitle>
          <CardDescription>Live database purchase orders included in this report</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50/50 dark:bg-slate-800/50">
              <TableRow className="border-slate-100 dark:border-slate-800">
                <TableHead className="pl-6 text-[10px] uppercase font-bold tracking-widest text-slate-400">PO Number</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Vendor</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Order Date</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Status</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-right pr-6">Total Spend</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {purchaseOrders.length > 0 ? (
                purchaseOrders.map((po: any) => (
                  <TableRow key={po.id} className="hover:bg-slate-50/50">
                    <TableCell className="pl-6 font-bold font-mono text-blue-600">
                      {po.poNumber || po.id.slice(0, 8)}
                    </TableCell>
                    <TableCell className="font-bold text-slate-800 dark:text-slate-100">
                      {po.vendor?.name || po.vendorName || "Supplier"}
                    </TableCell>
                    <TableCell className="text-slate-500">
                      {new Date(po.date || po.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge className="text-[10px] uppercase font-bold bg-blue-50 text-blue-600">
                        {po.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right pr-6 font-mono font-bold text-slate-800 dark:text-slate-100">
                      {formatCurrency(po.totalAmount)}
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
