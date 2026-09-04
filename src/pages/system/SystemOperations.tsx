import React, { useState, useEffect, useCallback } from "react";
import { 
  Activity, 
  Server, 
  Database, 
  ShieldCheck, 
  AlertTriangle, 
  RefreshCw, 
  Trash2, 
  CheckCircle2, 
  Cpu, 
  HardDrive, 
  Lock, 
  Bell, 
  Layers, 
  FileText,
  Clock,
  ArrowRight,
  TrendingUp,
  Zap
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

export default function SystemOperations() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<any>(null);
  const [integrity, setIntegrity] = useState<any>(null);
  const [authHealth, setAuthHealth] = useState<any>(null);
  const [emailHealth, setEmailHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [clearingCache, setClearingCache] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [ovRes, intRes, authRes, emailRes] = await Promise.all([
        api.get("/system/explorer/overview"),
        api.get("/system/explorer/integrity"),
        api.get("/system/auth-health"),
        api.get("/system/email-health")
      ]);
      if (ovRes.success) setOverview(ovRes.data);
      if (intRes.success) setIntegrity(intRes.data);
      if (authRes.success) setAuthHealth(authRes.data);
      if (emailRes.success) setEmailHealth(emailRes.data);
    } catch (err) {
      toast.error("Failed to load operations metrics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleClearCache = async () => {
    try {
      setClearingCache(true);
      const res = await api.post("/system/clear-cache", {});
      if (res.success) {
        toast.success("System cache cleared successfully");
        loadData();
      } else {
        toast.error("Failed to clear cache");
      }
    } catch (e) {
      toast.error("Cache clearance failed");
    } finally {
      setClearingCache(false);
    }
  };

  const counters = overview?.counters || {};
  const checks = integrity?.checks || {};
  const sec = checks.securityMetrics24h || {};

  return (
    <div className="space-y-8 p-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-700 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <Server className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                System Operations Center
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Central command for database health, security metrics, and live maintenance operations
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            onClick={() => navigate("/system/explorer")}
            variant="outline"
            size="sm"
            className="rounded-xl h-9 font-medium"
          >
            <Database className="h-4 w-4 mr-2 text-blue-600" />
            Open Data Explorer
          </Button>

          <Button
            onClick={loadData}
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

      {/* System Status Banner */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4">
        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm bg-gradient-to-br from-emerald-500/10 via-transparent to-transparent">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Database Status</p>
              <div className="flex items-center gap-2 mt-1">
                <div className={cn("h-2.5 w-2.5 rounded-full", overview?.database?.status === 'Connected' ? 'bg-emerald-500 animate-ping' : 'bg-red-500')} />
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{overview?.database?.status ?? 'Checking...'} ({overview?.database?.engine ?? 'PostgreSQL'})</p>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {overview?.serverTime ? `Server time: ${new Date(overview.serverTime).toLocaleTimeString()}` : 'Connecting...'}
              </p>
            </div>
            <div className="p-3 bg-emerald-500/10 text-emerald-600 rounded-2xl">
              <Database className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm bg-gradient-to-br from-blue-500/10 via-transparent to-transparent">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Total Persisted Records</p>
              <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">{counters.totalRecords ?? 0}</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Across {integrity?.databaseInfo?.totalTablesMonitored ?? 0} monitored tables
              </p>
            </div>
            <div className="p-3 bg-blue-500/10 text-blue-600 rounded-2xl">
              <Layers className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm bg-gradient-to-br from-indigo-500/10 via-transparent to-transparent">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Data Integrity</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
                {integrity?.issuesCount === 0 ? "100% Consistent" : `${integrity?.issuesCount} Orphan Issues`}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">0 Foreign key violations</p>
            </div>
            <div className="p-3 bg-indigo-500/10 text-indigo-600 rounded-2xl">
              <ShieldCheck className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm bg-gradient-to-br from-purple-500/10 via-transparent to-transparent">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Audit Events</p>
              <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">{counters.auditLogs ?? 0}</p>
              <p className="text-[11px] text-slate-400 mt-1">Full state-change tracking</p>
            </div>
            <div className="p-3 bg-purple-500/10 text-purple-600 rounded-2xl">
              <Activity className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <CardContent className="p-5">
            <p className="text-xs font-semibold text-slate-500 uppercase">Authentication Health</p>
            <p className="text-lg font-bold mt-1 text-emerald-600">{authHealth?.status === 'healthy' ? 'HEALTHY' : 'CHECKING'}</p>
            <p className="text-[11px] text-slate-400">JWT {authHealth?.jwtLength || 0} chars · token {authHealth?.tokenValidation ? 'valid' : 'unchecked'}</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <CardContent className="p-5">
            <p className="text-xs font-semibold text-slate-500 uppercase">Email Service</p>
            <p className={`text-lg font-bold mt-1 ${emailHealth?.connected ? 'text-emerald-600' : 'text-amber-600'}`}>{emailHealth?.connected ? 'HEALTHY' : 'DEGRADED'}</p>
            <p className="text-[11px] text-slate-400">Provider: Resend · API key: {emailHealth?.apiKeyPresent ? 'present' : 'missing'}</p>
            <p className="text-[11px] text-slate-400">Last sent: {emailHealth?.lastEmailSent || 'never'} · Last failed: {emailHealth?.lastFailedEmail || 'never'}</p>
            <p className="text-[11px] text-slate-400">Today: {emailHealth?.sent || 0} sent / {emailHealth?.failed || 0} failed</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Operations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Operations Actions */}
        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Zap className="h-5 w-5 text-amber-500" />
              Administrative Operations
            </CardTitle>
            <CardDescription className="text-xs">
              System tasks and maintenance triggers
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">Clear Application Cache</p>
                  <p className="text-[11px] text-slate-500">Purges financial and analytics caches</p>
                </div>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={handleClearCache}
                  disabled={clearingCache}
                  className="rounded-xl h-8 text-xs font-semibold"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1 text-rose-500" />
                  {clearingCache ? "Clearing..." : "Clear Cache"}
                </Button>
              </div>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">Audit Trail History</p>
                  <p className="text-[11px] text-slate-500">Review security and compliance logs</p>
                </div>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => navigate("/system/settings/audit-log")}
                  className="rounded-xl h-8 text-xs font-semibold"
                >
                  <FileText className="h-3.5 w-3.5 mr-1 text-blue-500" />
                  View Logs
                </Button>
              </div>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">Database Table Explorer</p>
                  <p className="text-[11px] text-slate-500">Inspect raw records and relationships</p>
                </div>
                <Button 
                  size="sm" 
                  onClick={() => navigate("/system/explorer")}
                  className="rounded-xl h-8 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <ArrowRight className="h-3.5 w-3.5 mr-1" />
                  Explorer
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Security & Access Protection Panel */}
        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Lock className="h-5 w-5 text-rose-500" />
              Security & Access Control (24h)
            </CardTitle>
            <CardDescription className="text-xs">
              Live authorization denials and authentication attempts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
              <div className="flex items-center gap-2.5">
                <div className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-medium">Access Denials (403)</span>
              </div>
              <Badge variant={sec.accessDenials > 0 ? "destructive" : "secondary"}>
                {sec.accessDenials ?? 0}
              </Badge>
            </div>

            <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
              <div className="flex items-center gap-2.5">
                <div className="h-2 w-2 rounded-full bg-blue-500" />
                <span className="text-xs font-medium">Failed Logins (401)</span>
              </div>
              <Badge variant={sec.failedLogins > 0 ? "destructive" : "secondary"}>
                {sec.failedLogins ?? 0}
              </Badge>
            </div>

            <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
              <div className="flex items-center gap-2.5">
                <div className="h-2 w-2 rounded-full bg-purple-500" />
                <span className="text-xs font-medium">Active Notification Queue</span>
              </div>
              <Badge variant="outline">
                {counters.notifications ?? 0}
              </Badge>
            </div>

            <div className="text-[11px] text-slate-400 text-center pt-2">
              RBAC authorization enforcement active across all API endpoints.
            </div>
          </CardContent>
        </Card>

        {/* Database Module Distribution */}
        <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Database className="h-5 w-5 text-teal-600" />
              Module Distribution
            </CardTitle>
            <CardDescription className="text-xs">
              Live persistent record share across business domains
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { label: "Core CRM (Customers, Leads, Contacts)", count: (counters.customers || 0) + (counters.leads || 0) + (counters.contacts || 0), total: Math.max(counters.totalRecords || 1, 1) },
              { label: "Users & Departments", count: (counters.users || 0) + (counters.departments || 0), total: Math.max(counters.totalRecords || 1, 1) },
              { label: "Tasks & Todos", count: counters.todos || 0, total: Math.max(counters.totalRecords || 1, 1) },
              { label: "Sales & Invoicing", count: (counters.invoices || 0) + (counters.orders || 0) + (counters.quotations || 0), total: Math.max(counters.totalRecords || 1, 1) },
              { label: "Inventory & Purchasing", count: (counters.inventory || 0) + (counters.purchaseOrders || 0) + (counters.vendors || 0), total: Math.max(counters.totalRecords || 1, 1) },
            ].map((d, i) => (
              <div key={i} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span className="truncate max-w-[200px]">{d.label}</span>
                  <span className="text-slate-500">{d.count}</span>
                </div>
                <Progress value={Math.min(100, Math.round((d.count / d.total) * 100))} className="h-1.5" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
