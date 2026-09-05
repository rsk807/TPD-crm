import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";
import { 
  DollarSign, 
  Users, 
  FileCheck, 
  AlertTriangle, 
  TrendingUp, 
  Clock, 
  ArrowUpRight, 
  ArrowDownRight,
  Package,
  Ticket,
  Plus,
  FilePlus,
  TicketPlus,
  UserPlus,
  Loader2,
  Minus,
  Zap
} from "lucide-react";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area 
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function DashboardPage() {
  const navigate = useNavigate();
  const { canAccess } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const response = await api.get('/dashboard/stats');
        if (response.success) {
          setData(response.data);
        }
      } catch (error) {
        console.error("Dashboard data fetch failed");
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  if (loading) {
     return (
       <div className="flex flex-col items-center justify-center h-full py-20 gap-4">
          <Loader2 className="h-10 w-10 text-blue-600 animate-spin" />
          <p className="text-sm font-bold text-slate-400 uppercase tracking-widest italic leading-none">Synchronizing Data...</p>
       </div>
     )
  }

  const stats = data?.stats || {};
  
  const STAT_CONFIG = [
    { 
      title: "Revenue MTD", 
      value: `$${(stats.revenueMTD || 0).toLocaleString()}`, 
      change: "Global total", 
      trend: "up", 
      icon: DollarSign, 
      color: "text-emerald-600", 
      bg: "bg-emerald-50",
      link: "/reports/sales",
      linkText: "Sales dashboard →",
      required: "invoice.view"
    },
    { 
      title: "Open Invoices", 
      value: stats.openInvoices?.toString() || "0", 
      change: `${stats.overdueInvoices || 0} Overdue`, 
      trend: "down", 
      icon: FileCheck, 
      color: "text-blue-600", 
      bg: "bg-blue-50",
      link: "/sales/invoices",
      linkText: "Finance dashboard →",
      required: "invoice.view"
    },
    { 
      title: "Pipeline Opportunities", 
      value: stats.pipelineLeads?.toString() || "0", 
      change: `${stats.newLeadsToday || 0} New Today`, 
      trend: "up", 
      icon: TrendingUp, 
      color: "text-indigo-600", 
      bg: "bg-indigo-50",
      link: "/sales/leads",
      linkText: "Sales dashboard →",
      required: "lead.view"
    },
    { 
      title: "Pending revenue", 
      value: `$${(stats.pendingRevenue || 0).toLocaleString()}`, 
      change: "Unpaid invoices", 
      trend: "neutral", 
      icon: Clock, 
      color: "text-orange-600", 
      bg: "bg-orange-50",
      link: "/sales/payments",
      linkText: "Finance dashboard →",
      required: "invoice.view"
    },
    { 
      title: "Open Tickets", 
      value: stats.openTickets?.toString() || "0", 
      change: `${stats.overdueTickets || 0} Overdue`, 
      trend: "up", 
      icon: Ticket, 
      color: "text-purple-600", 
      bg: "bg-purple-50",
      link: "/support/tickets",
      linkText: "Ticket dashboard →",
      required: "ticket.view"
    },
    { 
      title: "Low Stock Items", 
      value: stats.lowStockCount?.toString() || "0", 
      change: "Inventory alert", 
      trend: "down", 
      icon: Package, 
      color: "text-red-600", 
      bg: "bg-red-50",
      link: "/inventory/products",
      linkText: "Inventory alerts →",
      required: "stock.view"
    },
    { 
      title: "Expenses MTD", 
      value: `$${(stats.expensesMTD || 0).toLocaleString()}`, 
      change: "Approved expenses", 
      trend: "neutral", 
      icon: DollarSign, 
      color: "text-cyan-600", 
      bg: "bg-cyan-50",
      link: "/finance/expenses",
      linkText: "Finance dashboard →",
      required: "finance.view"
    },
    { 
      title: "AP Outstanding", 
      value: `$${(stats.apOutstanding || 0).toLocaleString()}`, 
      change: "Unpaid bills", 
      trend: "neutral", 
      icon: AlertTriangle, 
      color: "text-amber-600", 
      bg: "bg-amber-50",
      link: "/purchase/orders",
      linkText: "Purchase dashboard →",
      required: "bill.view"
    },
    { 
      title: "Pending Tasks", 
      value: stats.pendingTasks?.toString() || "0", 
      change: `${stats.completedTasks || 0} COMPLETED`, 
      trend: "up", 
      icon: FileCheck, 
      color: "text-emerald-600", 
      bg: "bg-emerald-50",
      link: "/crm/todos",
      linkText: "Tasks dashboard →",
      required: "customer.view"
    },
  ];

  // Workspace is empty when ALL business stats are 0 (only real API fields used)
  const allStatsZero = !data || (
    (stats.pipelineLeads ?? 0) === 0 &&
    (stats.openInvoices ?? 0) === 0 &&
    (stats.pendingTasks ?? 0) === 0 &&
    (stats.openTickets ?? 0) === 0 &&
    (stats.lowStockCount ?? 0) === 0 &&
    (stats.revenueMTD ?? 0) === 0
  );

  const isOnlyDashboard = canAccess("dashboard.view") &&
    !canAccess("lead.view") &&
    !canAccess("invoice.view") &&
    !canAccess("customer.view") &&
    !canAccess("ticket.view") &&
    !canAccess("stock.view") &&
    !canAccess("finance.view") &&
    !canAccess("bill.view");

  const filteredStatConfig = STAT_CONFIG.filter(stat => {
    if (isOnlyDashboard) return true;
    if (stat.required) {
      return canAccess(stat.required);
    }
    return true;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100">Dashboard Overview</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Real-time performance and key metrics across all modules.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {canAccess("lead.create") && (
            <Button 
              onClick={() => navigate('/sales/leads/new')}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-10 px-4 rounded-lg shadow-sm gap-2 transition-all hover:translate-y-[-1px]"
            >
              <UserPlus className="h-4 w-4" />
              <span>New Opportunity</span>
            </Button>
          )}
          {canAccess("invoice.create") && (
            <Button 
              variant="outline" 
              onClick={() => navigate('/sales/invoices/new')}
              className="dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-white/10 font-bold h-10 px-4 rounded-lg gap-2 transition-all hover:translate-y-[-1px]"
            >
              <FilePlus className="h-4 w-4" />
              <span>New Invoice</span>
            </Button>
          )}
          {canAccess("ticket.manage") && (
            <Button 
              variant="outline" 
              onClick={() => navigate('/support/tickets/new')}
              className="dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-white/10 font-bold h-10 px-4 rounded-lg gap-2 transition-all hover:translate-y-[-1px]"
            >
              <TicketPlus className="h-4 w-4" />
              <span>New Ticket</span>
            </Button>
          )}
        </div>
      </div>

      {/* Stats Grid — 4-col on lg+ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filteredStatConfig.map((stat, idx) => (
          <div key={idx} className="stat-card flex flex-col justify-between min-h-[140px] p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-soft transition-all hover:border-slate-300 dark:hover:border-slate-700 group">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">{stat.title}</p>
                <p className="text-2xl font-bold mt-1 text-slate-800 dark:text-slate-100">{stat.value}</p>
                <div className={cn(
                  "flex items-center gap-1 text-[11px] mt-1 font-semibold truncate",
                  stat.trend === "up" ? "text-emerald-600 dark:text-emerald-400" : stat.trend === "down" ? "text-red-500 dark:text-red-400" : "text-slate-400 dark:text-slate-500"
                )}>
                  {stat.trend === "up" ? <ArrowUpRight className="h-3 w-3 shrink-0" /> : stat.trend === "down" ? <ArrowDownRight className="h-3 w-3 shrink-0" /> : <Minus className="h-3 w-3 shrink-0" />}
                  <span>{stat.change}</span>
                </div>
              </div>
              <div className={cn("p-2 rounded-lg shrink-0 ml-3 transition-transform group-hover:scale-110", stat.bg, "dark:bg-slate-800/50")}>
                <stat.icon className={cn("h-5 w-5", stat.color)} />
              </div>
            </div>
            
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center">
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

      {/* Empty Workspace State — shown when no business data exists */}
      {allStatsZero && (
        <div className="rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 flex flex-col sm:flex-row items-center gap-6">
          <div className="h-16 w-16 bg-blue-50 dark:bg-blue-900/20 rounded-2xl flex items-center justify-center shrink-0">
            <Zap className="h-8 w-8 text-blue-500" />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-1">Welcome to TPD_CRM</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Your workspace is ready. Start by creating your first record to see live metrics here.</p>
            <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
              {canAccess("lead.create") && (
                <button onClick={() => navigate('/sales/leads/new')} className="text-xs font-semibold px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                  + New Lead
                </button>
              )}
              {canAccess("customer.create") && (
                <button onClick={() => navigate('/crm/customers')} className="text-xs font-semibold px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                  + New Customer
                </button>
              )}
              {canAccess("invoice.create") && (
                <button onClick={() => navigate('/sales/invoices/new')} className="text-xs font-semibold px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                  + New Invoice
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Chart */}
        <Card className="lg:col-span-2 border border-slate-200 dark:border-slate-800 shadow-soft dark:shadow-2xl bg-white dark:bg-slate-900 p-6 flex flex-col transition-all hover:border-slate-300 dark:hover:border-white/10">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="font-bold text-slate-800 dark:text-slate-100">Revenue Growth</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Performance tracking for the fiscal year</p>
            </div>
            <select className="text-xs border border-slate-200 dark:border-slate-800 rounded p-1.5 bg-slate-50 dark:bg-slate-800/50 dark:text-slate-300 outline-none">
              <option>Last 12 Months</option>
              <option>Last 6 Months</option>
            </select>
          </div>
          <div className="h-[350px] w-full min-w-0">
             <ResponsiveContainer width="100%" height="100%">
               <AreaChart data={data?.revenueChart || []}>
                 <defs>
                   <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                     <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1}/>
                     <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                   </linearGradient>
                 </defs>
                 <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                 <XAxis 
                   dataKey="month" 
                   axisLine={false} 
                   tickLine={false} 
                   tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 500 }}
                   dy={10}
                 />
                 <YAxis 
                   hide
                 />
                 <RechartsTooltip 
                   contentStyle={{ 
                     backgroundColor: '#fff', 
                     borderRadius: '8px', 
                     border: '1px solid #e2e8f0', 
                     boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                     fontSize: '11px',
                     fontWeight: '600'
                   }} 
                 />
                 <Area 
                   type="monotone" 
                   dataKey="revenue" 
                   stroke="#2563eb" 
                   strokeWidth={2}
                   fillOpacity={1} 
                   fill="url(#colorRev)" 
                 />
               </AreaChart>
             </ResponsiveContainer>
          </div>
        </Card>

        {/* Recent Activity — live data only; empty state if none */}
        <Card className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-soft dark:shadow-2xl flex flex-col transition-all hover:border-slate-300 dark:hover:border-slate-700">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/50">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Recent Activity</h2>
          </div>
          <div className="flex-1 p-5 space-y-4 overflow-hidden">
            {(data?.recentActivity && data.recentActivity.length > 0) ? (
              data.recentActivity.slice(0, 5).map((act: any, idx: number) => (
                <div key={act.id ?? idx} className="flex items-start gap-3">
                  <div className={cn("h-2 w-2 rounded-full mt-1.5 shrink-0",
                    act.action?.includes('LOGIN_FAILED') ? 'bg-red-400' :
                    act.action?.includes('LOGIN_SUCCESS') ? 'bg-emerald-500' :
                    act.action?.includes('CREATE') ? 'bg-blue-500' :
                    act.action?.includes('DELETE') ? 'bg-amber-500' : 'bg-slate-300'
                  )} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{act.details || act.action}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {act.user ? `${act.user.firstName} ${act.user.lastName}` : 'System'}
                      {' • '}{new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="enterprise-empty-state py-8">
                <p className="enterprise-empty-state-title text-sm">No activity yet</p>
                <p className="enterprise-empty-state-desc text-xs">Activity will appear here as your team uses TPD_CRM.</p>
              </div>
            )}
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 mt-auto">
            <Button variant="ghost" onClick={() => navigate('/system/settings/audit-log')} className="w-full text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white dark:hover:bg-white/10 h-8 uppercase tracking-widest">
              View Audit Log
            </Button>
          </div>
        </Card>
      </div>

      {/* TPD_CRM Insight Banner */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl p-6 text-white flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 bg-white/20 rounded-full flex items-center justify-center shrink-0">
            <TrendingUp className="h-6 w-6 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-lg leading-tight">TPD_CRM Intelligence</h3>
            <p className="text-sm text-blue-100 opacity-90 leading-snug">
              {allStatsZero
                ? "Your workspace is live. Add customers, leads, and invoices to unlock pipeline analytics."
                : `Pipeline active — ${stats.pipelineLeads ?? 0} open leads · ${stats.pendingTasks ?? 0} pending tasks.`
              }
            </p>
          </div>
        </div>
        <Button onClick={() => navigate('/reports/efficiency')} className="px-6 py-2 bg-white text-blue-600 font-bold hover:bg-blue-50 rounded-lg text-sm shadow-lg shadow-blue-900/20 whitespace-nowrap">
          View Reports
        </Button>
      </div>
    </div>
  );
}
