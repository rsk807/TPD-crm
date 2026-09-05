import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
  Plus, 
  Search as SearchIcon, 
  Filter, 
  Download, 
  MoreVertical, 
  FileText, 
  ChevronLeft, 
  ChevronRight, 
  Eye, 
  Edit2, 
  Trash2, 
  Columns, 
  X, 
  FileSpreadsheet, 
  FileJson, 
  User, 
  Calendar as CalendarIcon, 
  Tag, 
  CheckCircle2, 
  AlertCircle, 
  CreditCard 
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger, 
  DropdownMenuSeparator, 
  DropdownMenuCheckboxItem 
} from "@/components/ui/dropdown-menu";
import { Card } from "@/components/ui/card";
import { DataPagination } from "@/components/common/DataPagination";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { RejectExpenseDialog } from "@/components/shared/RejectExpenseDialog";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { api } from "@/lib/api";

type Expense = {
  id: string;
  description: string;
  amount: number;
  currency?: string;
  date: string;
  expenseDate?: string;
  category?: any;
  categoryId?: string;
  merchant?: string;
  vendor?: any;
  paymentMethod?: string;
  reference?: string;
  receiptUrl?: string;
  status: string;
  createdBy?: string;
  createdAt: string;
};

const COLUMNS_KEY = "finance_expense_columns";

