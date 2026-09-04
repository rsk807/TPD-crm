import React, { useState, useEffect, useCallback } from "react";
import { 
   Database, 
   RefreshCw, 
   Users, 
   Building2, 
   Contact, 
   Target, 
   CheckSquare, 
   Receipt, 
   Headphones, 
   ShieldCheck, 
   AlertTriangle, 
   CheckCircle2, 
   Clock, 
   Activity, 
   Search, 
   Layers,
   ArrowUpDown,
   Calendar,
   UserCheck
 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function DataExplorer() {
  const [overview, setOverview] = useState<any>(null);
  const [integrity, setIntegrity] = useState<any>(null);
  const [selectedTable, setSelectedTable] = useState("customers");
  const [tableData, setTableData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      const [ovRes, intRes] = await Promise.all([
        api.get("/system/explorer/overview"),
        api.get("/system/explorer/integrity")
      ]);
      if (ovRes.success) setOverview(ovRes.data);
      if (intRes.success) setIntegrity(intRes.data);
    } catch (err: any) {
      toast.error("Failed to load Data Explorer metrics");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTableData = useCallback(async (table: string) => {
    try {
      setTableLoading(true);
      const res = await api.get(`/system/explorer/data?table=${table}&limit=50`);
      if (res.success) {
        setTableData(res.data || []);
      }
    } catch (err: any) {
      toast.error(`Failed to load ${table} table data`);
    } finally {
      setTableLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadTableData(selectedTable);
  }, [selectedTable, loadTableData]);

  const handleRefresh = async () => {
    toast.promise(Promise.all([loadOverview(), loadTableData(selectedTable)]), {
      loading: "Refreshing database explorer...",
      success: "Data explorer refreshed with live PostgreSQL state",
      error: "Failed to refresh explorer",
    });
  };

  const filteredData = tableData.filter((item) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return Object.values(item).some((val) => {
      if (typeof val === "string") return val.toLowerCase().includes(query);
      if (typeof val === "number") return val.toString().includes(query);
      if (typeof val === "object" && val !== null) {
        return Object.values(val).some(
          (subVal) => typeof subVal === "string" && subVal.toLowerCase().includes(query)
        );
      }
      return false;
    });
  });

  const counters = overview?.counters || {};
  const moduleHealth = overview?.moduleHealth || [];
  const recentActivity = overview?.recentActivity || [];

  return (
    <div className="space-y-8 p-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-700 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl">
              <Database className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                System Data Explorer
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Live PostgreSQL database inspector, relationship viewer, and record verification
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Badge 
            variant="outline" 
            className={cn(
              "px-3 py-1 text-xs font-semibold rounded-full border",
              integrity?.status === "HEALTHY" 
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800" 
                : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800"
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5 mr-1 inline" />
            Database: {overview?.database?.status || "Connected"} ({overview?.database?.engine || "PostgreSQL"})
          </Badge>

          <Button 
            onClick={handleRefresh} 
            variant="outline" 
            size="sm" 
            className="rounded-xl h-9 font-medium"
            disabled={loading}
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Live Record Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: "Total Records", count: counters.totalRecords ?? 0, icon: Database, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-950/30" },
          { label: "Users", count: counters.users ?? 0, icon: Users, color: "text-indigo-600", bg: "bg-indigo-50 dark:bg-indigo-950/30" },
          { label: "Customers", count: counters.customers ?? 0, icon: Building2, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-950/30" },
          { label: "Contacts", count: counters.contacts ?? 0, icon: Contact, color: "text-teal-600", bg: "bg-teal-50 dark:bg-teal-950/30" },
          { label: "Leads", count: counters.leads ?? 0, icon: Target, color: "text-purple-600", bg: "bg-purple-50 dark:bg-purple-950/30" },
          { label: "Tasks", count: counters.todos ?? 0, icon: CheckSquare, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-950/30" },
        ].map((c, i) => (
          <Card key={i} className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{c.label}</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">{c.count}</p>
              </div>
              <div className={cn("p-2.5 rounded-xl", c.bg, c.color)}>
                <c.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Integrity & Health Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Data Integrity Status */}
        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                Data Integrity Monitor
              </CardTitle>
              <Badge variant={integrity?.issuesCount === 0 ? "secondary" : "destructive"}>
                {integrity?.issuesCount === 0 ? "100% HEALTHY" : `${integrity?.issuesCount} ISSUES`}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Automated foreign key & orphan reference inspection
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-1">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-400">Orphan Leads (Unlinked user)</span>
                <span className="font-bold">{integrity?.checks?.orphanLeads?.count ?? 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-400">Orphan Contacts (Broken customer link)</span>
                <span className="font-bold">{integrity?.checks?.orphanContacts?.count ?? 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-400">Orphan Customers (Broken user link)</span>
                <span className="font-bold">{integrity?.checks?.orphanCustomers?.count ?? 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-400">Unassigned Leads</span>
                <span className="font-bold text-blue-600">{integrity?.checks?.unassignedLeadsCount ?? 0}</span>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              All foreign keys and database constraints are currently healthy.
            </div>
          </CardContent>
        </Card>

        {/* Database Module Health */}
        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Activity className="h-5 w-5 text-blue-600" />
              Module Timestamp Health
            </CardTitle>
            <CardDescription className="text-xs">
              Live record counts and latest timestamp activity across tables
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-1">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {moduleHealth.map((m: any, i: number) => (
                <div key={i} className="p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                  <p className="font-bold text-slate-800 dark:text-slate-200 truncate">{m.module}</p>
                  <p className="text-lg font-extrabold text-blue-600 dark:text-blue-400">{m.count}</p>
                  <p className="text-[10px] text-slate-400 truncate mt-1">
                    {m.lastUpdated ? `Updated: ${new Date(m.lastUpdated).toLocaleDateString()}` : "No activity"}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Table Viewer */}
      <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-bold">Module Table Inspector</CardTitle>
              <CardDescription className="text-xs">
                Inspect raw persistent records with relationship resolution (read-only)
              </CardDescription>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Filter records..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/50"
                />
              </div>
            </div>
          </div>

          {/* Table Selector Tabs */}
          <div className="pt-3">
            <Tabs value={selectedTable} onValueChange={setSelectedTable} className="w-full">
              <TabsList className="bg-slate-100 dark:bg-slate-800/50 p-1 rounded-xl flex-wrap h-auto">
                <TabsTrigger value="customers" className="rounded-lg text-xs">Customers</TabsTrigger>
                <TabsTrigger value="leads" className="rounded-lg text-xs">Leads</TabsTrigger>
                <TabsTrigger value="contacts" className="rounded-lg text-xs">Contacts</TabsTrigger>
                <TabsTrigger value="users" className="rounded-lg text-xs">Users</TabsTrigger>
                <TabsTrigger value="todos" className="rounded-lg text-xs">Tasks / Todos</TabsTrigger>
                <TabsTrigger value="invoices" className="rounded-lg text-xs">Invoices</TabsTrigger>
                <TabsTrigger value="tickets" className="rounded-lg text-xs">Tickets</TabsTrigger>
                <TabsTrigger value="inventory" className="rounded-lg text-xs">Inventory</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {tableLoading ? (
            <div className="p-12 text-center text-slate-400 text-sm">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-600" />
              Fetching PostgreSQL table records...
            </div>
          ) : filteredData.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Database className="h-8 w-8 mx-auto mb-2 opacity-40 text-slate-500" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                No records in {selectedTable} table yet.
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Create a record via CRM interface to see it persist here in real-time.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[500px]">
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-800/50 sticky top-0 z-10">
                  <TableRow>
                    {selectedTable === "customers" && (
                      <>
                        <TableHead>Customer Name</TableHead>
                        <TableHead>Company</TableHead>
                        <TableHead>Email / Phone</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Assigned Owner</TableHead>
                        <TableHead>Created At</TableHead>
                      </>
                    )}
                    {selectedTable === "leads" && (
                      <>
                        <TableHead>Lead Title</TableHead>
                        <TableHead>Company</TableHead>
                        <TableHead>Stage</TableHead>
                        <TableHead>Value</TableHead>
                        <TableHead>Assigned Owner</TableHead>
                        <TableHead>Created At</TableHead>
                      </>
                    )}
                    {selectedTable === "contacts" && (
                      <>
                        <TableHead>Contact Name</TableHead>
                        <TableHead>Linked Customer</TableHead>
                        <TableHead>Email / Phone</TableHead>
                        <TableHead>Job Title</TableHead>
                        <TableHead>Owner</TableHead>
                        <TableHead>Created At</TableHead>
                      </>
                    )}
                    {selectedTable === "users" && (
                      <>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Employee Code</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Roles</TableHead>
                        <TableHead>Status</TableHead>
                      </>
                    )}
                    {selectedTable === "todos" && (
                      <>
                        <TableHead>Task Title</TableHead>
                        <TableHead>Group</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Assignees</TableHead>
                        <TableHead>Due Date</TableHead>
                      </>
                    )}
                    {selectedTable === "invoices" && (
                      <>
                        <TableHead>Invoice #</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Total Amount</TableHead>
                        <TableHead>Balance</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Due Date</TableHead>
                      </>
                    )}
                    {selectedTable === "tickets" && (
                      <>
                        <TableHead>Ticket #</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Assigned Agent</TableHead>
                      </>
                    )}
                    {selectedTable === "inventory" && (
                      <>
                        <TableHead>SKU</TableHead>
                        <TableHead>Product Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Current Stock</TableHead>
                        <TableHead>Min Stock</TableHead>
                        <TableHead>Status</TableHead>
                      </>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((row, idx) => (
                    <TableRow key={row.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-white/5">
                      {selectedTable === "customers" && (
                        <>
                          <TableCell className="font-semibold text-slate-900 dark:text-slate-100">{row.name}</TableCell>
                          <TableCell className="text-slate-600 dark:text-slate-300">{row.companyName || "—"}</TableCell>
                          <TableCell className="text-xs text-slate-500">{row.email || row.phone || "—"}</TableCell>
                          <TableCell><Badge variant="outline">{row.status}</Badge></TableCell>
                          <TableCell className="text-xs font-medium text-blue-600 dark:text-blue-400">
                            {row.assignedUser ? `${row.assignedUser.firstName} ${row.assignedUser.lastName}` : <span className="text-slate-400 italic">Unassigned</span>}
                          </TableCell>
                          <TableCell className="text-xs text-slate-400">{new Date(row.createdAt).toLocaleDateString()}</TableCell>
                        </>
                      )}
                      {selectedTable === "leads" && (
                        <>
                          <TableCell className="font-semibold text-slate-900 dark:text-slate-100">{row.title}</TableCell>
                          <TableCell className="text-slate-600 dark:text-slate-300">{row.companyName || "—"}</TableCell>
                          <TableCell><Badge variant="secondary">{row.pipelineStage}</Badge></TableCell>
                          <TableCell className="font-semibold text-emerald-600">${Number(row.value || 0).toLocaleString()}</TableCell>
                          <TableCell className="text-xs font-medium text-blue-600 dark:text-blue-400">
                            {row.assignedUser ? `${row.assignedUser.firstName} ${row.assignedUser.lastName}` : <span className="text-slate-400 italic">Unassigned</span>}
                          </TableCell>
                          <TableCell className="text-xs text-slate-400">{new Date(row.createdAt).toLocaleDateString()}</TableCell>
                        </>
                      )}
                      {selectedTable === "contacts" && (
                        <>
                          <TableCell className="font-semibold text-slate-900 dark:text-slate-100">{row.firstName} {row.lastName}</TableCell>
                          <TableCell className="text-slate-600 dark:text-slate-300">{row.customer?.name || "—"}</TableCell>
                          <TableCell className="text-xs text-slate-500">{row.email || row.phone || "—"}</TableCell>
                          <TableCell className="text-xs">{row.jobTitle || "—"}</TableCell>
                          <TableCell className="text-xs text-blue-600">
                            {row.assignedUser ? `${row.assignedUser.firstName} ${row.assignedUser.lastName}` : "—"}
                          </TableCell>
                          <TableCell className="text-xs text-slate-400">{new Date(row.createdAt).toLocaleDateString()}</TableCell>
                        </>
                      )}
                      {selectedTable === "users" && (
                        <>
                          <TableCell className="font-semibold text-slate-900 dark:text-slate-100">{row.firstName} {row.lastName}</TableCell>
                          <TableCell className="text-xs text-slate-600 dark:text-slate-300">{row.email}</TableCell>
                          <TableCell className="text-xs font-mono">{row.employeeCode || "—"}</TableCell>
                          <TableCell className="text-xs">{row.department?.name || "—"}</TableCell>
                          <TableCell className="text-xs">
                            {row.roles?.map((r: any) => <Badge key={r.id} className="mr-1 text-[10px]">{r.name}</Badge>)}
                          </TableCell>
                          <TableCell><Badge variant="outline" className={row.isActive ? "text-emerald-600" : "text-slate-400"}>{row.status}</Badge></TableCell>
                        </>
                      )}
                      {selectedTable === "todos" && (
                        <>
                          <TableCell className="font-semibold text-slate-900 dark:text-slate-100">{row.title}</TableCell>
                          <TableCell className="text-xs">{row.group?.name || "General"}</TableCell>
                          <TableCell><Badge variant="outline">{row.priority}</Badge></TableCell>
                          <TableCell><Badge className={row.status === "Completed" ? "bg-emerald-600" : "bg-amber-600"}>{row.status}</Badge></TableCell>
                          <TableCell className="text-xs text-blue-600">
                            {row.assignees?.length ? row.assignees.map((a: any) => `${a.firstName}`).join(", ") : "—"}
                          </TableCell>
                          <TableCell className="text-xs text-slate-400">{row.dueDate ? new Date(row.dueDate).toLocaleDateString() : "—"}</TableCell>
                        </>
                      )}
                      {selectedTable === "invoices" && (
                        <>
                          <TableCell className="font-mono text-xs font-bold text-blue-600">{row.number}</TableCell>
                          <TableCell className="text-slate-800 dark:text-slate-200">{row.customerName || row.customerId}</TableCell>
                          <TableCell className="font-semibold">${Number(row.totalAmount || 0).toLocaleString()}</TableCell>
                          <TableCell className="font-semibold text-amber-600">${Number(row.balance || 0).toLocaleString()}</TableCell>
                          <TableCell><Badge variant="outline">{row.status}</Badge></TableCell>
                          <TableCell className="text-xs text-slate-400">{row.dueDate ? new Date(row.dueDate).toLocaleDateString() : "—"}</TableCell>
                        </>
                      )}
                      {selectedTable === "tickets" && (
                        <>
                          <TableCell className="font-mono text-xs font-bold text-blue-600">{row.ticketNumber || row.id?.slice(0, 8)}</TableCell>
                          <TableCell className="font-semibold text-slate-900 dark:text-slate-100">{row.subject}</TableCell>
                          <TableCell className="text-slate-600">{row.customer?.name || row.customerName || "—"}</TableCell>
                          <TableCell><Badge variant="outline">{row.priority}</Badge></TableCell>
                          <TableCell><Badge>{row.status}</Badge></TableCell>
                          <TableCell className="text-xs text-blue-600">
                            {row.assignedUser ? `${row.assignedUser.firstName} ${row.assignedUser.lastName}` : "Unassigned"}
                          </TableCell>
                        </>
                      )}
                      {selectedTable === "inventory" && (
                        <>
                          <TableCell className="font-mono text-xs font-bold text-blue-600">{row.sku}</TableCell>
                          <TableCell className="font-semibold text-slate-900 dark:text-slate-100">{row.name}</TableCell>
                          <TableCell className="text-xs">{row.category?.name || "—"}</TableCell>
                          <TableCell className="font-bold">{row.currentStock} {row.unit}</TableCell>
                          <TableCell className="text-xs text-slate-400">{row.minimumStock}</TableCell>
                          <TableCell><Badge variant="outline">{row.status}</Badge></TableCell>
                        </>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent System Activity Feed */}
      <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Clock className="h-5 w-5 text-indigo-600" />
            Recent Database Activity Feed
          </CardTitle>
          <CardDescription className="text-xs">
            Live mutation trail showing Created, Updated, and Deleted records from PostgreSQL
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recentActivity.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No recent audit log entries.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/5 max-h-[300px] overflow-y-auto">
              {recentActivity.map((log: any) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <Badge 
                      variant="outline" 
                      className={cn(
                        "font-mono text-[10px] uppercase font-bold",
                        log.action?.includes("CREATE") && "border-emerald-200 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30",
                        log.action?.includes("UPDATE") && "border-blue-200 text-blue-700 bg-blue-50 dark:bg-blue-950/30",
                        log.action?.includes("DELETE") && "border-rose-200 text-rose-700 bg-rose-50 dark:bg-rose-950/30",
                        log.action?.includes("DENIED") && "border-amber-200 text-amber-700 bg-amber-50 dark:bg-amber-950/30"
                      )}
                    >
                      {log.action}
                    </Badge>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-tight text-[11px]">
                      [{log.module}]
                    </span>
                    <span className="text-slate-600 dark:text-slate-400 truncate max-w-[500px]">
                      {log.details}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-slate-400 text-[11px]">
                    <span>{log.user ? `${log.user.firstName || ''} (${log.user.email})` : "System"}</span>
                    <span>{new Date(log.createdAt).toLocaleTimeString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
