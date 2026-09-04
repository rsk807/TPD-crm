import React, { useEffect, useState, useMemo, useCallback } from "react";
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  TrendingUp, 
  TrendingDown, 
  Wallet, 
  Clock, 
  CheckCircle2, 
  FileText, 
  RefreshCcw, 
  X, 
  Search, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  Plus 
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
  Cell, 
  Pie, 
  Legend, 
  AreaChart, 
  Area 
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api } from "@/lib/api";

const COLORS = ["#3b82f6", "#10b981", "#6366f1", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6"];

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount || 0);
};

export default function FinanceDashboard() {
  const [stats, setStats] = useState<any>(null);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [selectedType, setSelectedType] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const [statsRes, ledgerRes] = await Promise.all([
        api.get("/finance/stats"),
        api.get("/ledger?limit=10")
      ]);

      if (statsRes.success) {
        setStats(statsRes.data);
      }
      if (ledgerRes.success && ledgerRes.data) {
        setLedgerEntries(ledgerRes.data.items || (Array.isArray(ledgerRes.data) ? ledgerRes.data : []));
      }
    } catch (error) {
      toast.error("Failed to load live finance statistics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const filteredEntries = useMemo(() => {
    if (!ledgerEntries) return [];
    return ledgerEntries.filter(entry => {
      let matchesType = true;
      if (selectedType !== "all") {
        matchesType = (entry.type || "").toLowerCase() === selectedType.toLowerCase();
      }

      const q = searchQuery.toLowerCase();
      const matchesSearch = 
        !searchQuery ||
        (entry.description || "").toLowerCase().includes(q) ||
        (entry.reference || "").toLowerCase().includes(q);

      return matchesType && matchesSearch;
    }).slice(0, 5);
  }, [ledgerEntries, selectedType, searchQuery]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] gap-4 font-jakarta italic">
        <RefreshCcw className="h-10 w-10 text-blue-600 animate-spin" />
        <p className="text-slate-500 font-bold">Connecting to PostgreSQL financial records...</p>
      </div>
    );
  }

  const mtd = stats?.mtdExpenses || 0;
  const ytd = stats?.ytdExpenses || 0;
  const pendingCount = stats?.pendingApprovals || 0;
  const monthlyTrend = stats?.monthlyTrend || [];
  const categoryStats = stats?.categoryStats || [];
  const recentExpenses = stats?.recentExpenses || [];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 font-jakarta italic pb-20">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <TrendingUp className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100 italic">Finance Command</h1>
            <p className="text-sm text-slate-500 font-medium italic">Live PostgreSQL fiscal monitoring & analytics</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link to="/finance/expenses/new">
            <Button variant="outline" className="rounded-xl border-slate-200 h-11 font-bold italic shadow-sm hover:bg-slate-50">
              <Plus className="h-4 w-4 mr-2" /> New Expense
            </Button>
          </Link>
          <Link to="/finance/ledger">
            <Button variant="outline" className="rounded-xl border-slate-200 h-11 font-bold italic shadow-sm hover:bg-slate-50">
              <FileText className="h-4 w-4 mr-2" /> View Ledger
            </Button>
          </Link>
          <Button onClick={loadDashboard} className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-11 px-6 shadow-premium font-bold italic">
            <RefreshCcw className="h-4 w-4 mr-2" /> Refresh
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">MTD Approved Expenses</p>
                <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                  {formatCurrency(mtd)}
                </h3>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Clock className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">YTD Approved Expenses</p>
                <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                  {formatCurrency(ytd)}
                </h3>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pending Approvals</p>
                <h3 className="text-2xl font-black text-amber-600 mt-1">
                  {pendingCount}
                </h3>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <FileText className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend Bar Chart */}
        <Card className="lg:col-span-2 rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Monthly Expense Outflow</CardTitle>
            <CardDescription>Live 6-month aggregate from PostgreSQL database</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full">
              {monthlyTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                    <Tooltip formatter={(value: any) => [`$${Number(value).toLocaleString()}`, "Amount"]} />
                    <Bar dataKey="amount" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400 font-medium">
                  No monthly expense data in database yet.
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Category Breakdown */}
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Category Breakdown</CardTitle>
            <CardDescription>Approved expense spend by category</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full flex items-center justify-center">
              {categoryStats.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryStats}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={({ name, percent }: any) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                    >
                      {categoryStats.map((_: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any) => formatCurrency(Number(val))} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-slate-400 text-sm text-center">No categorized expenses recorded yet.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Ledger Audit Trail */}
      <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <CardTitle className="text-lg font-bold">Recent Financial Transactions</CardTitle>
            <CardDescription>Latest double-entry postings in database</CardDescription>
          </div>
          <Link to="/finance/ledger">
            <Button variant="ghost" size="sm" className="text-blue-600 font-bold text-xs">
              View All Entries →
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50/50 dark:bg-slate-800/50">
              <TableRow className="border-slate-100 dark:border-slate-800">
                <TableHead className="pl-6 text-[10px] uppercase font-bold tracking-widest text-slate-400">Date</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Type</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Description</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-right pr-6">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredEntries.length > 0 ? (
                filteredEntries.map((entry) => (
                  <TableRow key={entry.id} className="hover:bg-slate-50/50">
                    <TableCell className="pl-6 font-bold text-slate-800 dark:text-slate-100">
                      {new Date(entry.date).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge className={cn("text-[10px] uppercase font-bold", entry.type === 'income' ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600")}>
                        {entry.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium text-slate-700 dark:text-slate-300">
                      {entry.description}
                    </TableCell>
                    <TableCell className={cn("text-right pr-6 font-mono font-bold", entry.type === 'income' ? "text-emerald-600" : "text-rose-600")}>
                      {entry.type === 'income' ? `+$${Number(entry.credit || entry.amount || 0).toLocaleString()}` : `-$${Number(entry.debit || entry.amount || 0).toLocaleString()}`}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-slate-400 italic">
                    No ledger transactions recorded in database.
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
