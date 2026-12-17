import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  UserPlus,
  UserMinus,
  TrendingUp,
  Calendar,
  CalendarClock,
  Clock,
  AlertCircle,
  Contact as ContactIcon,
  Loader2,
  RefreshCcw,
} from "lucide-react";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";

const SOURCE_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#6366f1", "#8b5cf6", "#ec4899", "#94a3b8"];

type Dashboard = {
  stats: {
    totalCustomers: number;
    newThisMonth: number;
    activeCustomers: number;
    inactiveCustomers: number;
    totalContacts: number;
    noActivityCount: number;
    todayFollowUps?: number;
    overdueFollowUps?: number;
  };
  customerGrowth: { month: string; count: number }[];
  sources: { name: string; value: number }[];
  recentCustomers: any[];
  staleCustomers: any[];
  upcomingFollowUps: any[];
  upcomingLeadFollowUps?: any[];
};

export default function CRMDashboard() {
  const navigate = useNavigate();
  const [data, setData] = React.useState<Dashboard | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [months, setMonths] = React.useState(12);

  const fetchData = React.useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const res = await api.get("/crm/dashboard-stats");
      if (res.success) setData(res.data);
      else if (!isSilent) toast.error(res.message || "Failed to load CRM dashboard");
    } catch {
      if (!isSilent) toast.error("Failed to load CRM dashboard");
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData();
    const interval = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        fetchData(true);
      }
    }, 6000);

    const handleSync = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        fetchData(true);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchData(true);
      }
    };

    window.addEventListener("crm-stats-changed", handleSync);
    window.addEventListener("todos-changed", handleSync);
    window.addEventListener("leads-changed", handleSync);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener("crm-stats-changed", handleSync);
      window.removeEventListener("todos-changed", handleSync);
      window.removeEventListener("leads-changed", handleSync);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchData]);

  const growth = React.useMemo(
    () => (data?.customerGrowth ?? []).slice(-months),
    [data, months]
  );

  const sources = React.useMemo(
    () => (data?.sources ?? []).map((s, i) => ({ ...s, color: SOURCE_COLORS[i % SOURCE_COLORS.length] })),
    [data]
  );

  const s = data?.stats;
  const STAT_CONFIG = [
    { label: "Total Customers", value: s?.totalCustomers, icon: Users, color: "text-blue-600", bg: "bg-blue-50", link: "/crm/customers", linkText: "View customers →" },
    { label: "New This Month", value: s?.newThisMonth, icon: UserPlus, color: "text-emerald-600", bg: "bg-emerald-50", link: "/crm/customers", linkText: "View customers →" },
    { label: "Today's Follow-Ups", value: s?.todayFollowUps ?? 0, icon: CalendarClock, color: "text-emerald-600", bg: "bg-emerald-50", link: "/crm/todos", linkText: "View today's tasks →" },
    { label: "Overdue Follow-Ups", value: s?.overdueFollowUps ?? 0, icon: AlertCircle, color: "text-red-600", bg: "bg-red-50", link: "/crm/todos", linkText: "Resolve overdue →" },
    { label: "Active", value: s?.activeCustomers, icon: TrendingUp, color: "text-indigo-600", bg: "bg-indigo-50", link: "/crm/customers?status=Active", linkText: "Active customer list →" },
    { label: "Contacts", value: s?.totalContacts, icon: ContactIcon, color: "text-slate-600", bg: "bg-slate-50", link: "/crm/contacts", linkText: "View contacts →" },
  ];

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Loading CRM overview…</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100">CRM Dashboard</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Overview of your customer relationships</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => { void fetchData(); }}
            className="dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200 font-bold h-10 px-4 rounded-lg shadow-sm transition-all hover:translate-y-[-1px]"
          >
            <RefreshCcw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Refresh
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate('/crm/customers')}
            className="dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200 font-bold h-10 px-4 rounded-lg shadow-sm transition-all hover:translate-y-[-1px]"
          >
            Customers
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate('/crm/contacts')}
            className="dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200 font-bold h-10 px-4 rounded-lg shadow-sm transition-all hover:translate-y-[-1px]"
          >
            Contacts
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {STAT_CONFIG.map((stat, idx) => (
          <div key={idx} className="stat-card flex flex-col justify-between min-h-[140px] p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-soft transition-all hover:border-slate-300 dark:hover:border-white/10 group">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">{stat.label}</p>
                <p className="text-2xl font-bold mt-1 text-slate-800 dark:text-slate-100">{(stat.value ?? 0).toLocaleString()}</p>
              </div>
              <div className={cn("p-2 rounded-lg shrink-0 ml-3 transition-transform group-hover:scale-110", stat.bg, "dark:bg-slate-800/50")}>
                <stat.icon className={cn("h-5 w-5", stat.color)} />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-50 dark:border-slate-800 flex items-center">
              <button
                onClick={() => navigate(stat.link)}
                className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors uppercase tracking-tight"
              >
                {stat.linkText}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border border-slate-200 dark:border-slate-800 shadow-soft dark:shadow-2xl bg-white dark:bg-slate-900 p-6 flex flex-col transition-all hover:border-slate-300 dark:hover:border-white/10">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="font-bold text-slate-800 dark:text-slate-100">Customer Growth</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">New customers added per month</p>
            </div>
            <select
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              className="text-xs border border-slate-200 dark:border-slate-800 rounded p-1.5 bg-slate-50 dark:bg-slate-800/50 dark:text-slate-300 outline-none"
            >
              <option value={12}>Last 12 Months</option>
              <option value={6}>Last 6 Months</option>
              <option value={3}>Last 3 Months</option>
            </select>
          </div>
          <div className="h-[300px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growth}>
                <defs>
                  <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-white/5" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 500 }} dy={10} />
                <YAxis allowDecimals={false} hide />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                    fontSize: '11px',
                    fontWeight: '600',
                  }}
                />
                <Area type="monotone" dataKey="count" name="New customers" stroke="#2563eb" strokeWidth={2} fillOpacity={1} fill="url(#colorCount)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="border border-slate-200 dark:border-slate-800 shadow-soft dark:shadow-2xl bg-white dark:bg-slate-900 p-6 flex flex-col transition-all hover:border-slate-300 dark:hover:border-white/10">
          <h2 className="font-bold text-slate-800 dark:text-slate-100 mb-1">Customers by Source</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">Discovery channels for your customers</p>
          <div className="flex-1 min-h-[250px] relative">
            {sources.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center text-xs font-medium text-slate-400">
                No source data recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={sources} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {sources.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                  <Legend
                    layout="vertical"
                    align="right"
                    verticalAlign="middle"
                    iconType="circle"
                    formatter={(value) => <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-tight">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Main Content Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Added Customers */}
        <Card className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-soft dark:shadow-2xl flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/50">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Recent Added Customers</h2>
          </div>
          <div className="p-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] uppercase tracking-widest text-slate-400 border-b border-slate-50 dark:border-slate-800">
                    <th className="px-4 py-3 font-bold">Customer</th>
                    <th className="px-4 py-3 font-bold">Assigned</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold text-right">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                  {(data?.recentCustomers ?? []).length === 0 ? (
                    <tr><td colSpan={4} className="px-4 py-10 text-center text-xs font-medium text-slate-400">No customers yet.</td></tr>
                  ) : data!.recentCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      onClick={() => navigate(`/crm/customers?id=${customer.id}`)}
                      className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors group cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8 rounded-lg border border-white dark:border-slate-700 shadow-sm">
                            <AvatarFallback className="bg-blue-600 text-white font-bold text-[10px]">
                              {(customer.name || '?').charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{customer.name}</p>
                            <p className="text-[10px] text-slate-500 truncate">{customer.email || '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          {customer.assignedUser ? `${customer.assignedUser.firstName ?? ''} ${customer.assignedUser.lastName ?? ''}`.trim() : 'Unassigned'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={cn(
                          "text-[9px] font-bold uppercase tracking-tighter h-5",
                          customer.status === "Active"
                            ? "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-600/10 dark:text-emerald-400 dark:border-emerald-600/20"
                            : "bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-600/10 dark:text-blue-400 dark:border-blue-600/20"
                        )}>
                          {customer.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant="secondary" className="text-[9px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800/50 dark:text-slate-400">
                          {customer.source || 'Unknown'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 mt-auto">
            <Button
              onClick={() => navigate('/crm/customers')}
              variant="ghost"
              className="w-full text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white dark:hover:bg-white/10 h-8 uppercase tracking-widest"
            >
              View All Customers
            </Button>
          </div>
        </Card>

        {/* No Activity (30+ Days) */}
        <Card className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-soft dark:shadow-2xl flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/50 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">No Activity (30+ Days)</h2>
            <Badge variant="secondary" className="text-[10px] font-bold bg-rose-50 text-rose-600 dark:bg-rose-600/10 dark:text-rose-400">
              {s?.noActivityCount ?? 0}
            </Badge>
          </div>
          <div className="p-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] uppercase tracking-widest text-slate-400 border-b border-slate-50 dark:border-slate-800">
                    <th className="px-4 py-3 font-bold">Company</th>
                    <th className="px-4 py-3 font-bold">Contact</th>
                    <th className="px-4 py-3 font-bold text-right">Inactivity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                  {(data?.staleCustomers ?? []).length === 0 ? (
                    <tr><td colSpan={3} className="px-4 py-10 text-center text-xs font-medium text-slate-400">Every customer has been touched in the last 30 days.</td></tr>
                  ) : data!.staleCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      onClick={() => navigate(`/crm/customers?id=${customer.id}`)}
                      className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors group cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{customer.name}</p>
                          <p className="text-[10px] text-slate-500 truncate">{customer.email || '—'}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{customer.phone || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center gap-2 justify-end">
                          <div className="h-1.5 w-1.5 rounded-full bg-red-500" />
                          <p className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
                            {formatDistanceToNow(new Date(customer.updatedAt), { addSuffix: true })}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 mt-auto">
            <Button
              onClick={() => navigate('/crm/customers')}
              variant="ghost"
              className="w-full text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white dark:hover:bg-white/10 h-8 uppercase tracking-widest"
            >
              Review Dormant Customers
            </Button>
          </div>
        </Card>
      </div>

      {/* Upcoming Lead Follow-ups */}
      {(data?.upcomingLeadFollowUps ?? []).length > 0 && (
        <Card className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-soft p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Upcoming Lead Follow-Ups</h2>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/sales/marketing-leads')}
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
            >
              View All Leads →
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data!.upcomingLeadFollowUps.map((fu: any) => (
              <div
                key={fu.id}
                onClick={() => navigate('/sales/marketing-leads')}
                className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-800/40 bg-slate-50/40 dark:bg-white/[0.01] hover:bg-emerald-50/20 dark:hover:bg-emerald-950/10 cursor-pointer transition-all space-y-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{fu.title}</p>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 shrink-0">
                    {fu.priority || "Medium"}
                  </span>
                </div>
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate">
                  {fu.lead?.contactPerson || fu.lead?.companyName || fu.lead?.title || "Lead"}
                </p>
                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/50">
                  <span>{format(new Date(fu.scheduledAt), 'MMM dd, h:mm a')}</span>
                  <span>{fu.assignee ? `${fu.assignee.firstName || ''} ${fu.assignee.lastName || ''}`.trim() : 'Unassigned'}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Upcoming Customer follow-ups */}
      {(data?.upcomingFollowUps ?? []).length > 0 && (
        <Card className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-soft p-6">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-4">Upcoming Customer Follow-ups</h2>
          <div className="flex flex-wrap gap-2">
            {data!.upcomingFollowUps.map((c) => (
              <button
                key={c.id}
                onClick={() => navigate(`/crm/customers?id=${c.id}`)}
                className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-600/10 dark:hover:bg-amber-600/20 text-left transition-colors"
              >
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{c.name}</p>
                <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                  {format(new Date(c.nextFollowUp), 'MMM dd, yyyy')}
                </p>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
