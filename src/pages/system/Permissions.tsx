import React, { useEffect, useState, useMemo } from "react";
import { 
  Plus, 
  Search, 
  Key, 
  Filter, 
  Trash2, 
  Edit2, 
  Lock,
  MoreVertical,
  Columns,
  Check,
  X,
  AlertTriangle,
  Info,
  Calendar,
  Grid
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
import { DataPagination } from "@/components/common/DataPagination";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
    DropdownMenu, 
    DropdownMenuContent, 
    DropdownMenuItem, 
    DropdownMenuTrigger,
    DropdownMenuCheckboxItem,
    DropdownMenuLabel,
    DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { toast } from "sonner";

const GROUP_COLORS: Record<string, string> = {
    dashboard: "bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400",
    crm: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400",
    sales: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400",
    purchase: "bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400",
    inventory: "bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400",
    finance: "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/30 dark:text-cyan-400",
    expenses: "bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400",
    support: "bg-purple-50 text-purple-600 dark:bg-purple-950/30 dark:text-purple-400",
    reports: "bg-[#fdf4ff] text-[#a21caf] dark:bg-[#a21caf]/20 dark:text-[#fdf4ff]",
    system: "bg-teal-50 text-teal-600 dark:bg-teal-950/30 dark:text-teal-400",
};

const GROUPS = [
  "Dashboard",
  "CRM",
  "Sales",
  "Purchase",
  "Inventory",
  "Finance",
  "Support",
  "Reports",
  "System"
];

const ACTIONS = [
  "view",
  "create",
  "update",
  "delete",
  "approve",
  "export"
];

const autoDetectGroup = (key: string): string => {
  const name = key.toLowerCase();
  if (name.startsWith('invoice') || name.startsWith('quotation') || name.startsWith('sales') || name.startsWith('order') || name.startsWith('payment')) {
    return 'Sales';
  }
  if (name.startsWith('customer') || name.startsWith('lead') || name.startsWith('contact') || name.startsWith('department') || name.startsWith('crm') || name.startsWith('user')) {
    return 'CRM';
  }
  if (name.startsWith('bill') || name.startsWith('purchase') || name.startsWith('vendor')) {
    return 'Purchase';
  }
  if (name.startsWith('stock') || name.startsWith('inventory') || name.startsWith('product') || name.startsWith('warehouse')) {
    return 'Inventory';
  }
  if (name.startsWith('expense') || name.startsWith('ledger') || name.startsWith('category') || name.startsWith('finance')) {
    return 'Finance';
  }
  if (name.startsWith('ticket') || name.startsWith('support')) {
    return 'Support';
  }
  if (name.startsWith('report')) {
    return 'Reports';
  }
  if (name.startsWith('role') || name.startsWith('permission') || name.startsWith('settings') || name.startsWith('audit') || name.startsWith('system')) {
    return 'System';
  }
  if (name.startsWith('dashboard')) {
    return 'Dashboard';
  }
  return 'System';
};

export default function PermissionsPage() {
  const [permissions, setPermissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Filters State
  const [filterGroup, setFilterGroup] = useState<string>("all");
  const [filterAction, setFilterAction] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("newest");
  const [showFilterBar, setShowFilterBar] = useState<boolean>(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Columns visibility state
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem("permissions-table-columns");
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return {
      name: true,
      group: true,
      description: true,
      createdAt: true,
      actions: true
    };
  });

  // Persist columns in localStorage
  useEffect(() => {
    localStorage.setItem("permissions-table-columns", JSON.stringify(visibleColumns));
  }, [visibleColumns]);

  // Modal State for Create/Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [formName, setFormName] = useState("");
  const [formModule, setFormModule] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirm Modal State
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchPermissions = async () => {
    try {
      const response = await api.get('/permissions');
      if (response.success) {
        setPermissions(response.data);
      }
    } catch (error) {
      console.error("Failed to fetch permissions", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPermissions();

    const handleUpdateEvent = () => {
      fetchPermissions();
    };

    window.addEventListener("permissions-updated", handleUpdateEvent);
    return () => {
      window.removeEventListener("permissions-updated", handleUpdateEvent);
    };
  }, []);

  // Soft Auto-Detect input listener
  const handleKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setFormName(val);
    
    // Only auto-detect if user has not explicitly typed or chosen a custom module value
    const detected = autoDetectGroup(val);
    setFormModule(detected);
  };

  // Check unique constraints dynamically
  const isKeyUnique = (key: string, originalId?: string) => {
    return !permissions.some(p => p.name.toLowerCase() === key.toLowerCase() && p.id !== originalId);
  };

  // Create or Update form submission handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    const cleanModule = formModule.trim();
    const cleanDesc = formDescription.trim();

    if (!cleanName) {
      toast.error("Permission key is required");
      return;
    }

    if (cleanName !== cleanName.toLowerCase()) {
      toast.error("Permission key must be lowercase only");
      return;
    }

    const dotNotationPattern = /^[a-z0-0_]+\.[a-z0-9_]+$/;
    if (!cleanName.includes('.') || cleanName.startsWith('.') || cleanName.endsWith('.')) {
      toast.error("Permission key must use dot notation (e.g., module.action)");
      return;
    }

    if (!isKeyUnique(cleanName, editingItem?.id)) {
      toast.error(`Permission key "${cleanName}" already exists!`);
      return;
    }

    setSubmitting(true);
    try {
      if (editingItem) {
        // Edit 
        const res = await api.put(`/permissions/${editingItem.id}`, {
          name: cleanName,
          module: cleanModule,
          description: cleanDesc
        });
        if (res.success) {
          toast.success("Permission updated successfully");
          setModalOpen(false);
          fetchPermissions();
          window.dispatchEvent(new Event("permissions-updated"));
        } else {
          toast.error(res.message || "Failed to update permission");
        }
      } else {
        // Create
        const res = await api.post(`/permissions`, {
          name: cleanName,
          module: cleanModule,
          description: cleanDesc
        });
        if (res.success) {
          toast.success("Permission created successfully");
          setModalOpen(false);
          fetchPermissions();
          window.dispatchEvent(new Event("permissions-updated"));
        } else {
          toast.error(res.message || "Failed to create permission");
        }
      }
    } catch (err) {
      toast.error("An error occurred preserving permission state");
    } finally {
      setSubmitting(false);
    }
  };

  // Trigger edit modal
  const handleEditClick = (item: any) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormModule(item.module);
    setFormDescription(item.description || "");
    setModalOpen(true);
  };

  // Trigger delete modal
  const handleDeleteClick = (item: any) => {
    const critical = ['dashboard.view', 'role.manage', 'permission.manage', 'role.view', 'permission.view'];
    if (critical.includes(item.name)) {
      toast.error(`System safety rules prevent deleting the critical permission "${item.name}".`);
      return;
    }
    setDeletingItem(item);
    setDeleteOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/permissions/${deletingItem.id}`);
      if (res.success) {
        toast.success("Permission deleted and references cleaned up");
        setDeleteOpen(false);
        fetchPermissions();
        window.dispatchEvent(new Event("permissions-updated"));
      } else {
        toast.error(res.message || "Failed to delete permission record");
      }
    } catch (err) {
      toast.error("Server communication error during deletion");
    } finally {
      setDeleting(false);
    }
  };

  // Dynamic filter and sort logic in real-time
  const filteredAndSorted = React.useMemo(() => {
    let result = [...permissions];

    // Search input criteria
    if (searchTerm.trim() !== "") {
      const term = searchTerm.toLowerCase();
      result = result.filter(p => 
        p.name.toLowerCase().includes(term) ||
        p.module.toLowerCase().includes(term) ||
        (p.description && p.description.toLowerCase().includes(term))
      );
    }

    // Group filter mapping
    if (filterGroup !== "all") {
      result = result.filter(p => p.module.toLowerCase() === filterGroup.toLowerCase());
    }

    // Action filter mapping
    if (filterAction !== "all") {
      result = result.filter(p => {
        const parts = p.name.split('.');
        const lastPart = parts[parts.length - 1];
        return lastPart && lastPart.toLowerCase() === filterAction.toLowerCase();
      });
    }

    // Sorting algorithm execution
    result.sort((a, b) => {
      if (sortBy === "newest") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      } else if (sortBy === "oldest") {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === "alphabetical_asc") {
        return a.name.localeCompare(b.name);
      } else if (sortBy === "alphabetical_desc") {
        return b.name.localeCompare(a.name);
      }
      return 0;
    });

    return result;
  }, [permissions, searchTerm, filterGroup, filterAction, sortBy]);

  // Pagination calculation
  const totalItems = filteredAndSorted.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const paginatedList = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, currentPage, pageSize]);

  // Back page adjustment safety check
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  const toggleColumn = (columnKey: string) => {
    setVisibleColumns(prev => ({
      ...prev,
      [columnKey]: !prev[columnKey]
    }));
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Top Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-200">Permissions</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium font-sans">Define and configure fine-grained access authentication policies.</p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button 
            variant="outline" 
            onClick={() => setShowFilterBar(!showFilterBar)}
            className={cn(
              "rounded-xl border-slate-200 dark:border-slate-700 dark:text-slate-300 dark:bg-slate-900 transition-colors shadow-sm font-bold",
              showFilterBar && "bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400"
            )}
          >
            <Filter className="h-4 w-4 mr-2" /> Filters
          </Button>

          {/* Columns Selector Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="rounded-xl border-slate-200 dark:border-slate-700 dark:text-slate-300 dark:bg-slate-900 font-bold shadow-sm">
                <Columns className="h-4 w-4 mr-2" /> Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-xl p-2 dark:bg-slate-900 dark:border-slate-700 text-slate-700 dark:text-slate-300">
              <DropdownMenuLabel className="text-xs font-bold font-sans">Toggle Table Columns</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-800/50" />
              <DropdownMenuCheckboxItem checked={visibleColumns.name} onCheckedChange={() => toggleColumn("name")}>
                Permission Key
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={visibleColumns.group} onCheckedChange={() => toggleColumn("group")}>
                Group Module
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={visibleColumns.description} onCheckedChange={() => toggleColumn("description")}>
                Description
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={visibleColumns.createdAt} onCheckedChange={() => toggleColumn("createdAt")}>
                Created Date
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={visibleColumns.actions} onCheckedChange={() => toggleColumn("actions")}>
                Actions
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button 
            onClick={() => {
              setEditingItem(null);
              setFormName("");
              setFormModule("");
              setFormDescription("");
              setModalOpen(true);
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-lg shadow-blue-600/25 font-bold"
          >
            <Plus className="h-4 w-4 mr-2" /> New Permission
          </Button>
        </div>
      </div>

      {/* Dynamic Collapsible Filter Bar */}
      {showFilterBar && (
        <div className="bg-slate-50 dark:bg-[#1a1618]/50 border border-slate-100 dark:border-slate-800 p-4 rounded-3xl gap-4 grid grid-cols-1 sm:grid-cols-3 transition-all duration-300">
          <div className="space-y-1.5 col-span-1">
            <Label className="text-xs font-bold text-slate-500 dark:text-slate-400">Module Group</Label>
            <select 
              value={filterGroup} 
              onChange={(e) => setFilterGroup(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="all">All Modules</option>
              {GROUPS.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5 col-span-1">
            <Label className="text-xs font-bold text-slate-500 dark:text-slate-400">Action Type</Label>
            <select 
              value={filterAction} 
              onChange={(e) => setFilterAction(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="all">All Action Types</option>
              {ACTIONS.map(a => (
                <option key={a} value={a}>{a.toUpperCase()}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5 col-span-1">
            <Label className="text-xs font-bold text-slate-500 dark:text-slate-400">Sorting Order</Label>
            <select 
              value={sortBy} 
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="alphabetical_asc">Alphabetical (A-Z)</option>
              <option value="alphabetical_desc">Alphabetical (Z-A)</option>
            </select>
          </div>
        </div>
      )}

      {/* Filter / Search Bar */}
      <div className="bg-white dark:bg-[#151214] p-4 rounded-2xl shadow-soft border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 group w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
          <Input 
            placeholder="Search permissions by key, description, or group..." 
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1); // Reset page on type
            }}
            className="pl-10 h-10 border-none bg-slate-50 dark:bg-slate-800/50 dark:text-slate-200 rounded-xl focus-visible:ring-2 focus-visible:ring-blue-500/20 font-sans" 
          />
        </div>
      </div>

      {/* Table Data Render Container */}
      <div className="bg-white dark:bg-[#151214] rounded-3xl shadow-soft border border-slate-100 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500 font-medium dark:text-slate-400 animate-pulse">Loading permissions...</div>
        ) : paginatedList.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <div className="h-12 w-12 bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
              <Grid className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">No Permissions Found</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">Try revising your search string, group selections, or create a brand new permission node with dot notation.</p>
            </div>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-slate-50/50 dark:bg-slate-800/50">
              <TableRow className="hover:bg-transparent border-slate-100 dark:border-slate-800">
                {visibleColumns.name && <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500">Permission Key</TableHead>}
                {visibleColumns.group && <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500">Group Module</TableHead>}
                {visibleColumns.description && <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500">Description</TableHead>}
                {visibleColumns.createdAt && <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500">Created Date</TableHead>}
                {visibleColumns.actions && <TableHead className="py-4 px-6 text-right text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedList.map((perm) => (
                <TableRow key={perm.id} className="group hover:bg-slate-50/50 dark:hover:bg-white/5 transition-colors border-slate-100 dark:border-slate-800">
                  
                  {/* Column: Permission Key */}
                  {visibleColumns.name && (
                    <TableCell className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                           <Lock className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-mono font-bold text-slate-800 dark:text-slate-200">{perm.name}</span>
                      </div>
                    </TableCell>
                  )}

                  {/* Column: Group Module */}
                  {visibleColumns.group && (
                    <TableCell className="py-4 px-6">
                       <Badge variant="outline" className={cn("border-none px-2.5 py-0.5 text-[10px] uppercase font-extrabold tracking-tight rounded-lg", GROUP_COLORS[perm.module.toLowerCase()] || "bg-slate-50 text-slate-600")}>
                          {perm.module}
                       </Badge>
                    </TableCell>
                  )}

                  {/* Column: Description */}
                  {visibleColumns.description && (
                    <TableCell className="py-4 px-6 text-xs text-slate-600 dark:text-slate-400 font-medium">
                       {perm.description || `Allows access to ${perm.name}`}
                    </TableCell>
                  )}

                  {/* Column: Created Date */}
                  {visibleColumns.createdAt && (
                    <TableCell className="py-4 px-6 text-xs text-slate-400 dark:text-slate-500 font-medium font-sans">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>{new Date(perm.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                      </div>
                    </TableCell>
                  )}

                  {/* Column: Actions */}
                  {visibleColumns.actions && (
                    <TableCell className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-1 md:opacity-0 group-hover:opacity-100 transition-all duration-150">
                             <Button 
                               onClick={() => handleEditClick(perm)}
                               variant="ghost" 
                               size="icon" 
                               className="h-8 w-8 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg"
                               title="Edit Permission"
                             >
                               <Edit2 className="h-4 w-4" />
                             </Button>
                             <Button 
                               onClick={() => handleDeleteClick(perm)}
                               variant="ghost" 
                               size="icon" 
                               className="h-8 w-8 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg"
                               title="Delete Permission"
                             >
                               <Trash2 className="h-4 w-4" />
                             </Button>
                        </div>
                    </TableCell>
                  )}

                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Table Pagination Controller */}
      <DataPagination
        page={currentPage}
        totalPages={totalPages}
        totalRecords={totalItems}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
      />

      {/* Forms Component: Create / Edit Permission Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="rounded-2xl dark:bg-[#1a1618] dark:border-slate-800 max-w-md">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold dark:text-slate-100 font-sans">
                {editingItem ? "Edit Permission Key" : "Create New Permission"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                A permission key acts as access level verification using the standard Spatie system design formats.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {/* Field: Name Key */}
              <div className="space-y-1">
                <Label htmlFor="perm-name" className="text-xs font-extrabold dark:text-slate-300">Permission Key (lowercase & dot notation)</Label>
                <Input 
                  id="perm-name"
                  placeholder="e.g. invoice.create, user.approve"
                  value={formName}
                  onChange={handleKeyChange}
                  className="rounded-xl dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-100 font-mono text-xs h-10.5"
                />
                <p className="text-[10px] text-slate-400 font-medium">Use lowercase dot notation strictly dividing scope and operations.</p>
              </div>

              {/* Field: Group Module */}
              <div className="space-y-1">
                <Label htmlFor="perm-module" className="text-xs font-extrabold dark:text-slate-300">Group Module Category</Label>
                <select 
                  id="perm-module"
                  value={formModule}
                  onChange={(e) => setFormModule(e.target.value)}
                  className="w-full h-10.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="">Choose Module...</option>
                  {GROUPS.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 font-medium">Automatically detected based on dot notation prefix, can be adjusted manually.</p>
              </div>

              {/* Field: Description */}
              <div className="space-y-1">
                <Label htmlFor="perm-desc" className="text-xs font-extrabold dark:text-slate-300">Description</Label>
                <Input 
                  id="perm-desc"
                  placeholder="Explain what access privileges this permission covers..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="rounded-xl dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-100 text-xs h-10.5"
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setModalOpen(false)}
                className="rounded-xl dark:border-slate-700 dark:hover:bg-white/5"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={submitting}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold px-6 shadow-lg shadow-blue-600/15"
              >
                {submitting ? "Preserving record..." : editingItem ? "Apply Changes" : "Create Key"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="rounded-2xl dark:bg-[#1a1618] dark:border-slate-800 max-w-sm">
          <DialogHeader>
            <div className="h-10 w-10 bg-rose-50 dark:bg-rose-950/20 text-rose-600 rounded-xl flex items-center justify-center mb-3">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <DialogTitle className="text-lg font-bold font-sans dark:text-slate-100">
              Confirm Permission Deletion
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Are you sure you want to permanently delete permission key <strong className="font-mono text-rose-600 font-bold">{deletingItem?.name}</strong>?
            </DialogDescription>
          </DialogHeader>

          <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl flex items-start gap-2 text-[10px] text-slate-500 dark:text-slate-400 font-medium">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5" />
            <p>Deleting this record will instantly clear all assignments linked to other user Roles in the database. Active users might experience immediate access changes.</p>
          </div>

          <DialogFooter className="gap-2 mt-4">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setDeleteOpen(false)}
              className="rounded-xl dark:border-slate-700 dark:hover:bg-white/5"
            >
              Cancel Action
            </Button>
            <Button 
              type="button" 
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold px-5"
            >
              {deleting ? "Removing..." : "Delete Permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
