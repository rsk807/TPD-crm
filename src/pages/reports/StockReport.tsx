import React, { useState, useEffect, useCallback } from "react";
import { 
  BarChart3, 
  Calendar, 
  Download, 
  Package, 
  AlertTriangle, 
  Box, 
  Search, 
  RefreshCcw,
  Warehouse as WarehouseIcon
} from "lucide-react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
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
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { toast } from "sonner";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6"];

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount || 0);
};

export default function StockReport() {
  const [reportData, setReportData] = useState<any>(null);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [warehouseId, setWarehouseId] = useState("all");

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      const [reportRes, whRes] = await Promise.all([
        api.get("/reports/stock", {
          warehouseId: warehouseId !== "all" ? warehouseId : undefined
        }),
        api.get("/inventory/warehouses")
      ]);

      if (reportRes.success && reportRes.data) {
        setReportData(reportRes.data);
      }
      if (whRes.success && whRes.data) {
        setWarehouses(Array.isArray(whRes.data) ? whRes.data : []);
      }
    } catch (error) {
      toast.error("Failed to load inventory stock report from database");
    } finally {
      setLoading(false);
    }
  }, [warehouseId]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const exportCSV = () => {
    if (!reportData?.inventory || reportData.inventory.length === 0) {
      toast.error("No stock inventory records to export");
      return;
    }

    const headers = ["SKU", "Product Name", "Warehouse", "Current Stock", "Cost Price", "Valuation", "Status"];
    const rows = reportData.inventory.map((item: any) => [
      item.sku,
      `"${item.name.replace(/"/g, '""')}"`,
      `"${item.warehouse?.name || 'Unassigned'}"`,
      item.currentStock,
      item.costPrice,
      (item.currentStock * item.costPrice),
      item.status
    ]);

    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stock_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast.success("Stock report exported successfully");
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] gap-4 font-jakarta italic">
        <RefreshCcw className="h-10 w-10 text-blue-600 animate-spin" />
        <p className="text-slate-500 font-bold">Querying PostgreSQL inventory valuation...</p>
      </div>
    );
  }

  const totalValuation = reportData?.totalValuation || 0;
  const lowStockCount = reportData?.lowStockCount || 0;
  const inventory = reportData?.inventory || [];
  const warehouseDistMap = reportData?.warehouseDistribution || {};
  const warehouseDistribution = Object.entries(warehouseDistMap).map(([name, amount]) => ({
    name,
    amount: Number(amount) || 0
  }));

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 font-jakarta italic pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <Package className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100 italic">Inventory Valuation & Stock</h1>
            <p className="text-sm text-slate-500 font-medium italic">PostgreSQL product quantities & warehouse distributions</p>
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

      {/* Warehouse Filter */}
      <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
        <CardContent className="p-4 flex items-center gap-4">
          <div className="flex items-center gap-2 text-slate-500 font-bold text-xs">
            <WarehouseIcon className="h-4 w-4" />
            Filter Warehouse:
          </div>
          <Select value={warehouseId} onValueChange={setWarehouseId}>
            <SelectTrigger className="w-[220px] h-10 rounded-xl border-slate-200 font-bold italic">
              <SelectValue placeholder="All Warehouses" />
            </SelectTrigger>
            <SelectContent className="rounded-xl italic">
              <SelectItem value="all">All Warehouses</SelectItem>
              {warehouses.map(w => (
                <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Stock Valuation</p>
                <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                  {formatCurrency(totalValuation)}
                </h3>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Box className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Tracked SKUs</p>
                <h3 className="text-2xl font-black text-emerald-600 mt-1">
                  {inventory.length}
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
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Low Stock Warnings</p>
                <h3 className="text-2xl font-black text-rose-600 mt-1">
                  {lowStockCount}
                </h3>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertTriangle className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Visual Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Valuation by Warehouse</CardTitle>
            <CardDescription>Asset distribution across storage locations</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              {warehouseDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={warehouseDistribution}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                    <Tooltip formatter={(value: any) => [`$${Number(value).toLocaleString()}`, "Valuation"]} />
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
            <CardTitle className="text-lg font-bold">Warehouse Asset Share</CardTitle>
            <CardDescription>Percentage split of inventory assets</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full flex items-center justify-center">
              {warehouseDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={warehouseDistribution}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={({ name, percent }: any) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                    >
                      {warehouseDistribution.map((_: any, index: number) => (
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

      {/* Inventory SKU Table */}
      <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
        <CardHeader>
          <CardTitle className="text-lg font-bold">Inventory Products & Stock Levels</CardTitle>
          <CardDescription>Live database product SKUs</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50/50 dark:bg-slate-800/50">
              <TableRow className="border-slate-100 dark:border-slate-800">
                <TableHead className="pl-6 text-[10px] uppercase font-bold tracking-widest text-slate-400">SKU</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Product Name</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Warehouse</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-center">Stock Level</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-right">Cost Price</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-right pr-6">Total Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {inventory.length > 0 ? (
                inventory.map((item: any) => (
                  <TableRow key={item.id} className="hover:bg-slate-50/50">
                    <TableCell className="pl-6 font-bold font-mono text-blue-600">
                      {item.sku}
                    </TableCell>
                    <TableCell className="font-bold text-slate-800 dark:text-slate-100">
                      {item.name}
                    </TableCell>
                    <TableCell className="text-slate-500">
                      {item.warehouse?.name || "Unassigned"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge className={cn("text-[10px] uppercase font-bold", item.currentStock < 10 ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600")}>
                        {item.currentStock} {item.unit || "units"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-slate-600 dark:text-slate-400">
                      {formatCurrency(item.costPrice)}
                    </TableCell>
                    <TableCell className="text-right pr-6 font-mono font-bold text-slate-800 dark:text-slate-100">
                      {formatCurrency(item.currentStock * item.costPrice)}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-slate-400 italic">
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
