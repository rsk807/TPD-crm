import React, { useState, useEffect, useCallback } from "react";
import { 
  TrendingUp, 
  CheckSquare, 
  Users, 
  Target, 
  Award, 
  RefreshCw, 
  FileText, 
  CheckCircle2, 
  Clock, 
  BarChart2, 
  PieChart as PieChartIcon,
  Percent,
  Layers,
  Building2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function CRMEfficiencyReport() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/reports/efficiency");
      if (res.success) {
        setData(res.data);
      } else {
        toast.error(res.message || "Failed to load efficiency report");
      }
    } catch (e) {
      toast.error("Failed to load efficiency report data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const leadMetrics = data?.leadMetrics || {};
  const taskMetrics = data?.taskMetrics || {};
  const customerMetrics = data?.customerMetrics || {};
  const userProductivity = data?.userProductivity || [];

  const hasAnyData = (leadMetrics.totalLeads > 0) || (taskMetrics.totalTasks > 0) || (customerMetrics.totalCustomers > 0);

  return (
    <div className="space-y-8 p-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-700 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                CRM Efficiency & Productivity Report
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Real-time lead conversion analytics, task completion rates, and team productivity
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button 
            onClick={loadReport} 
            variant="outline" 
            size="sm" 
            className="rounded-xl h-9 font-medium"
            disabled={loading}
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />
            Refresh Report
          </Button>
        </div>
      </div>

      {!hasAnyData && !loading ? (
        <Card className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 p-12">
          <div className="enterprise-empty-state">
            <div className="h-16 w-16 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl flex items-center justify-center mx-auto">
              <BarChart2 className="h-8 w-8 text-emerald-400 dark:text-emerald-500" />
            </div>
            <div>
              <p className="enterprise-empty-state-title">No efficiency data yet</p>
              <p className="enterprise-empty-state-desc">
                Reports will populate automatically as your team creates leads, completes tasks, and manages customers in TPD_CRM.
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <>
          {/* Top KPI Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Lead Conversion Rate</p>
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl"><Percent className="h-4 w-4" /></div>
                </div>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">
                  {leadMetrics.conversionRate || "0.0%"}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {leadMetrics.convertedLeads || 0} won of {leadMetrics.totalLeads || 0} total leads
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Task Completion Rate</p>
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-xl"><CheckSquare className="h-4 w-4" /></div>
                </div>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">
                  {taskMetrics.completionRate || "0.0%"}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {taskMetrics.completedTasks || 0} completed of {taskMetrics.totalTasks || 0} total tasks
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Total Active Customers</p>
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl"><Building2 className="h-4 w-4" /></div>
                </div>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">
                  {customerMetrics.activeCustomers || 0}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {customerMetrics.newCustomersThisMonth || 0} newly acquired this month
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Leads Assigned</p>
                  <div className="p-2 bg-purple-50 text-purple-600 rounded-xl"><Target className="h-4 w-4" /></div>
                </div>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">
                  {leadMetrics.assignedLeads || 0}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Active pipeline ownership rate: {leadMetrics.totalLeads > 0 ? Math.round(((leadMetrics.assignedLeads || 0) / leadMetrics.totalLeads) * 100) : 0}%
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Lead Pipeline Funnel */}
            <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Target className="h-5 w-5 text-purple-600" />
                  Lead Stage Conversion
                </CardTitle>
                <CardDescription className="text-xs">Live stage breakdown of all sales leads</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {(leadMetrics.stages || []).length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No lead stages recorded.</p>
                ) : (
                  leadMetrics.stages.map((s: any, i: number) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>{s.stage}</span>
                        <span>{s.count} leads</span>
                      </div>
                      <Progress 
                        value={leadMetrics.totalLeads > 0 ? (s.count / leadMetrics.totalLeads) * 100 : 0} 
                        className="h-2" 
                      />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Task Execution Breakdown */}
            <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-blue-600" />
                  Task Execution Status
                </CardTitle>
                <CardDescription className="text-xs">Operational task throughput</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-emerald-600 font-semibold">Completed</span>
                    <Badge className="bg-emerald-600">{taskMetrics.completedTasks || 0}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-blue-600 font-semibold">In Progress</span>
                    <Badge className="bg-blue-600">{taskMetrics.inProgressTasks || 0}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-amber-600 font-semibold">Pending</span>
                    <Badge className="bg-amber-600">{taskMetrics.pendingTasks || 0}</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Customer Portfolio */}
            <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-indigo-600" />
                  Customer Lifecycle
                </CardTitle>
                <CardDescription className="text-xs">Active vs dormant account distribution</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600 dark:text-slate-400">Total Accounts</span>
                    <span className="font-bold">{customerMetrics.totalCustomers || 0}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-emerald-600 font-semibold">Active Accounts</span>
                    <span className="font-bold">{customerMetrics.activeCustomers || 0}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Inactive / Dormant</span>
                    <span className="font-bold">{customerMetrics.inactiveCustomers || 0}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-teal-600 font-semibold">Total Linked Contacts</span>
                    <span className="font-bold">{customerMetrics.totalContacts || 0}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* User Productivity Leaderboard */}
          <Card className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Award className="h-5 w-5 text-amber-500" />
                Team Productivity & Portfolio Load
              </CardTitle>
              <CardDescription className="text-xs">
                Real operational allocation across assigned employees and sales reps
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                    <TableRow>
                      <TableHead>Employee / User</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead className="text-center">Customers Assigned</TableHead>
                      <TableHead className="text-center">Leads Managed</TableHead>
                      <TableHead className="text-center">Tasks Assigned</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {userProductivity.map((u: any, idx: number) => (
                      <TableRow key={u.userId || idx} className="hover:bg-slate-50/50 dark:hover:bg-white/5">
                        <TableCell className="font-semibold text-slate-900 dark:text-slate-100">{u.name}</TableCell>
                        <TableCell className="text-xs text-slate-500">{u.email}</TableCell>
                        <TableCell className="text-center font-bold text-indigo-600">{u.customersAssigned}</TableCell>
                        <TableCell className="text-center font-bold text-purple-600">{u.leadsManaged}</TableCell>
                        <TableCell className="text-center font-bold text-blue-600">{u.tasksAssigned}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
