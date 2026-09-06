import React, { useState, useEffect, useMemo, useRef } from "react";
import { 
  Plus, 
  Search, 
  MoreVertical,
  Edit2,
  Trash2,
  UserPlus,
  Mail,
  Shield,
  Filter,
  Columns,
  ChevronLeft,
  ChevronRight,
  Download,
  Check,
  X,
  Lock,
  UserCheck,
  UserMinus,
  Key,
  Eye,
  EyeOff,
  Settings
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { DataPagination } from "@/components/common/DataPagination";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription,
  DialogTrigger
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuGroup
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { ColumnVisibilityDropdown } from "@/components/shared/ColumnVisibilityDropdown";
import { useAuth } from "@/lib/AuthContext";
import { TIMEZONE_OPTIONS } from "@/lib/constants/timezones";
import { getActiveUsers } from "@/lib/resolvers";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { CreateDepartmentDialog } from "@/components/shared/CreateDepartmentDialog";
import { CreateLocationDialog } from "@/components/shared/CreateLocationDialog";
import { ResetPasswordDialog } from "@/components/shared/ResetPasswordDialog";
import { resolveUserDisplay, resolveRoleDisplay, resolveDepartmentDisplay, registerGlobalEntities } from "@/lib/resolvers";

type User = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  employeeCode: string;
  mobile: string;
  designation: string;
  status: string;
  createdAt: string;
  department?: { id: string; name: string };
  location?: { id: string; name: string };
  roles: { id: string; name: string }[];
  reportingManager?: { id: string; firstName: string; lastName: string };
};

