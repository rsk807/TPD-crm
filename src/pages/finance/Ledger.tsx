import React, { useEffect, useState, useMemo, useCallback } from "react";
import { 
  Calendar as CalendarIcon, 
  Download, 
  Filter, 
  Wallet,
  ArrowUpCircle,
  ArrowDownCircle,
  FileText,
  RefreshCcw,
  LayoutDashboard,
  X,
  Search,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { DataPagination } from "@/components/common/DataPagination";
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

type LedgerEntry = {
  id: string;
  date: string;
  description: string;
  type: string; // income, expense
  debit: number;
  credit: number;
  balance: number;
  reference?: string;
  createdAt: string;
};

export default function LedgerPage() {
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<string>("all");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  // Pagination State
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [summary, setSummary] = useState<{ totalCredit: number; totalDebit: number; netCashFlow: number } | null>(null);

  const loadLedger = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/ledger", {
        page,
        limit: pageSize,
        type: selectedType !== "all" ? selectedType : undefined,
        startDate: fromDate || undefined,
        endDate: toDate || undefined
      });

      if (res.success && res.data) {
        const items = res.data.items || (Array.isArray(res.data) ? res.data : []);
        setLedgerEntries(items);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
        if (res.data.pagination) {
          setTotalRecords(res.data.pagination.total);
          setTotalPages(res.data.pagination.pages || 1);
        } else {
          setTotalRecords(items.length);
          setTotalPages(Math.ceil(items.length / pageSize) || 1);
        }
      }
    } catch (err) {
      toast.error("Failed to load ledger from database");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, selectedType, fromDate, toDate]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const filteredEntries = useMemo(() => {
    if (!searchQuery) return ledgerEntries;
    const q = searchQuery.toLowerCase();
    return ledgerEntries.filter((entry) => 
      (entry.description || "").toLowerCase().includes(q) ||
      (entry.reference || "").toLowerCase().includes(q)
    );
  }, [ledgerEntries, searchQuery]);

  const totalCredits = useMemo(() => {
    if (!searchQuery && summary) return summary.totalCredit;
    return filteredEntries.reduce((sum, item) => sum + (Number(item.credit) || 0), 0);
  }, [filteredEntries, summary, searchQuery]);

  const totalDebits = useMemo(() => {
    if (!searchQuery && summary) return summary.totalDebit;
    return filteredEntries.reduce((sum, item) => sum + (Number(item.debit) || 0), 0);
  }, [filteredEntries, summary, searchQuery]);

  const netCashFlow = useMemo(() => {
    if (!searchQuery && summary) return summary.netCashFlow;
    return totalCredits - totalDebits;
  }, [totalCredits, totalDebits, summary, searchQuery]);

  const clearFilters = () => {
    setSelectedType("all");
    setFromDate("");
    setToDate("");
    setSearchQuery("");
    setPage(1);
    toast.info("Filters reset");
  };

  const handleExport = () => {
    const headers = ["ID", "Date", "Type", "Description", "Debit", "Credit", "Balance", "Reference"];
    const rows = filteredEntries.map(e => [
      e.id,
      e.date,
      e.type,
      `"${(e.description || '').replace(/"/g, '""')}"`,
      e.debit,
      e.credit,
      e.balance,
      e.reference || ""
    ]);
    
    const csvContent = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ledger_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast.success("Ledger exported successfully");
  };

  const getTypeBadge = (type: string) => {
    const t = (type || "").toLowerCase();
    switch (t) {
      case "income":
        return <Badge className="bg-emerald-50 text-emerald-600 border-none font-bold text-[10px] uppercase italic">Income</Badge>;
      case "expense":
        return <Badge className="bg-rose-50 text-rose-600 border-none font-bold text-[10px] uppercase italic">Expense</Badge>;
      default:
        return <Badge className="bg-blue-50 text-blue-600 border-none font-bold text-[10px] uppercase italic">{type}</Badge>;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 font-jakarta italic pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <Wallet className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100 italic">Financial Ledger</h1>
            <p className="text-sm text-slate-500 font-medium italic">Master PostgreSQL double-entry audit trail of all credits and debits.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            onClick={loadLedger}
            className="rounded-xl border-slate-200 gap-2 font-bold italic"
          >
            <RefreshCcw className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh
          </Button>

          <Button 
            variant="outline" 
            onClick={handleExport}
            className="rounded-xl border-slate-200 gap-2 font-bold italic"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>

          <Link to="/finance/dashboard">
            <Button variant="outline" className="rounded-xl border-slate-200 gap-2 font-bold italic">
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </Button>
          </Link>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Credits (Inflow)</p>
                <h3 className="text-2xl font-black text-emerald-600 mt-1">
                  ${totalCredits.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </h3>
              </div>
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ArrowUpCircle className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Debits (Outflow)</p>
                <h3 className="text-2xl font-black text-rose-600 mt-1">
                  ${totalDebits.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </h3>
              </div>
              <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <ArrowDownCircle className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Net Balance</p>
                <h3 className={cn("text-2xl font-black mt-1", netCashFlow >= 0 ? "text-blue-600" : "text-rose-600")}>
                  ${netCashFlow.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </h3>
              </div>
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
        <CardContent className="p-4 flex flex-col md:flex-row items-center gap-4">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input 
              placeholder="Search ledger by description or reference..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10 rounded-xl border-slate-200 italic"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <Select value={selectedType} onValueChange={(val) => { setSelectedType(val); setPage(1); }}>
              <SelectTrigger className="w-[140px] h-10 rounded-xl border-slate-200 font-bold italic">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent className="rounded-xl italic">
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="income">Income</SelectItem>
                <SelectItem value="expense">Expense</SelectItem>
              </SelectContent>
            </Select>

            <Input 
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
              className="w-[150px] h-10 rounded-xl border-slate-200 italic"
            />

            <Input 
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setPage(1); }}
              className="w-[150px] h-10 rounded-xl border-slate-200 italic"
            />

            <Button 
              variant="ghost" 
              size="icon" 
              onClick={clearFilters}
              className="h-10 w-10 rounded-xl text-slate-400 hover:text-rose-600"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Ledger Table */}
      <Card className="border-slate-100 dark:border-slate-800 rounded-2xl shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/50 dark:bg-slate-800/50">
              <TableRow className="border-slate-100 dark:border-slate-800">
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400 py-4 pl-6">Date</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Type</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Description</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Reference</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-right">Debit</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-right">Credit</TableHead>
                <TableHead className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-right pr-6">Running Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-slate-400 italic">
                    Loading ledger records from database...
                  </TableCell>
                </TableRow>
              ) : filteredEntries.length > 0 ? (
                filteredEntries.map((entry) => (
                  <TableRow key={entry.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <TableCell className="pl-6 font-bold text-slate-800 dark:text-slate-100">
                      {new Date(entry.date).toLocaleDateString()}
                    </TableCell>
                    <TableCell>{getTypeBadge(entry.type)}</TableCell>
                    <TableCell className="font-medium text-slate-700 dark:text-slate-300 max-w-[280px] truncate">
                      {entry.description}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-blue-600 dark:text-blue-400">
                      {entry.reference || "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-rose-600">
                      {entry.debit > 0 ? `$${Number(entry.debit).toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-emerald-600">
                      {entry.credit > 0 ? `$${Number(entry.credit).toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "—"}
                    </TableCell>
                    <TableCell className="text-right pr-6 font-mono font-black text-slate-800 dark:text-slate-100">
                      ${Number(entry.balance).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-slate-400 italic">
                    No ledger entries found in database.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <DataPagination
          page={page}
          totalPages={totalPages}
          totalRecords={totalRecords}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </Card>
    </div>
  );
}
