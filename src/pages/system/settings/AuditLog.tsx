import React, { useState, useEffect, useCallback } from "react";
import { 
  Activity, 
  Search, 
  Filter, 
  Download, 
  User as UserIcon, 
  Clock, 
  ShieldCheck, 
  AlertTriangle,
  FileText,
  Monitor,
  Loader2,
  RefreshCcw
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { format } from "date-fns";
import { 
  resolveUserDisplay, 
  resolveUserAvatar, 
  resolveUserInitials, 
  registerGlobalEntities, 
  getActiveUsers 
} from "@/lib/resolvers";

export default function AuditLogPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const [logsRes, summaryRes, usersRes] = await Promise.all([
        api.get('/system/audit-logs'),
        api.get('/system/activity-summary'),
        api.get('/users?activeOnly=true'),
      ]);
      if (logsRes.success) setLogs(logsRes.data);
      if (summaryRes.success) setSummary(summaryRes.data);
      if (usersRes.success && Array.isArray(usersRes.data)) {
        setUsers(usersRes.data);
        registerGlobalEntities(usersRes.data, 'user');
      }
      if (!logsRes.success) toast.error(logsRes.message || "Failed to load audit logs");
    } catch (error) {
      toast.error("Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();

    const handleUpdate = () => {
      fetchLogs();
    };

    window.addEventListener("profile-updated", handleUpdate);
    return () => {
      window.removeEventListener("profile-updated", handleUpdate);
    };
  }, [fetchLogs]);

  const filteredLogs = logs.filter(log => {
    const q = search.toLowerCase();
    const resolvedName = resolveUserDisplay(log.userId, users, log.user?.email || 'System').toLowerCase();
    return (
      log.action.toLowerCase().includes(q) ||
      log.module.toLowerCase().includes(q) ||
      (log.details || "").toLowerCase().includes(q) ||
      (log.user?.email || "").toLowerCase().includes(q) ||
      resolvedName.includes(q)
    );
  });

  const getSeverity = (action: string) => {
    if (action.includes('DELETE') || action === 'ACCESS_DENIED' || action === 'LOGIN_FAILED') return 'Critical';
    if (action.includes('UPDATE')) return 'Warning';
    if (action.includes('CREATE') || action === 'LOGIN_SUCCESS') return 'Success';
    return 'Info';
  };

  const exportCsv = () => {
    if (!filteredLogs.length) {
      toast.error("Nothing to export");
      return;
    }
    const escape = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Date/Time', 'User', 'Action', 'Module', 'Details', 'IP Address'],
      ...filteredLogs.map(log => [
        format(new Date(log.createdAt), 'yyyy-MM-dd HH:mm:ss'),
        resolveUserDisplay(log.userId, users, log.user?.email || 'System'),
        log.action,
        log.module,
        log.details || '',
        log.ipAddress || '',
      ]),
    ];
    const blob = new Blob([rows.map(r => r.map(escape).join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-log-${format(new Date(), 'yyyy-MM-dd-HHmm')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredLogs.length} entries`);
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20 px-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200 pb-8 dark:border-slate-800">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-lg shadow-slate-200 dark:shadow-none dark:bg-slate-800">
            <Activity className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100">Audit Log</h1>
            <p className="text-sm text-slate-500 font-medium">Track all critical actions and system events for security auditing and compliance.</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={fetchLogs} className="rounded-xl border-slate-200 shadow-sm h-11 px-6 dark:border-slate-800">
            <RefreshCcw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Refresh
          </Button>
          <Button variant="outline" onClick={exportCsv} className="rounded-xl border-slate-200 shadow-sm h-11 px-6 dark:border-slate-800">
            <Download className="h-4 w-4 mr-2" /> Export Log
          </Button>
        </div>
      </div>

      {/* Last 24h monitoring strip */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Users active (24h)", value: summary.activeUsers?.length ?? 0, tone: "text-slate-800" },
            { label: "Actions recorded", value: summary.topUsers?.reduce((n: number, u: any) => n + u.actions, 0) ?? 0, tone: "text-slate-800" },
            { label: "Blocked attempts", value: summary.deniedCount ?? 0, tone: (summary.deniedCount ?? 0) > 0 ? "text-rose-600" : "text-slate-800" },
            { label: "Failed logins", value: summary.failedLogins ?? 0, tone: (summary.failedLogins ?? 0) > 0 ? "text-amber-600" : "text-slate-800" },
          ].map(stat => (
            <div key={stat.label} className="bg-white p-5 rounded-2xl shadow-soft border border-slate-100 dark:bg-slate-800/50 dark:border-slate-700">
              <p className="text-[10px] uppercase font-bold tracking-widest text-slate-400">{stat.label}</p>
              <p className={cn("text-3xl font-bold tracking-tight mt-1 dark:text-slate-100", stat.tone)}>{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {summary?.topUsers?.length > 0 && (
        <div className="bg-white p-5 rounded-2xl shadow-soft border border-slate-100 dark:bg-slate-800/50 dark:border-slate-700">
          <p className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-3">Most active users (last 24h)</p>
          <div className="flex flex-wrap gap-2">
            {summary.topUsers.map((entry: any, i: number) => (
              <button
                key={entry.user?.id ?? i}
                onClick={() => setSearch(entry.user?.email ?? "")}
                className="px-3 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 transition-colors dark:bg-slate-800/50 dark:text-slate-300"
              >
                {resolveUserDisplay(entry.user?.id, users, entry.user?.email ?? 'System')} <span className="text-slate-400">· {entry.actions}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-soft border border-slate-100 flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
          <Input 
            placeholder="Search by user, action, module or details..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-10 h-10 border-none bg-slate-50 rounded-xl" 
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl shadow-soft border border-slate-100 overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50/50">
            <TableRow className="hover:bg-transparent border-slate-100">
              <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400">Date/Time</TableHead>
              <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400">User</TableHead>
              <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400">Action</TableHead>
              <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400">Module</TableHead>
              <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400">Details</TableHead>
              <TableHead className="py-4 px-6 text-[10px] uppercase font-bold tracking-widest text-slate-400">IP Address</TableHead>
              <TableHead className="py-4 px-6 text-right text-[10px] uppercase font-bold tracking-widest text-slate-400">Type</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && logs.length === 0 ? (
               <TableRow>
                 <TableCell colSpan={7} className="py-20 text-center">
                   <Loader2 className="h-8 w-8 text-blue-600 animate-spin mx-auto mb-4" />
                   <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Compiling Audit Trail...</p>
                 </TableCell>
               </TableRow>
            ) : filteredLogs.length === 0 ? (
               <TableRow>
                 <TableCell colSpan={7} className="py-20 text-center text-sm font-medium text-slate-400">
                   No activity recorded yet.
                 </TableCell>
               </TableRow>
            ) : filteredLogs.map((log) => {
              const actorName = resolveUserDisplay(log.userId, users, log.user?.email || 'System');
              const actorAvatar = resolveUserAvatar(log.userId, users);
              const actorInitials = resolveUserInitials(log.userId, users, 'S');

              return (
                <TableRow key={log.id} className="group hover:bg-slate-50/50 transition-colors border-slate-100">
                  <TableCell className="py-4 px-6 text-xs text-slate-500 font-medium whitespace-nowrap">
                    {format(new Date(log.createdAt), 'MMM dd, yyyy HH:mm')}
                  </TableCell>
                  <TableCell className="py-4 px-6">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="h-7 w-7 border border-slate-200 dark:border-slate-700 shadow-xs shrink-0">
                        <AvatarImage src={actorAvatar} alt={actorName} />
                        <AvatarFallback className="bg-blue-600 text-white text-[10px] font-bold uppercase">
                          {actorInitials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate">
                          {actorName}
                        </span>
                        {log.user?.email && actorName !== log.user.email && (
                          <span className="text-[10px] text-slate-400 font-mono block truncate">
                            {log.user.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-4 px-6 font-bold text-slate-800 text-sm">
                    {log.action}
                  </TableCell>
                  <TableCell className="py-4 px-6">
                    <Badge variant="outline" className="bg-slate-50 text-slate-400 border-none text-[10px] uppercase font-bold tracking-tight">{log.module}</Badge>
                  </TableCell>
                  <TableCell className="py-4 px-6 max-w-[320px]">
                    <span className="block truncate text-xs text-slate-500 font-mono" title={log.details || ''}>{log.details || '—'}</span>
                  </TableCell>
                  <TableCell className="py-4 px-6 text-xs font-mono text-slate-400 italic">
                    {log.ipAddress || 'Internal'}
                  </TableCell>
                  <TableCell className="py-4 px-6 text-right">
                    <Badge className={cn(
                      "rounded-full px-2 py-0 text-[10px] font-bold uppercase border-none",
                      getSeverity(log.action) === 'Success' ? "bg-emerald-50 text-emerald-600" :
                      getSeverity(log.action) === 'Warning' ? "bg-amber-50 text-amber-600" :
                      getSeverity(log.action) === 'Critical' ? "bg-rose-50 text-rose-600" :
                      "bg-blue-50 text-blue-600"
                    )}>
                      {getSeverity(log.action)}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