export default function UsersPage() {
  const { canAccess } = useAuth();
  const canCreateUser = canAccess("user.create");
  const canEditUser = canAccess("user.update") || canAccess("user.manage");
  const canDeleteUser = canAccess("user.delete");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  
  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [locFilter, setLocFilter] = useState("");

  // Pagination State
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, roleFilter, deptFilter, locFilter]);

  const totalRecords = users.length;
  const totalPages = Math.ceil(totalRecords / pageSize);

  useEffect(() => {
    if (page > 1 && page > totalPages && totalPages > 0) {
      setPage(1);
    }
  }, [page, totalPages]);

  const paginatedUsers = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return users.slice(startIndex, startIndex + pageSize);
  }, [users, page, pageSize]);
  
  // Column visibility
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    name: true,
    code: true,
    email: true,
    mobile: true,
    designation: true,
    location: true,
    status: true,
    created: true,
  });

  const USER_COLUMNS = [
    { key: "name", label: "Name" },
    { key: "code", label: "Emp. Code" },
    { key: "email", label: "Email" },
    { key: "mobile", label: "Mobile" },
    { key: "designation", label: "Designation" },
    { key: "location", label: "Location" },
    { key: "status", label: "Status" },
    { key: "created", label: "Created" },
  ];

  // Modals & Dialogs
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [passwordResetUser, setPasswordResetUser] = useState<User | null>(null);
  const [isCreateDeptOpen, setIsCreateDeptOpen] = useState(false);
  const [isCreateLocOpen, setIsCreateLocOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState(false);
  
  // Form States
  const [userForm, setUserForm] = useState({
    id: "" as string | undefined,
    firstName: "",
    lastName: "",
    email: "",
    employeeCode: "",
    mobile: "",
    password: "",
    designation: "",
    departmentId: "",
    locationId: "",
    reportingManagerId: "",
    approverId: "",
    timezone: "Asia/Kolkata",
    status: "Active",
    loginAccess: true,
    roleIds: [] as string[]
  });

  const [inviteForm, setInviteForm] = useState({
    name: "",
    email: "",
    departmentId: "",
    roleId: ""
  });

  useEffect(() => {
    fetchMetadata();
    fetchUsers(true);
  }, [statusFilter, roleFilter, deptFilter, locFilter]);

  const isFirstSearch = useRef(true);
  useEffect(() => {
    if (isFirstSearch.current) {
      isFirstSearch.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetchUsers();
    }, 500); // Debounce search
    return () => clearTimeout(timer);
  }, [search]);

  const fetchMetadata = async () => {
    try {
      const [rRes, dRes, lRes] = await Promise.all([
        api.get("/roles"),
        api.get("/departments"),
        api.get("/locations")
      ]);
      if (rRes.success && rRes.data) {
        setRoles(rRes.data);
        registerGlobalEntities(rRes.data, 'role');
      }
      if (dRes.success && dRes.data) {
        setDepartments(dRes.data);
        registerGlobalEntities(dRes.data, 'department');
      }
      if (lRes.success && lRes.data) {
        setLocations(lRes.data);
        registerGlobalEntities(lRes.data);
      }
    } catch (error) {
      console.error("Metadata fetch error:", error);
    }
  };

  const fetchUsers = async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const params: any = { search };
      if (statusFilter) params.status = statusFilter;
      if (roleFilter) params.role = roleFilter;
      if (deptFilter) params.department = deptFilter;
      if (locFilter) params.location = locFilter;
      
      const query = new URLSearchParams(params).toString();
      
      const res = await api.get(`/users?${query}`);
      if (res.success && Array.isArray(res.data)) {
        setUsers(res.data);
        registerGlobalEntities(res.data, 'user');
      } else {
        setUsers([]);
      }
    } catch (error) {
      toast.error("Failed to fetch users");
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  const handleCreateUser = async () => {
    if (!userForm.email?.trim() || !userForm.firstName?.trim() || !userForm.employeeCode?.trim()) {
      toast.error("Please fill required fields (First Name, Employee Code, Email)");
      return;
    }
    if (userForm.password && userForm.password.length < 8) {
      toast.error("Password must be at least 8 characters long");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...userForm,
        firstName: userForm.firstName.trim(),
        lastName: userForm.lastName.trim(),
        email: userForm.email.trim(),
        employeeCode: userForm.employeeCode.trim(),
        password: userForm.password?.trim() || undefined,
        departmentId: userForm.departmentId && userForm.departmentId !== "none" ? userForm.departmentId : null,
        locationId: userForm.locationId && userForm.locationId !== "none" ? userForm.locationId : null,
        reportingManagerId: userForm.reportingManagerId && userForm.reportingManagerId !== "none" ? userForm.reportingManagerId : null,
        approverId: userForm.approverId && userForm.approverId !== "none" ? userForm.approverId : null,
        roleIds: userForm.roleIds || [],
      };
      const res = await api.post("/users", payload);
      if (res.success) {
        toast.success("User created successfully");
        await fetchUsers(false);
        handleCloseModal();
      } else {
        toast.error(res.error || res.message || "Failed to create user");
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Error creating user");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateUser = async () => {
    if (!userForm.email?.trim() || !userForm.firstName?.trim()) {
      toast.error("Please fill required fields (First Name, Email)");
      return;
    }
    
    const userId = userForm.id || editingUser?.id;
    if (!userId) {
      toast.error("User ID missing for update");
      return;
    }

    if (userForm.password && userForm.password.length < 8) {
      toast.error("Password must be at least 8 characters long");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...userForm,
        firstName: userForm.firstName.trim(),
        lastName: userForm.lastName.trim(),
        email: userForm.email.trim(),
        employeeCode: userForm.employeeCode?.trim() || undefined,
        password: userForm.password?.trim() || undefined,
        departmentId: userForm.departmentId && userForm.departmentId !== "none" ? userForm.departmentId : null,
        locationId: userForm.locationId && userForm.locationId !== "none" ? userForm.locationId : null,
        reportingManagerId: userForm.reportingManagerId && userForm.reportingManagerId !== "none" ? userForm.reportingManagerId : null,
        approverId: userForm.approverId && userForm.approverId !== "none" ? userForm.approverId : null,
        roleIds: userForm.roleIds || [],
      };
      const res = await api.put(`/users/${userId}`, payload);
      if (res.success) {
        toast.success("User updated successfully");
        await fetchUsers(false);
        handleCloseModal();
      } else {
        toast.error(res.error || res.message || "Failed to update user");
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Error updating user");
    } finally {
      setSubmitting(false);
    }
  };

  const executeDeleteUser = async () => {
    if (!userToDelete) return;
    setDeletingUser(true);
    try {
      const res = await api.delete(`/users/${userToDelete.id}`);
      if (res.success) {
        toast.success("User deleted successfully");
        setUserToDelete(null);
        fetchUsers();
      } else {
        toast.error(res.message || "Failed to delete user");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to delete user");
    } finally {
      setDeletingUser(false);
    }
  };

  const handleExport = () => {
    if (!users.length) {
      toast.error("Nothing to export");
      return;
    }
    const escape = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Name', 'Employee Code', 'Email', 'Mobile', 'Designation', 'Department', 'Roles', 'Status', 'Last Login'],
      ...users.map((u: any) => [
        `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim(),
        u.employeeCode, u.email, u.mobile, u.designation,
        u.department?.name ?? '',
        (u.roles ?? []).map((r: any) => r.name).join(' | '),
        u.status,
        u.lastLogin ? new Date(u.lastLogin).toLocaleString() : 'Never',
      ]),
    ];
    const blob = new Blob([rows.map(r => r.map(escape).join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'users.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${users.length} users`);
  };

  const handleToggleLoginAccess = async (user: any) => {
    const enable = user.loginAccess === false;
    try {
      const res = await api.put(`/users/${user.id}`, { loginAccess: enable });
      if (res.success) {
        toast.success(enable ? "Login access enabled" : "Login access revoked");
        fetchUsers();
      } else {
        toast.error(res.message || "Failed to update login access");
      }
    } catch {
      toast.error("Failed to update login access");
    }
  };

  const handleSendInvite = async () => {
    if (!inviteForm.email || !inviteForm.name) {
      toast.error("Name and Email are required");
      return;
    }
    try {
      const res = await api.post("/user-invitations", inviteForm);
      if (res.success) {
        toast.success("Invitation sent successfully");
        setIsInviteModalOpen(false);
        setInviteForm({ name: "", email: "", departmentId: "", roleId: "" });
      } else {
        toast.error(res.error || "Failed to send invitation");
      }
    } catch (error: any) {
      toast.error(error.message || "Error sending invitation");
    }
  };

  const resetUserForm = () => {
    setUserForm({
      id: "",
      firstName: "",
      lastName: "",
      email: "",
      employeeCode: "",
      mobile: "",
      password: "",
      designation: "",
      departmentId: "",
      locationId: "",
      reportingManagerId: "",
      approverId: "",
      timezone: "Asia/Kolkata",
      status: "Active",
      loginAccess: true,
      roleIds: []
    });
  };

  const openCreateModal = () => {
    resetUserForm();
    setModalMode("create");
    setEditingUser(null);
    setIsUserModalOpen(true);
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);
    setUserForm({
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName || "",
      email: user.email,
      employeeCode: user.employeeCode || "",
      mobile: user.mobile || "",
      password: "",
      designation: user.designation || "",
      departmentId: user.department?.id || (user as any).departmentId || "",
      locationId: user.location?.id || (user as any).locationId || "",
      reportingManagerId: user.reportingManager?.id || (user as any).reportingManagerId || "",
      approverId: (user as any).approver?.id || (user as any).approverId || "",
      timezone: (user as any).timezone || "Asia/Kolkata",
      status: user.status || "Active",
      loginAccess: (user as any).loginAccess ?? true,
      roleIds: (user.roles || []).map((r: any) => r.id)
    });
    setModalMode("edit");
    setIsUserModalOpen(true);
  };

  const handleCloseModal = () => {
    if (isCreateDeptOpen || isCreateLocOpen) return;
    setIsUserModalOpen(false);
    
    // Immediate cleanup of potential stuck styles and state
    document.body.style.overflow = 'auto';
    document.body.style.pointerEvents = 'auto';
    
    // Delay clearing everything until after the animation would typically finish
    setTimeout(() => {
      setEditingUser(null);
      setSubmitting(false); 
      resetUserForm();
    }, 300);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100">Users</h1>
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-sm">
            <span>Manage system users, roles, and access.</span>
            <Badge variant="outline" className="bg-blue-50 text-blue-600 dark:bg-blue-600/10 dark:text-blue-400 border-none px-1.5 py-0">
               {users.length} Total
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {canCreateUser && (
            <>
              <Dialog 
                open={isInviteModalOpen} 
                onOpenChange={setIsInviteModalOpen}
              >
                <DialogTrigger 
                  render={
                    <Button variant="outline" className="dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200 font-bold h-10 px-4 rounded-lg shadow-sm gap-2">
                      <Mail className="h-4 w-4 text-slate-400" />
                      <span>Invite</span>
                    </Button>
                  }
                />
                <DialogContent className="max-w-md rounded-2xl dark:bg-[#1a1619] dark:border-slate-800">
                  <DialogHeader>
                    <DialogTitle className="text-xl font-bold">Invite New User</DialogTitle>
                    <DialogDescription>Send an email invitation for account setup.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Full Name *</Label>
                      <Input 
                        value={inviteForm.name}
                        onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                        placeholder="Enter name" 
                        className="rounded-xl h-11"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email Address *</Label>
                      <Input 
                        value={inviteForm.email}
                        onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                        placeholder="Enter email" 
                        className="rounded-xl h-11"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Department</Label>
                        <Select value={inviteForm.departmentId} onValueChange={(val) => setInviteForm({ ...inviteForm, departmentId: val })}>
                          <SelectTrigger className="rounded-xl h-11">
                            <SelectValue placeholder="Select..." />
                          </SelectTrigger>
                          <SelectContent>
                            {departments.map(d => (
                              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Role</Label>
                        <Select value={inviteForm.roleId} onValueChange={(val) => setInviteForm({ ...inviteForm, roleId: val })}>
                          <SelectTrigger className="rounded-xl h-11">
                            <SelectValue placeholder="Select..." />
                          </SelectTrigger>
                          <SelectContent>
                            {roles.map(r => (
                              <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                     <Button onClick={handleSendInvite} className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold gap-2">
                        <Mail className="h-4 w-4" />
                        Send Invitation
                     </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Dialog 
                open={isUserModalOpen} 
                onOpenChange={(open) => {
                  if (isCreateDeptOpen || isCreateLocOpen) return;
                  if (!open) handleCloseModal();
                }}
                disablePointerDismissal={true}
              >
                <DialogTrigger
                  render={
                    <Button onClick={openCreateModal} className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-10 px-4 rounded-lg shadow-premium gap-2">
                      <Plus className="h-4 w-4" />
                      <span>New User</span>
                    </Button>
                  }
                />
                <DialogContent 
                  showCloseButton={false} 
                  overlayClassName="z-[90] bg-black/60 backdrop-blur-xs"
                  className="sm:max-w-none w-[92vw] lg:w-[980px] h-[90vh] max-h-[820px] rounded-2xl dark:bg-[#1a1619] dark:border-slate-800 overflow-hidden p-0 flex flex-col border-none shadow-2xl z-[100]"
                >
                   <UserForm 
                    mode={modalMode}
                    title={modalMode === 'create' ? "Create New User" : "Edit User"} 
                    formData={userForm} 
                    setFormData={setUserForm} 
                    roles={roles} 
                    departments={departments} 
                    locations={locations}
                    onSave={modalMode === 'create' ? handleCreateUser : handleUpdateUser}
                    allUsers={users}
                    onCancel={handleCloseModal}
                    onAddDepartment={() => setIsCreateDeptOpen(true)}
                    onAddLocation={() => setIsCreateLocOpen(true)}
                    submitting={submitting}
                   />

                   {/* Add Department Dialog (Nested) */}
                   <CreateDepartmentDialog
                     open={isCreateDeptOpen}
                     onOpenChange={setIsCreateDeptOpen}
                     onCreated={(dept) => {
                       setDepartments((prev) => {
                         if (prev.some(d => d.id === dept.id)) return prev;
                         return [...prev, dept];
                       });
                       setUserForm((prev) => ({ ...prev, departmentId: dept.id }));
                       registerGlobalEntities([dept], 'department');
                       fetchMetadata();
                     }}
                   />

                   {/* Add Location Dialog (Nested) */}
                   <CreateLocationDialog
                     open={isCreateLocOpen}
                     onOpenChange={setIsCreateLocOpen}
                     onCreated={(loc) => {
                       setLocations((prev) => {
                         if (prev.some(l => l.id === loc.id)) return prev;
                         return [...prev, loc];
                       });
                       setUserForm((prev) => ({ ...prev, locationId: loc.id }));
                       registerGlobalEntities([loc]);
                       fetchMetadata();
                     }}
                   />
                </DialogContent>
              </Dialog>
            </>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="p-3 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-soft dark:shadow-2xl">
        <div className="flex flex-wrap items-center gap-4">
          {/* Search - Left Side */}
          <div className="relative flex-1 min-w-[240px] group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
            <Input 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, emp. code..." 
              className="pl-10 h-11 border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 dark:text-slate-200 rounded-xl focus-visible:ring-1 focus-visible:ring-blue-500/20 transition-all" 
            />
          </div>

          {/* Filters - Center */}
          <div className="flex flex-wrap items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-11 w-[130px] border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 font-medium text-slate-600 dark:text-slate-400 rounded-xl gap-2">
                <div className="flex items-center gap-2 overflow-hidden">
                  <Filter className="h-3.5 w-3.5 shrink-0 opacity-50" />
                  <SelectValue placeholder="Status" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl shadow-premium border-slate-100 dark:border-slate-800">
                <SelectItem value="">All Status</SelectItem>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>

            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-11 w-[130px] border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 font-medium text-slate-600 dark:text-slate-400 rounded-xl gap-2 text-left">
                <SelectValue placeholder="Role">
                  {roleFilter ? resolveRoleDisplay(roleFilter, roles, "Role") : "All Roles"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="rounded-xl shadow-premium border-slate-100 dark:border-slate-800">
                <SelectItem value="">All Roles</SelectItem>
                {roles.map(r => (
                  <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger className="h-11 w-[140px] border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 font-medium text-slate-600 dark:text-slate-400 rounded-xl gap-2 text-left">
                <SelectValue placeholder="Department">
                  {deptFilter ? resolveDepartmentDisplay(deptFilter, departments, "Department") : "All Dept."}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="rounded-xl shadow-premium border-slate-100 dark:border-slate-800">
                <SelectItem value="">All Dept.</SelectItem>
                {departments.map(d => (
                  <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={locFilter} onValueChange={setLocFilter}>
              <SelectTrigger className="h-11 w-[140px] border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 font-medium text-slate-600 dark:text-slate-400 rounded-xl gap-2 text-left">
                <SelectValue placeholder="Location" />
              </SelectTrigger>
              <SelectContent className="rounded-xl shadow-premium border-slate-100 dark:border-slate-800">
                <SelectItem value="">All Locations</SelectItem>
                {locations.map(l => (
                  <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <ColumnVisibilityDropdown 
              columns={USER_COLUMNS}
              visibleColumns={visibleColumns}
              onChange={setVisibleColumns}
              persistenceKey="crm_users_column_visibility"
            />
          </div>

          {/* Export - Right Side */}
          <div className="flex items-center gap-2 ml-auto">
            <Button
              variant="outline"
              size="icon"
              title="Export to CSV"
              onClick={handleExport}
              className="h-11 w-11 rounded-xl border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
               <Download className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-soft dark:shadow-2xl">
        <div className="overflow-x-auto min-h-[400px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[11px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                {visibleColumns.name && <th className="px-6 py-4 whitespace-nowrap">Name</th>}
                {visibleColumns.code && <th className="px-6 py-4 whitespace-nowrap">Emp. Code</th>}
                {visibleColumns.email && <th className="px-6 py-4 whitespace-nowrap">Email</th>}
                {visibleColumns.mobile && <th className="px-6 py-4 whitespace-nowrap">Mobile</th>}
                {visibleColumns.designation && <th className="px-6 py-4 whitespace-nowrap">Designation</th>}
                {visibleColumns.location && <th className="px-6 py-4 whitespace-nowrap">Location</th>}
                {visibleColumns.status && <th className="px-6 py-4 whitespace-nowrap">Status</th>}
                {visibleColumns.created && <th className="px-6 py-4 whitespace-nowrap">Created</th>}
                <th className="px-6 py-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-white/5">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={8} className="px-6 py-8">
                       <div className="flex items-center gap-4">
                          <div className="h-10 w-10 bg-slate-100 dark:bg-slate-800/50 rounded-xl" />
                          <div className="space-y-2">
                             <div className="h-3 w-32 bg-slate-100 dark:bg-slate-800/50 rounded-full" />
                             <div className="h-2 w-24 bg-slate-100 dark:bg-slate-800/50 rounded-full" />
                          </div>
                       </div>
                    </td>
                  </tr>
                ))
              ) : paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="h-12 w-12 bg-slate-50 dark:bg-slate-800/50 rounded-2xl flex items-center justify-center">
                        <Search className="h-6 w-6 text-slate-300" />
                      </div>
                      <div>
                        <p className="text-slate-800 dark:text-slate-100 font-bold">No users found</p>
                        <p className="text-slate-400 text-sm">Try adjusting your filters or search.</p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors group">
                  {visibleColumns.name && (
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <Avatar className="h-11 w-11 border-2 border-white dark:border-slate-700 shadow-sm rounded-xl">
                          <AvatarFallback className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-bold text-xs">
                            {(user.firstName?.[0] || "")}{(user.lastName?.[0] || "")}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                            {user.firstName} {user.lastName}
                          </span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {user.roles.slice(0, 1).map(r => (
                              <span key={r.id} className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{r.name}</span>
                            ))}
                            {user.roles.length > 1 && (
                              <Badge variant="outline" className="h-3.5 px-1 text-[8px] border-slate-200 dark:border-slate-700 text-slate-400 bg-slate-50 dark:bg-slate-800/50 font-black">
                                +{user.roles.length - 1}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                  )}
                  {visibleColumns.code && (
                    <td className="px-6 py-4">
                      <Badge variant="outline" className="text-[11px] font-mono border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400">
                         {user.employeeCode || "N/A"}
                      </Badge>
                    </td>
                  )}
                  {visibleColumns.email && (
                    <td className="px-6 py-4">
                      <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">{user.email}</p>
                      <p className="text-[10px] text-slate-400">{user.department?.name || "No Dept."}</p>
                    </td>
                  )}
                  {visibleColumns.mobile && (
                    <td className="px-6 py-4 text-[11px] font-medium text-slate-500">{user.mobile || "—"}</td>
                  )}
                  {visibleColumns.designation && (
                    <td className="px-6 py-4 text-[11px] font-medium text-slate-500 whitespace-nowrap">{user.designation || "—"}</td>
                  )}
                  {visibleColumns.location && (
                    <td className="px-6 py-4 text-[11px] font-medium text-slate-500 whitespace-nowrap">{user.location?.name || "—"}</td>
                  )}
                  {visibleColumns.status && (
                    <td className="px-6 py-4">
                      <Badge variant="outline" className={cn(
                        "text-[10px] font-bold uppercase px-2 h-5 tracking-tighter border-none",
                        user.status === "Active" ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-600/10 dark:text-emerald-400" : "bg-red-50 text-red-600 dark:bg-red-600/10 dark:text-red-400"
                      )}>
                        {user.status}
                      </Badge>
                    </td>
                  )}
                  {visibleColumns.created && (
                    <td className="px-6 py-4 text-[10px] text-slate-400">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                  )}
                  <td className="px-6 py-4 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 rounded-2xl dark:bg-[#1a1619] dark:border-slate-800">
                        {canEditUser && (
                          <>
                            <DropdownMenuItem onClick={() => openEditModal(user)} className="rounded-xl gap-2 font-bold cursor-pointer">
                              <Edit2 className="h-3.5 w-3.5 text-blue-500" />
                              Edit Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setPasswordResetUser(user)} className="rounded-xl gap-2 font-bold cursor-pointer">
                              <Key className="h-3.5 w-3.5 text-amber-500" />
                              Reset Password
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleToggleLoginAccess(user)} className="rounded-xl gap-2 font-bold cursor-pointer">
                              <Lock className="h-3.5 w-3.5 text-emerald-500" />
                              {user.loginAccess === false ? 'Enable Login' : 'Revoke Login'}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="opacity-10" />
                          </>
                        )}
                        {canDeleteUser && (
                          <DropdownMenuItem 
                            onClick={() => setUserToDelete(user)}
                            className="rounded-xl gap-2 font-bold cursor-pointer text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete User
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              )))}
            </tbody>
          </table>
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

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={!!userToDelete}
        onOpenChange={(open) => !open && setUserToDelete(null)}
        title="Delete User Account"
        description={`Are you sure you want to delete user "${userToDelete?.firstName} ${userToDelete?.lastName || ''}" (${userToDelete?.email})? This action will disable their account access.`}
        confirmText="Delete User"
        variant="destructive"
        onConfirm={executeDeleteUser}
        loading={deletingUser}
      />

      {/* Reset Password Dialog */}
      <ResetPasswordDialog
        open={!!passwordResetUser}
        onOpenChange={(open) => !open && setPasswordResetUser(null)}
        user={passwordResetUser}
        onSuccess={() => setPasswordResetUser(null)}
      />
    </div>
  );
}

function UserForm({ 
  mode = "create",
  title, 
  formData, 
  setFormData, 
  roles, 
  departments, 
  locations,
  onSave,
  onCancel,
  allUsers,
  onAddDepartment,
  onAddLocation,
  submitting
}: { 
  mode?: "create" | "edit";
  title: string;
  formData: any;
  setFormData: any;
  roles: any[];
  departments: any[];
  locations: any[];
  onSave: () => void;
  onCancel: () => void;
  allUsers: any[];
  onAddDepartment?: () => void;
  onAddLocation?: () => void;
  submitting?: boolean;
}) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="flex flex-col h-full w-full bg-white dark:bg-[#1a1619] overflow-hidden">
      {/* modal-header */}
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-[#1a1619]">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">{title}</h2>
          <p className="text-slate-500 text-[11px] font-medium mt-1">Configure user profile and organizational access.</p>
        </div>
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={onCancel} 
          className="h-8 w-8 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-full transition-all"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* modal-body */}
      <div className="flex-1 overflow-hidden min-h-0">
        <ScrollArea className="h-full">
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              
              {/* ROW 1: Name | Employee Code */}
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Name *</Label>
                <div className="grid grid-cols-2 gap-3">
                  <Input 
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder="First Name" 
                    className="h-11 rounded-md border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/10"
                  />
                  <Input 
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    placeholder="Last Name" 
                    className="h-11 rounded-md border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Employee Code *</Label>
                <Input 
                  value={formData.employeeCode}
                  onChange={(e) => setFormData({ ...formData, employeeCode: e.target.value })}
                  placeholder="EMP-CODE" 
                  className="h-11 rounded-md border-slate-200 dark:border-slate-700 font-mono uppercase text-sm px-4 focus:ring-2 focus:ring-blue-500/10"
                />
              </div>

              {/* ROW 2: Email | Mobile */}
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Email Address *</Label>
                <Input 
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="example@company.com" 
                  className="h-11 rounded-md border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/10"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Mobile Number</Label>
                <Input 
                  value={formData.mobile}
                  onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                  placeholder="+91 XXXXX XXXXX" 
                  className="h-11 rounded-md border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/10"
                />
              </div>

              {/* ROW 3: Password (full width) */}
              {!formData.id && (
                <div className="md:col-span-2 space-y-1.5">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Security Password *</Label>
                  <div className="relative group flex items-center">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input 
                      type={showPassword ? "text" : "password"}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Enter account password" 
                      className="h-11 rounded-md border-slate-200 dark:border-slate-700 pl-10 pr-10 focus:ring-2 focus:ring-blue-500/10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none transition-colors"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      tabIndex={-1}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* ROW 4: Designation | Department */}
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Designation</Label>
                <Input 
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  placeholder="e.g. Sales Executive / Manager" 
                  className="h-11 rounded-md border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/10"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Department</Label>
                  {onAddDepartment && (
                    <button 
                      type="button" 
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onAddDepartment();
                      }}
                      className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      + Add New
                    </button>
                  )}
                </div>
                <Select value={formData.departmentId || "none"} onValueChange={(val) => setFormData({ ...formData, departmentId: val === "none" ? "" : val })}>
                  <SelectTrigger className="w-full h-11 rounded-md border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <SelectValue placeholder="Select Department">
                      {formData.departmentId && formData.departmentId !== "none"
                        ? (departments.find(d => d.id === formData.departmentId)?.name || "Select Department")
                        : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-[250px] z-[10001]">
                    <SelectItem value="none">None / Unassigned</SelectItem>
                    {departments.map(d => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* ROW 5: Reporting Manager | Approver */}
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Reporting Manager</Label>
                <Select value={formData.reportingManagerId || "none"} onValueChange={(val) => setFormData({ ...formData, reportingManagerId: val === "none" ? "" : val })}>
                  <SelectTrigger className="w-full h-11 rounded-md border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <SelectValue placeholder="Select Reporting Manager">
                      {(() => {
                        if (!formData.reportingManagerId || formData.reportingManagerId === "none") return undefined;
                        const mgr = allUsers.find(u => u.id === formData.reportingManagerId);
                        if (!mgr) return undefined;
                        const name = `${mgr.firstName || ''} ${mgr.lastName || ''}`.trim() || mgr.email;
                        const roleName = mgr.roles?.[0]?.name || mgr.designation || 'Staff';
                        const deptName = mgr.department?.name || 'General';
                        return `${name} • ${roleName} • ${deptName}`;
                      })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-[250px] z-[10001]">
                    <SelectItem value="none">None / Direct Reporting</SelectItem>
                    {getActiveUsers(allUsers).filter(u => u.id !== formData.id).map(u => {
                      const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email;
                      const roleName = u.roles?.[0]?.name || u.designation || 'Staff';
                      const deptName = u.department?.name || 'General';
                      return (
                        <SelectItem key={u.id} value={u.id}>
                          <span className="font-semibold text-slate-800 dark:text-slate-100">{name}</span>
                          <span className="text-slate-400 font-normal ml-1.5 text-[11px]">• {roleName} • {deptName}</span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Designated Approver</Label>
                <Select value={formData.approverId || "none"} onValueChange={(val) => setFormData({ ...formData, approverId: val === "none" ? "" : val })}>
                  <SelectTrigger className="w-full h-11 rounded-md border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <SelectValue placeholder="Select Designated Approver">
                      {(() => {
                        if (!formData.approverId || formData.approverId === "none") return undefined;
                        const appr = allUsers.find(u => u.id === formData.approverId);
                        if (!appr) return undefined;
                        const name = `${appr.firstName || ''} ${appr.lastName || ''}`.trim() || appr.email;
                        const roleName = appr.roles?.[0]?.name || appr.designation || 'Approver';
                        const deptName = appr.department?.name || 'General';
                        return `${name} • ${roleName} • ${deptName}`;
                      })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-[250px] z-[10001]">
                    <SelectItem value="none">None / System Admin Default</SelectItem>
                    {getActiveUsers(allUsers).filter(u => u.id !== formData.id).map(u => {
                      const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email;
                      const roleName = u.roles?.[0]?.name || u.designation || 'Staff';
                      const deptName = u.department?.name || 'General';
                      return (
                        <SelectItem key={u.id} value={u.id}>
                          <span className="font-semibold text-slate-800 dark:text-slate-100">{name}</span>
                          <span className="text-slate-400 font-normal ml-1.5 text-[11px]">• {roleName} • {deptName}</span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              {/* ROW 6: Sitting Location | Timezone */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Sitting Location</Label>
                  {onAddLocation && (
                    <button 
                      type="button" 
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onAddLocation();
                      }}
                      className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      + Add Custom
                    </button>
                  )}
                </div>
                <Select value={formData.locationId || "none"} onValueChange={(val) => setFormData({ ...formData, locationId: val === "none" ? "" : val })}>
                  <SelectTrigger className="w-full h-11 rounded-md border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <SelectValue placeholder="Select Office / Station">
                      {formData.locationId && formData.locationId !== "none"
                        ? (locations.find(l => l.id === formData.locationId)?.name || "Select Office / Station")
                        : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-[250px] z-[10001]">
                    <SelectItem value="none">None / Unassigned</SelectItem>
                    {locations.map(l => (
                      <SelectItem key={l.id} value={l.id}>
                        <div className="flex items-center justify-between gap-4">
                          <span className="font-semibold">{l.name}</span>
                          {l.address && <span className="text-[10px] text-slate-400">({l.address})</span>}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>


              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Preferred Timezone</Label>
                <Select value={formData.timezone || "Asia/Kolkata"} onValueChange={(val) => setFormData({ ...formData, timezone: val })}>
                  <SelectTrigger className="w-full h-11 rounded-md border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <SelectValue placeholder="Select Timezone">
                      {TIMEZONE_OPTIONS.find(t => t.value === (formData.timezone || "Asia/Kolkata"))?.label || "India Standard Time (IST)"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-[250px] z-[10001]">
                    {TIMEZONE_OPTIONS.map(tz => (
                      <SelectItem key={tz.value} value={tz.value}>
                        <div className="flex items-center justify-between gap-4">
                          <span className="font-semibold">{tz.label}</span>
                          <span className="text-[10px] text-slate-400 font-mono">({tz.offset})</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* ROW 7: Status & Login Access */}
              <div className="md:col-span-2 space-y-1.5">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Account Status & Login Permissions</Label>
                <div className="flex items-center gap-6 h-12 px-4 border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50/50 dark:bg-slate-900/50">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500">Status:</span>
                    <Select value={formData.status} onValueChange={(val) => setFormData({ ...formData, status: val })}>
                      <SelectTrigger className="h-8 border-none bg-transparent shadow-none p-0 focus:ring-0 font-bold min-w-[80px]">
                        <div className="flex items-center gap-2">
                           <div className={cn("h-2 w-2 rounded-full", formData.status === "Active" ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)]" : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.3)]")} />
                           <SelectValue />
                        </div>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Active">Active</SelectItem>
                        <SelectItem value="Inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="h-4 w-px bg-slate-200 dark:bg-slate-800" />
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      checked={formData.loginAccess}
                      onCheckedChange={(checked) => setFormData({ ...formData, loginAccess: !!checked })}
                      id="allow-login"
                      className="h-4 w-4 rounded"
                    />
                    <Label htmlFor="allow-login" className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">Allow System Login</Label>
                  </div>
                </div>
              </div>
            </div>

            {/* ROW 8: Clean Enterprise Roles */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Enterprise Access Roles</h3>
                <span className="text-[10px] text-slate-400">Select one or more roles</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {roles.map((role) => {
                  const isSelected = formData.roleIds.includes(role.id);
                  return (
                    <div
                      key={role.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        const next = isSelected
                          ? formData.roleIds.filter((id: string) => id !== role.id)
                          : [...formData.roleIds, role.id];
                        setFormData({ ...formData, roleIds: next });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault();
                          const next = isSelected
                            ? formData.roleIds.filter((id: string) => id !== role.id)
                            : [...formData.roleIds, role.id];
                          setFormData({ ...formData, roleIds: next });
                        }
                      }}
                      className={cn(
                        "p-3.5 rounded-xl text-left transition-all border-2 flex items-start justify-between gap-3 cursor-pointer select-none group",
                        isSelected 
                          ? "bg-blue-50/70 dark:bg-blue-950/40 border-blue-600 text-blue-950 dark:text-blue-100 shadow-sm" 
                          : "bg-white border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:bg-slate-900 text-slate-700 dark:text-slate-300"
                      )}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold">{role.name}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {role.description || "Standard role access"}
                        </p>
                      </div>
                      <div className={cn(
                        "h-5 w-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 transition-colors border",
                        isSelected ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      )}>
                        {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* modal-footer */}
      <div className="px-6 py-5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#1a1619] flex items-center justify-end gap-3 shrink-0 relative z-[20]">
        <Button 
          variant="outline" 
          onClick={onCancel} 
          className="h-11 px-6 rounded-lg font-bold border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
        >
          Cancel
        </Button>
        <Button 
          onClick={onSave} 
          disabled={submitting}
          className="h-11 px-8 rounded-lg font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/10 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>{mode === 'edit' ? 'Updating...' : 'Creating...'}</span>
            </div>
          ) : (
            mode === 'edit' ? 'Update User' : 'Create User'
          )}
        </Button>
      </div>
    </div>
  );
}
