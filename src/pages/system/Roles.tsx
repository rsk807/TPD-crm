import React, { useEffect, useState, useMemo } from "react";
import { 
  Plus, 
  Search, 
  Shield, 
  Users, 
  MoreVertical, 
  Trash2, 
  Edit2, 
  Key,
  Columns,
  Check,
  X,
  Info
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
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { toast } from "sonner";

const GROUP_COLORS: Record<string, string> = {
  dashboard: "bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400 border-blue-100 dark:border-blue-900/30",
  crm: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/30",
  sales: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30",
  purchase: "bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400 border-amber-100 dark:border-amber-900/30",
  inventory: "bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400 border-rose-100 dark:border-rose-900/30",
  finance: "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/30 dark:text-cyan-400 border-cyan-100 dark:border-cyan-900/30",
  expenses: "bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400 border-orange-100 dark:border-orange-900/30",
  support: "bg-purple-50 text-purple-600 dark:bg-purple-950/30 dark:text-purple-400 border-purple-100 dark:border-purple-900/30",
  reports: "bg-[#fdf4ff] text-[#a21caf] dark:bg-[#a21caf]/20 dark:text-[#fdf4ff] border-pink-100 dark:border-pink-905/30",
  system: "bg-teal-50 text-teal-600 dark:bg-teal-950/30 dark:text-teal-400 border-teal-100 dark:border-teal-900/30",
  other: "bg-slate-50 text-slate-600 dark:bg-slate-800/50 dark:text-slate-400 border-slate-100 dark:border-slate-700",
};

/** Roles the backend refuses to rename or delete. Their rights may still be tuned. */
const PROTECTED_ROLES = ['super admin', 'admin'];
/** Super Admin always holds every permission, so its matrix is read-only. */
const FROZEN_ROLES = ['super admin'];

const isProtectedRole = (name?: string) => PROTECTED_ROLES.includes((name || '').toLowerCase());
const isFrozenRole = (name?: string) => FROZEN_ROLES.includes((name || '').toLowerCase());

export default function RolesPage() {
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Role management modal states
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<any | null>(null);
  const [roleForm, setRoleForm] = useState({ name: "", description: "" });
  const [savingRole, setSavingRole] = useState(false);

  // Permission mapping modal states
  const [mappingOpen, setMappingOpen] = useState(false);
  const [activeRole, setActiveRole] = useState<any | null>(null);
  const [allPermissions, setAllPermissions] = useState<any[]>([]);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);
  const [savingPermissions, setSavingPermissions] = useState(false);

  const fetchRoles = async () => {
    try {
      const response = await api.get('/roles');
      if (response.success) {
        setRoles(response.data);
      }
    } catch (error) {
      console.error("Failed to fetch roles", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  const handleDelete = async (id: string, name: string) => {
    if (isProtectedRole(name)) {
      toast.error(`The critical '${name}' role cannot be deleted!`);
      return;
    }
    if (confirm(`Are you sure you want to delete the role "${name}"?`)) {
      try {
        const response = await api.delete(`/roles/${id}`);
        if (response.success) {
          toast.success("Role deleted successfully");
          fetchRoles();
        } else {
          toast.error(response.message || "Failed to delete role");
        }
      } catch (err) {
        toast.error("Failed to delete role");
      }
    }
  };

  // Open creation or editing modal
  const handleOpenRoleModal = (role: any | null = null) => {
    if (role) {
      setEditingRole(role);
      setRoleForm({ name: role.name, description: role.description || "" });
    } else {
      setEditingRole(null);
      setRoleForm({ name: "", description: "" });
    }
    setRoleModalOpen(true);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.name.trim()) {
      toast.error("Role Name is required");
      return;
    }

    setSavingRole(true);
    try {
      if (editingRole) {
        // Update
        const res = await api.put(`/roles/${editingRole.id}`, roleForm);
        if (res.success) {
          toast.success("Role updated successfully");
          setRoleModalOpen(false);
          fetchRoles();
        } else {
          toast.error(res.message || "Failed to update role");
        }
      } else {
        // Create
        const res = await api.post(`/roles`, roleForm);
        if (res.success) {
          toast.success("Role created successfully");
          setRoleModalOpen(false);
          fetchRoles();
        } else {
          toast.error(res.message || "Failed to create role");
        }
      }
    } catch (err) {
      toast.error("Failed to save role record");
    } finally {
      setSavingRole(false);
    }
  };

  // Open Permission Matrix Dialog
  const handleOpenPermissionsMapping = async (role: any) => {
    setActiveRole(role);
    setMappingOpen(true);
    setLoadingPermissions(true);
    try {
      // 1. Get all definitions
      const permsRes = await api.get('/permissions');
      const allPermsList = permsRes.data || [];
      setAllPermissions(allPermsList);

      // 2. Fetch specific role profile to acquire assigned permissions list
      const roleDetailsRes = await api.get(`/roles/${role.id}`);
      if (roleDetailsRes.success && roleDetailsRes.data) {
        const currentPermsIds = roleDetailsRes.data.permissions?.map((p: any) => p.permissionId) || [];
        setSelectedPermissions(currentPermsIds);
      } else {
        setSelectedPermissions([]);
      }
    } catch (err) {
      toast.error("Error fetching permission configurations");
    } finally {
      setLoadingPermissions(false);
    }
  };

  // Handle checking / unchecking permissions inside the matrix checkboxes
  const handleTogglePermission = (permId: string) => {
    if (isFrozenRole(activeRole?.name)) {
      toast.warning(`The '${activeRole?.name}' role automatically owns all permissions!`);
      return;
    }
    setSelectedPermissions(prev => 
      prev.includes(permId) 
        ? prev.filter(id => id !== permId) 
        : [...prev, permId]
    );
  };

  const handleSelectAllInModule = (modulePermissions: any[], selectAll: boolean) => {
    if (isFrozenRole(activeRole?.name)) return;
    const modulePermIds = modulePermissions.map(p => p.id);
    if (selectAll) {
      setSelectedPermissions(prev => {
        const base = prev.filter(id => !modulePermIds.includes(id));
        return [...base, ...modulePermIds];
      });
    } else {
      setSelectedPermissions(prev => prev.filter(id => !modulePermIds.includes(id)));
    }
  };

  // Save the permission values back to backend Spatie DB link
  const handleSavePermissions = async () => {
    if (!activeRole) return;
    setSavingPermissions(true);
    try {
      const res = await api.post(`/roles/${activeRole.id}/permissions`, {
        permissionIds: selectedPermissions
      });
      if (res.success) {
        toast.success(`Permissions for role "${activeRole.name}" saved successfully`);
        setMappingOpen(false);
        fetchRoles();
      } else {
        toast.error(res.message || "Failed to update permissions");
      }
    } catch (err) {
      toast.error("Server error while assigning permissions");
    } finally {
      setSavingPermissions(false);
    }
  };

  // Group helper to map permissions logically and consolidate duplicates
  const getModuleGroupName = (perm: any) => {
    // Rely strictly on the actual saved module/category value from database
    const m = perm.module;
    if (!m || typeof m !== "string" || !m.trim()) {
      return "Other";
    }

    const mClean = m.trim();
    const mLower = mClean.toLowerCase();

    // Grouping by standard expected categories or their fallbacks
    if (mLower === "crm") return "CRM";
    if (mLower === "sales") return "Sales";
    if (mLower === "purchase") return "Purchase";
    if (mLower === "inventory") return "Inventory";
    if (mLower === "finance") return "Finance";
    if (mLower === "support") return "Support";
    if (mLower === "reports") return "Reports";
    if (mLower === "system") return "System";
    if (mLower === "dashboard") return "Dashboard";

    // Cap-case title fallback for any dynamic module categories
    return mClean.charAt(0).toUpperCase() + mClean.slice(1);
  };

  // Group all permissions by module key
  const groupedPermissions = React.useMemo(() => {
    return allPermissions.reduce((acc, perm) => {
      const mod = getModuleGroupName(perm);
      if (!acc[mod]) acc[mod] = [];
      acc[mod].push(perm);
      return acc;
    }, {} as Record<string, any[]>);
  }, [allPermissions]);

  // Selected statistics helper
  const selectedCountByModule = React.useMemo(() => {
    const stats: Record<string, number> = {};
    selectedPermissions.forEach(id => {
      const perm = allPermissions.find(p => p.id === id);
      if (perm) {
        const mod = getModuleGroupName(perm);
        stats[mod] = (stats[mod] || 0) + 1;
      }
    });
    return stats;
  }, [selectedPermissions, allPermissions]);

  // Show selected permissions detailed list
  const selectedPermissionsDetails = React.useMemo(() => {
    return allPermissions
      .filter(p => selectedPermissions.includes(p.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [selectedPermissions, allPermissions]);

  // Helper for beautiful resource descriptive names
  const getResourceLabel = (prefix: string, module: string) => {
    const labels: Record<string, string> = {
      customer: "Customers",
      lead: "Opportunities",
      contact: "Contacts",
      invoice: "Invoices",
      quotation: "Quotations",
      bill: "Bills & Vouchers",
      stock: "Inventory Stock",
      product: "Products Catalog",
      expense: "Expenses Records",
      ticket: "Support Tickets",
      user: "Users Directory",
      department: "Departments List",
      role: "User Access Roles",
      permission: "System Permission Keys",
      settings: "Global Configuration",
      dashboard: "Main Dashboard HUD"
    };
    const friendlyName = labels[prefix] || prefix.charAt(0).toUpperCase() + prefix.slice(1);
    return friendlyName;
  };

  // Helper to parse permission names (handles both ':' and '.' delimiters)
  const parsePermission = (name: string) => {
    const delimiter = name.includes(':') ? ':' : '.';
    const parts = name.split(delimiter);
    const prefix = parts[0] || 'other';
    const action = parts[parts.length - 1] || 'view';
    return { prefix, action };
  };

  // Helper for column-wise toggle
  const handleToggleColumn = (action: string) => {
    if (isFrozenRole(activeRole?.name)) return;
    const colPerms = allPermissions.filter(p => {
      const { action: act } = parsePermission(p.name);
      return act === action;
    });
    const colIds = colPerms.map(p => p.id);
    const allSelected = colIds.length > 0 && colIds.every(id => selectedPermissions.includes(id));

    if (allSelected) {
      setSelectedPermissions(prev => prev.filter(id => !colIds.includes(id)));
    } else {
      setSelectedPermissions(prev => {
        const base = prev.filter(id => !colIds.includes(id));
        return [...base, ...colIds];
      });
    }
  };

  // Helper for row-wise toggle
  const handleToggleRow = (rowPrefix: string, rowPermissions: Record<string, any>) => {
    if (isFrozenRole(activeRole?.name)) return;
    const rowPermIds = Object.values(rowPermissions).map((p: any) => p.id);
    const allSelected = rowPermIds.every(id => selectedPermissions.includes(id));

    if (allSelected) {
      setSelectedPermissions(prev => prev.filter(id => !rowPermIds.includes(id)));
    } else {
      setSelectedPermissions(prev => {
        const base = prev.filter(id => !rowPermIds.includes(id));
        return [...base, ...rowPermIds];
      });
    }
  };

  // Compute unique actions found across standard permissions
  const uniqueActions = React.useMemo(() => {
    const actionsSet = new Set<string>();
    allPermissions.forEach(p => {
      const { action } = parsePermission(p.name);
      actionsSet.add(action);
    });
    
    const standardOrder = ['view', 'create', 'update', 'delete', 'manage', 'approve', 'export', 'import'];
    const actionsList = Array.from(actionsSet).map(s => s.toLowerCase());
    return standardOrder
      .filter(a => actionsList.includes(a))
      .concat(actionsList.filter(a => !standardOrder.includes(a)));
  }, [allPermissions]);

  // Compute matrix roles rows
  const matrixRows = React.useMemo(() => {
    const groupMap: Record<string, { prefix: string; module: string; permissions: Record<string, any> }> = {};
    
    allPermissions.forEach(perm => {
      const { prefix, action } = parsePermission(perm.name);
      
      if (!groupMap[prefix]) {
        groupMap[prefix] = {
          prefix,
          module: perm.module || 'System',
          permissions: {}
        };
      }
      groupMap[prefix].permissions[action] = perm;
    });
    
    return Object.values(groupMap).sort((a, b) => {
      const mCompare = a.module.localeCompare(b.module);
      if (mCompare !== 0) return mCompare;
      return a.prefix.localeCompare(b.prefix);
    });
  }, [allPermissions]);

  const filteredRoles = useMemo(() => {
    return roles.filter(role => 
      role.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [roles, searchTerm]);

  // Pagination State
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [searchTerm]);

  const totalRecords = filteredRoles.length;
  const totalPages = Math.ceil(totalRecords / pageSize);

  useEffect(() => {
    if (page > 1 && page > totalPages && totalPages > 0) {
      setPage(1);
    }
  }, [page, totalPages]);

  const paginatedRoles = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return filteredRoles.slice(startIndex, startIndex + pageSize);
  }, [filteredRoles, page, pageSize]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-200">Roles</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Manage user access levels and default system permissions.</p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" className="rounded-xl border-slate-200 dark:border-slate-700 dark:text-slate-300">
            <Columns className="h-4 w-4 mr-2" /> Columns
          </Button>
          <Button 
            onClick={() => handleOpenRoleModal(null)}
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-lg shadow-blue-600/20 font-bold"
          >
            <Plus className="h-4 w-4 mr-2" /> New Role
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl shadow-soft border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 group w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
          <Input 
            placeholder="Search roles by name..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 h-10 border-none bg-slate-50 dark:bg-slate-800/50 dark:text-slate-200 rounded-xl focus-visible:ring-2 focus-visible:ring-blue-500/20" 
          />
        </div>
      </div>

      {/* Roles Table */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-soft border border-slate-100 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500 font-medium dark:text-slate-400">Loading roles...</div>
        ) : (
          <>
            <Table>
            <TableHeader className="bg-slate-50/50 dark:bg-slate-800/50">
              <TableRow className="hover:bg-transparent border-slate-100 dark:border-slate-800">
                <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500">Role Name</TableHead>
                <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500">Permissions Count</TableHead>
                <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500">Users Count</TableHead>
                <TableHead className="py-4 px-6 text-right text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedRoles.map((role) => (
                <TableRow key={role.id} className="group hover:bg-slate-50/50 dark:hover:bg-white/5 transition-colors border-slate-100 dark:border-slate-800">
                  <TableCell className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center text-white bg-blue-600 shadow-md shadow-blue-600/10")}>
                        <Shield className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{role.name}</p>
                        <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-tighter">ID: {role.id}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-4 px-6">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border-none font-bold text-xs px-2.5 py-0.5 rounded-lg">
                        {role._count?.permissions || 0} Permissions
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="py-4 px-6">
                    <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                      <Users className="h-4 w-4" />
                      <span className="text-sm font-medium">{role._count?.users || 0} users</span>
                    </div>
                  </TableCell>
                  <TableCell className="py-4 px-6 text-right">
                    <div className="flex items-center justify-end gap-1 md:opacity-0 group-hover:opacity-100 transition-all duration-200">
                      <Button 
                        onClick={() => handleOpenPermissionsMapping(role)}
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30" 
                        title="Permissions Matrix Mapping"
                      >
                        <Key className="h-4 w-4" />
                      </Button>
                      <Button 
                        onClick={() => handleOpenRoleModal(role)}
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                        title="Edit Details"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-36 rounded-xl dark:bg-[#1a1618] dark:border-slate-800">
                          <DropdownMenuItem 
                            onClick={() => handleDelete(role.id, role.name)} 
                            className="text-rose-600 focus:text-rose-605 cursor-pointer font-bold py-2"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete Role
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataPagination
            page={page}
            totalPages={totalPages}
            totalRecords={totalRecords}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
          </>
        )}
      </div>

      {/* Add / Edit Role Modal */}
      <Dialog open={roleModalOpen} onOpenChange={setRoleModalOpen}>
        <DialogContent className="rounded-2xl dark:bg-slate-900 dark:border-slate-800 max-w-md">
          <form onSubmit={handleSaveRole}>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold dark:text-slate-100">
                {editingRole ? "Modifying Role Details" : "Create New Role"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Provide a distinct name and a helpful description explaining user authorizations.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label htmlFor="role-name" className="text-xs font-bold dark:text-slate-300">Role Name (lowercase)</Label>
                <Input 
                  id="role-name"
                  placeholder="e.g. inventory_operator, manager"
                  value={roleForm.name}
                  onChange={(e) => setRoleForm(prev => ({ ...prev, name: e.target.value.toLowerCase().replace(/\s+/g, '_') }))}
                  disabled={!!editingRole && isProtectedRole(editingRole.name)}
                  className="rounded-xl dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-200"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="role-description" className="text-xs font-bold dark:text-slate-300">Role Description</Label>
                <Input 
                  id="role-description"
                  placeholder="Describe what access authorizations this role grants."
                  value={roleForm.description}
                  onChange={(e) => setRoleForm(prev => ({ ...prev, description: e.target.value }))}
                  className="rounded-xl dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-200"
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setRoleModalOpen(false)}
                className="rounded-xl dark:border-slate-700 dark:hover:bg-white/5"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={savingRole}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold px-6 shadow-indigo"
              >
                {savingRole ? "Saving..." : "Save Role"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Permission Matrix Dialog */}
      <Dialog open={mappingOpen} onOpenChange={setMappingOpen}>
        <DialogContent 
          showCloseButton={false} 
          className="sm:max-w-none w-[92vw] lg:w-[980px] h-[90vh] max-h-[820px] rounded-2xl dark:bg-[#1a1619] dark:border-slate-800 overflow-hidden p-0 flex flex-col border-none shadow-2xl z-[100]"
        >
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-[#1a1619]">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2 text-slate-800 dark:text-slate-100">
                <Shield className="h-5 w-5 text-blue-600" />
                <span>Permission Assignments: <strong className="text-blue-600 uppercase tracking-tight">{activeRole?.name}</strong></span>
              </h2>
              <p className="text-slate-500 text-[11px] font-medium mt-1 uppercase tracking-widest italic animate-pulse">Verify and configure permission access policies. Changes apply immediately upon logging in again.</p>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setMappingOpen(false)} 
              className="h-8 w-8 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-full transition-all"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-slate-50/10 dark:bg-slate-950/5">
            {/* Selected Permissions / Modules Summary Header */}
            {!loadingPermissions && allPermissions.length > 0 && (
              <div className="mx-6 mt-4 p-4 rounded-xl bg-white dark:bg-[#1a1618] border border-slate-150 dark:border-slate-800 flex flex-col gap-3 shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider dark:text-slate-500">
                      Currently Assigned Summary
                    </span>
                    <Badge variant="outline" className="bg-blue-50/50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/20 font-extrabold px-2 py-0.5 text-[10px]">
                      {isFrozenRole(activeRole?.name) ? "WILDCARD (*)" : `${selectedPermissions.length} Active Key${selectedPermissions.length === 1 ? "" : "s"}`}
                    </Badge>
                  </div>
                  {selectedPermissions.length > 0 && !isFrozenRole(activeRole?.name) && (
                    <button 
                      type="button" 
                      onClick={() => setSelectedPermissions([])}
                      className="text-xs text-red-505 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300 font-extrabold hover:underline"
                    >
                      Clear All Setup
                    </button>
                  )}
                </div>

                {isFrozenRole(activeRole?.name) ? (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">All module permissions are pre-allocated automatically.</div>
                ) : selectedPermissions.length === 0 ? (
                  <div className="text-[11px] text-slate-450 dark:text-slate-500 font-medium italic">No permission keys assigned yet. Click checkpoints below to customize authorization.</div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {/* Render Grouped Module Badges */}
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold mr-1">Modules:</span>
                      {Object.entries(selectedCountByModule).map(([modName, count]) => {
                        const badgeColor = GROUP_COLORS[modName.toLowerCase()] || "bg-slate-100 text-slate-700 dark:bg-slate-800/50 dark:text-slate-350 border-slate-200 dark:border-slate-700";
                        return (
                          <Badge 
                            key={modName} 
                            variant="outline" 
                            className={cn("px-2 py-0.5 text-[10px] font-extrabold border rounded-md", badgeColor)}
                          >
                            {modName} ({count})
                          </Badge>
                        );
                      })}
                    </div>

                    {/* Render Individual Keys Scroll list */}
                    <div className="max-h-16 overflow-y-auto mt-1 border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-black/10 rounded-lg p-2 flex flex-wrap gap-1">
                      {selectedPermissionsDetails.map(perm => (
                        <div 
                          key={perm.id}
                          className="flex items-center gap-1 bg-white dark:bg-[#1a1618] hover:bg-red-50 dark:hover:bg-red-950/25 dark:border-slate-800 border border-slate-150 pl-2 pr-1.5 py-0.5 rounded-lg text-[10px] font-mono font-bold text-slate-650 dark:text-slate-350 transition-colors group cursor-pointer"
                          title="Click to deselect"
                          onClick={() => handleTogglePermission(perm.id)}
                        >
                          <span>{perm.name}</span>
                          <X className="h-3 w-3 text-slate-400 group-hover:text-red-500 transition-colors" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {isFrozenRole(activeRole?.name) && (
              <div className="mx-6 mt-4 mb-2 bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 p-3.5 rounded-xl flex items-start gap-2.5 text-xs text-blue-700 dark:text-blue-400 shrink-0">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Admin Safety Pre-lock Enabled</p>
                  <p className="mt-0.5">The system administration role operates with root wildcard permissions (`*`). You do not need to customize authorization matrix keys for administrators.</p>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {loadingPermissions ? (
                <div className="text-center py-20 text-slate-500 font-semibold dark:text-slate-400 animate-pulse">
                  Analyzing permission matrices...
                </div>
              ) : allPermissions.length === 0 ? (
                <div className="text-center py-20 text-slate-500 font-medium">No permission keys initialized. Seeding could be empty.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {Object.entries(groupedPermissions).map(([moduleName, listValue]) => {
                    const permissionsList = listValue as any[];
                    const isAllSelected = permissionsList.length > 0 && permissionsList.every(p => selectedPermissions.includes(p.id));
                    const badgeColor = GROUP_COLORS[moduleName.toLowerCase()] || "bg-slate-100 text-slate-700 dark:bg-slate-800/50 dark:text-slate-350 border-slate-250 dark:border-slate-700";

                    return (
                      <div 
                        key={moduleName} 
                        className="bg-white dark:bg-[#1a1618] rounded-2xl border border-slate-150 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4 animate-in fade-in duration-200"
                      >
                        {/* Module Header */}
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                          <div className="flex items-center gap-2">
                            <span className={cn("px-2.5 py-0.5 text-xs font-bold rounded-lg tracking-wide uppercase border", badgeColor)}>
                              {moduleName}
                            </span>
                            <span className="text-[10px] text-slate-400 dark:text-slate-505 font-bold font-mono bg-slate-100/80 dark:bg-slate-800/50 px-2 py-0.5 rounded-full">
                              {permissionsList.length} permissions
                            </span>
                          </div>
                          
                          <button
                            type="button"
                            disabled={isFrozenRole(activeRole?.name)}
                            onClick={() => handleSelectAllInModule(permissionsList, !isAllSelected)}
                            className="text-xs font-extrabold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {isAllSelected ? "Deselect All" : "Select All"}
                          </button>
                        </div>

                        {/* Permission Checkbox Box Layout */}
                        <div className="grid grid-cols-1 gap-2.5">
                          {permissionsList.map((perm) => {
                            const isChecked = isFrozenRole(activeRole?.name) || selectedPermissions.includes(perm.id);

                            return (
                              <div
                                key={perm.id}
                                onClick={() => handleTogglePermission(perm.id)}
                                className={cn(
                                  "flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none",
                                  isChecked
                                    ? "bg-blue-50/20 dark:bg-blue-950/10 border-blue-200/50 dark:border-blue-900/30"
                                    : "bg-slate-50/30 dark:bg-slate-950/5 border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-white/5"
                                )}
                              >
                                <div className="mt-0.5 flex items-center justify-center shrink-0">
                                  <Checkbox 
                                    checked={isChecked}
                                    onCheckedChange={() => handleTogglePermission(perm.id)}
                                    disabled={isFrozenRole(activeRole?.name)}
                                    className="rounded border-slate-300 dark:border-white/25 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 h-4.5 w-4.5 cursor-pointer disabled:opacity-40"
                                  />
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 font-mono break-all leading-snug">
                                      {perm.name}
                                    </span>
                                  </div>
                                  {perm.description && (
                                    <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 font-medium leading-relaxed">
                                      {perm.description}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="px-6 py-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#1a1619] flex items-center justify-end gap-3 shrink-0 relative z-[20]">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setMappingOpen(false)}
              className="h-11 px-6 rounded-lg font-bold border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors italic"
            >
              Cancel
            </Button>
            <Button 
              type="button" 
              disabled={savingPermissions || isFrozenRole(activeRole?.name)}
              onClick={handleSavePermissions}
              className="h-11 px-8 rounded-lg font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/10 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-widest text-[10px]"
            >
              {savingPermissions ? "Saving configuration..." : "Apply Permissions Mapping"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