export default function ExpensesPage() {
  const navigate = useNavigate();
  
  // State
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  
  // Dynamic Sources
  const [activeCategories, setActiveCategories] = useState<any[]>([]);
  
  // Filters
  const [filters, setFilters] = useState({
    status: "all",
    categoryId: "all",
    fromDate: "",
    toDate: ""
  });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Column Visibility
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem(COLUMNS_KEY);
    return saved ? JSON.parse(saved) : {
      date: true,
      description: true,
      category: true,
      amount: true,
      method: true,
      status: true,
      by: true,
      actions: true
    };
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [expensesRes, categoriesRes] = await Promise.all([
        api.get("/expenses", {
          page: currentPage,
          limit: pageSize,
          status: filters.status !== "all" ? filters.status.toLowerCase() : undefined,
          categoryId: filters.categoryId !== "all" ? filters.categoryId : undefined,
          startDate: filters.fromDate || undefined,
          endDate: filters.toDate || undefined,
        }),
        api.get("/categories")
      ]);

      if (expensesRes.success && expensesRes.data) {
        const items = expensesRes.data.items || (Array.isArray(expensesRes.data) ? expensesRes.data : []);
        setExpenses(items);
        if (expensesRes.data.pagination) {
          setTotalRecords(expensesRes.data.pagination.total);
          setTotalPages(expensesRes.data.pagination.pages || 1);
        } else {
          setTotalRecords(items.length);
          setTotalPages(Math.ceil(items.length / pageSize) || 1);
        }
      }

      if (categoriesRes.success && categoriesRes.data) {
        setActiveCategories(Array.isArray(categoriesRes.data) ? categoriesRes.data : []);
      }
    } catch (err) {
      toast.error("Failed to load expenses from database");
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Sync Column Visibility
  useEffect(() => {
    localStorage.setItem(COLUMNS_KEY, JSON.stringify(visibleColumns));
  }, [visibleColumns]);

  // Client-side quick search filter on current page items
  const filteredExpenses = useMemo(() => {
    if (!searchQuery) return expenses;
    const query = searchQuery.toLowerCase();
    return expenses.filter(e => {
      const catName = typeof e.category === 'object' ? e.category?.name : (e.category || "");
      const merchantName = e.merchant || (typeof e.vendor === 'object' ? e.vendor?.name : e.vendor) || "";
      return (
        (e.description || "").toLowerCase().includes(query) ||
        merchantName.toLowerCase().includes(query) ||
        (e.reference || "").toLowerCase().includes(query) ||
        catName.toLowerCase().includes(query)
      );
    });
  }, [expenses, searchQuery]);

  const totalApproved = useMemo(() => {
    return expenses
      .filter(e => e.status?.toLowerCase() === "approved")
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [expenses]);

  // Dialog states
  const [expenseToDelete, setExpenseToDelete] = useState<string | null>(null);
  const [expenseToReject, setExpenseToReject] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Handlers
  const executeDeleteExpense = async () => {
    if (!expenseToDelete) return;
    setActionLoading(true);
    try {
      const res = await api.delete(`/expenses/${expenseToDelete}`);
      if (res.success) {
        toast.success("Expense deleted from database");
        setExpenseToDelete(null);
        loadData();
      } else {
        toast.error(res.message || "Failed to delete expense");
      }
    } catch (err: any) {
      toast.error(err.message || "Error deleting expense");
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      const res = await api.post(`/expenses/${id}/approve`, {});
      if (res.success) {
        toast.success("Expense approved & ledger entry recorded");
        loadData();
      } else {
        toast.error(res.message || "Failed to approve expense");
      }
    } catch (err) {
      toast.error("Error approving expense");
    }
  };

  const executeRejectExpense = async (reason: string) => {
    if (!expenseToReject) return;
    setActionLoading(true);
    try {
      const res = await api.post(`/expenses/${expenseToReject}/reject`, { reason });
      if (res.success) {
        toast.success("Expense marked as rejected");
        setExpenseToReject(null);
        loadData();
      } else {
        toast.error(res.message || "Failed to reject expense");
      }
    } catch (err: any) {
      toast.error(err.message || "Error rejecting expense");
    } finally {
      setActionLoading(false);
    }
  };

  const handleExport = (type: "csv" | "json") => {
    const data = filteredExpenses;
    if (type === "csv") {
      const headers = ["ID", "Date", "Description", "Category", "Amount", "Status", "Merchant"];
      const rows = data.map(e => [
        e.id, 
        e.date || e.expenseDate, 
        e.description, 
        typeof e.category === 'object' ? e.category?.name : (e.category || "N/A"), 
        e.amount, 
        e.status, 
        e.merchant || "N/A"
      ]);
      const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `expenses_export_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
    } else {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `expenses_export_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
    }
    toast.success(`Exported as ${type.toUpperCase()}`);
  };

  const clearFilters = () => {
    setFilters({
      status: "all",
      categoryId: "all",
      fromDate: "",
      toDate: ""
    });
    setSearchQuery("");
  };

  const getStatusBadge = (status: string) => {
    const s = (status || "").toLowerCase();
    switch (s) {
      case "approved": return <Badge className="bg-emerald-50 text-emerald-600 border-none font-bold text-[10px] uppercase tracking-widest px-2 py-0.5 shadow-sm italic"><CheckCircle2 className="h-2.5 w-2.5 mr-1" /> Approved</Badge>;
      case "rejected": return <Badge className="bg-rose-50 text-rose-600 border-none font-bold text-[10px] uppercase tracking-widest px-2 py-0.5 shadow-sm italic"><AlertCircle className="h-2.5 w-2.5 mr-1" /> Rejected</Badge>;
      default: return <Badge className="bg-slate-100 text-slate-500 border-none font-bold text-[10px] uppercase tracking-widest px-2 py-0.5 shadow-sm italic">Draft</Badge>;
    }
  };

  const getCategoryBadge = (cat: any) => {
    const catName = typeof cat === 'object' ? cat?.name : (cat || "Uncategorized");
    const categoryObj = activeCategories.find(c => c.name === catName || c.id === cat);
    const color = categoryObj?.color || "#64748b";
    return (
      <div className="flex items-center gap-2">
        <div className="h-2 w-2 rounded-full" style={{ backgroundColor: color }}></div>
        <span className="text-xs font-bold text-slate-700 dark:text-slate-300 italic">{catName}</span>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12 font-jakarta italic">
      {/* Top Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
           <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
                 <FileText className="h-6 w-6 text-white" />
              </div>
              <div>
                 <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100 italic">Financial Expenses</h1>
                 <p className="text-slate-500 text-sm mt-1">Total approved on current page: <span className="text-emerald-600 font-bold tracking-wider">${totalApproved.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></p>
              </div>
           </div>
        </div>

        <div className="flex items-center gap-3">
           <Button 
             variant="outline" 
             onClick={() => setShowFilters(!showFilters)}
             className={cn("h-11 px-4 rounded-xl border-slate-200 gap-2 font-bold italic transition-all", showFilters && "bg-slate-50 border-blue-200 text-blue-600")}
           >
              <Filter className="h-4 w-4" />
              Filters
           </Button>

           <DropdownMenu>
             <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-11 px-4 rounded-xl border-slate-200 gap-2 font-bold italic">
                   <Download className="h-4 w-4" />
                   Export
                </Button>
             </DropdownMenuTrigger>
             <DropdownMenuContent className="rounded-xl italic font-bold">
                <DropdownMenuItem onClick={() => handleExport("csv")} className="gap-2">
                   <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                   CSV Export
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("json")} className="gap-2">
                   <FileJson className="h-4 w-4 text-amber-600" />
                   JSON Export
                </DropdownMenuItem>
             </DropdownMenuContent>
           </DropdownMenu>

           <Button 
             onClick={() => navigate("/finance/expenses/new")}
             className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-11 px-6 rounded-xl shadow-premium gap-2 tracking-wide italic"
           >
              <Plus className="h-4 w-4" />
              Add Expense
           </Button>
        </div>
      </div>

      {/* Expandable Filter Panel */}
      {showFilters && (
        <Card className="p-6 border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-white/[0.02] rounded-2xl shadow-inner animate-in slide-in-from-top-4 duration-300">
           <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="space-y-2">
                 <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 italic">Status</Label>
                 <Select value={filters.status} onValueChange={(val) => setFilters({...filters, status: val})}>
                    <SelectTrigger className="h-10 rounded-xl bg-white dark:bg-slate-900 border-slate-200 italic">
                       <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl italic">
                       <SelectItem value="all">All Statuses</SelectItem>
                       <SelectItem value="draft">Draft</SelectItem>
                       <SelectItem value="pending">Pending</SelectItem>
                       <SelectItem value="approved">Approved</SelectItem>
                       <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                 </Select>
              </div>

              <div className="space-y-2">
                 <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 italic">Category</Label>
                 <Select value={filters.categoryId} onValueChange={(val) => setFilters({...filters, categoryId: val})}>
                    <SelectTrigger className="h-10 rounded-xl bg-white dark:bg-slate-900 border-slate-200 italic">
                       <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl italic">
                       <SelectItem value="all">All Categories</SelectItem>
                       {activeCategories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                 </Select>
              </div>

              <div className="space-y-2">
                 <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 italic">From Date</Label>
                 <Input 
                   type="date" 
                   value={filters.fromDate}
                   onChange={(e) => setFilters({...filters, fromDate: e.target.value})}
                   className="h-10 rounded-xl bg-white dark:bg-slate-900 border-slate-200 italic" 
                 />
              </div>

              <div className="flex items-end">
                 <Button 
                   onClick={clearFilters}
                   variant="ghost" 
                   className="h-10 px-4 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 gap-2 font-bold italic"
                 >
                    <X className="h-4 w-4" />
                    Clear Filters
                 </Button>
              </div>
           </div>
        </Card>
      )}

      {/* Search and Column Management */}
      <div className="flex flex-col md:flex-row items-center gap-4">
         <div className="relative flex-1 group">
            <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
            <Input 
              placeholder="Search expenses by description, merchant, reference or category..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 h-12 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-2xl shadow-soft font-medium italic focus-visible:ring-blue-600/20" 
            />
         </div>
         
         <DropdownMenu>
            <DropdownMenuTrigger asChild>
               <Button variant="outline" className="h-12 px-4 rounded-2xl border-slate-200 gap-2 font-bold italic">
                  <Columns className="h-4 w-4" />
                  Columns
               </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56 rounded-2xl p-2 italic font-bold">
               <div className="px-2 py-1 text-[10px] uppercase font-bold text-slate-400 tracking-widest mb-1">Toggle Columns</div>
               {Object.keys(visibleColumns).map((col) => (
                 <DropdownMenuCheckboxItem
                   key={col}
                   checked={visibleColumns[col]}
                   onCheckedChange={(checked) => setVisibleColumns({ ...visibleColumns, [col]: !!checked })}
                   className="rounded-lg capitalize"
                 >
                   {col}
                 </DropdownMenuCheckboxItem>
               ))}
            </DropdownMenuContent>
         </DropdownMenu>
      </div>

      {/* Main Table Card */}
      <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-premium overflow-hidden">
         <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[1000px]">
               <thead>
                  <tr className="text-[10px] uppercase font-bold tracking-widest text-slate-400 bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 italic">
                     {visibleColumns.date && <th className="px-6 py-4">Expense Date</th>}
                     {visibleColumns.description && <th className="px-6 py-4">Expense Detail</th>}
                     {visibleColumns.category && <th className="px-6 py-4">Category</th>}
                     {visibleColumns.amount && <th className="px-6 py-4">Amount</th>}
                     {visibleColumns.method && <th className="px-6 py-4">Method</th>}
                     {visibleColumns.status && <th className="px-6 py-4 text-center">Status</th>}
                     {visibleColumns.by && <th className="px-6 py-4">Created At</th>}
                     {visibleColumns.actions && <th className="px-6 py-4 text-right">Actions</th>}
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-sm font-medium italic">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                        Loading database expense records...
                      </td>
                    </tr>
                  ) : filteredExpenses.length > 0 ? (
                    filteredExpenses.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.01] transition-colors group">
                        {visibleColumns.date && (
                          <td className="px-6 py-5">
                             <div className="flex flex-col">
                                <span className="text-slate-800 dark:text-slate-100 font-bold">{new Date(e.date || e.expenseDate || e.createdAt).toLocaleDateString()}</span>
                                <span className="text-[10px] font-mono text-blue-500 uppercase tracking-tighter">REF: {e.reference || "N/A"}</span>
                             </div>
                          </td>
                        )}
                        {visibleColumns.description && (
                          <td className="px-6 py-5">
                             <div className="flex flex-col">
                                <span className="text-slate-800 dark:text-slate-100 font-bold italic line-clamp-1">{e.description}</span>
                                <span className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5 italic">
                                   {e.merchant || (typeof e.vendor === 'object' ? e.vendor?.name : e.vendor) || "Direct"}
                                </span>
                             </div>
                          </td>
                        )}
                        {visibleColumns.category && (
                          <td className="px-6 py-5">
                             {getCategoryBadge(e.category)}
                          </td>
                        )}
                        {visibleColumns.amount && (
                          <td className="px-6 py-5">
                             <div className="flex items-center gap-1">
                                <span className="text-[10px] font-bold text-slate-400">{e.currency || "USD"}</span>
                                <span className="text-sm font-black text-slate-800 dark:text-slate-200 tracking-tight">{Number(e.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                             </div>
                          </td>
                        )}
                        {visibleColumns.method && (
                          <td className="px-6 py-5">
                             <div className="flex items-center gap-2 text-slate-500">
                                <CreditCard className="h-3.5 w-3.5" />
                                <span className="text-[11px] font-bold">{e.paymentMethod || "Bank Transfer"}</span>
                             </div>
                          </td>
                        )}
                        {visibleColumns.status && (
                          <td className="px-6 py-5 text-center">
                             {getStatusBadge(e.status)}
                          </td>
                        )}
                        {visibleColumns.by && (
                          <td className="px-6 py-5">
                             <div className="flex items-center gap-2">
                                <div className="h-6 w-6 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                   <CalendarIcon className="h-3 w-3 text-slate-500" />
                                </div>
                                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 italic">{new Date(e.createdAt).toLocaleDateString()}</span>
                             </div>
                          </td>
                        )}
                        {visibleColumns.actions && (
                          <td className="px-6 py-5 text-right">
                             <div className="flex items-center justify-end gap-1">
                                {e.status?.toLowerCase() !== 'approved' && (
                                  <>
                                    <Button 
                                      variant="ghost" 
                                      size="sm" 
                                      onClick={() => handleApprove(e.id)}
                                      className="h-8 px-2 text-emerald-600 hover:bg-emerald-50 text-xs font-bold"
                                    >
                                       Approve
                                    </Button>
                                    {e.status?.toLowerCase() !== 'rejected' && (
                                      <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        onClick={() => setExpenseToReject(e.id)}
                                        className="h-8 px-2 text-amber-600 hover:bg-amber-50 text-xs font-bold"
                                      >
                                         Reject
                                      </Button>
                                    )}
                                  </>
                                )}
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  onClick={() => navigate(`/finance/expenses/${e.id}/edit`)}
                                  className="h-8 w-8 text-blue-600 hover:bg-blue-50"
                                >
                                   <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  onClick={() => setExpenseToDelete(e.id)}
                                  className="h-8 w-8 text-rose-600 hover:bg-rose-50"
                                >
                                   <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                             </div>
                          </td>
                        )}
                      </tr>
                    ))
                  ) : (
                    <tr>
                       <td colSpan={8} className="px-6 py-20 text-center">
                          <div className="flex flex-col items-center gap-3">
                             <div className="h-14 w-14 rounded-full bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center">
                                <SearchIcon className="h-6 w-6 text-slate-300" />
                             </div>
                             <p className="text-slate-400 font-bold italic tracking-wide">No business expenses found in database.</p>
                             <Button variant="outline" onClick={clearFilters} className="rounded-xl italic font-bold border-slate-200">
                                Reset All Filters
                             </Button>
                          </div>
                       </td>
                    </tr>
                  )}
               </tbody>
            </table>
          </div>
          <DataPagination
            page={currentPage}
            totalPages={totalPages}
            totalRecords={totalRecords}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
      </Card>

      {/* Delete Expense Confirm Dialog */}
      <ConfirmDialog
        open={!!expenseToDelete}
        onOpenChange={(open) => !open && setExpenseToDelete(null)}
        title="Delete Expense Record"
        description="Are you sure you want to permanently delete this expense record from the database? This action cannot be undone."
        confirmText="Delete Expense"
        variant="destructive"
        onConfirm={executeDeleteExpense}
        loading={actionLoading}
      />

      {/* Reject Expense Dialog */}
      <RejectExpenseDialog
        open={!!expenseToReject}
        onOpenChange={(open) => !open && setExpenseToReject(null)}
        onConfirm={executeRejectExpense}
        loading={actionLoading}
      />
    </div>
  );
}
