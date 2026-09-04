import React, { useState, useEffect, useCallback } from "react";
import { 
  LayoutDashboard,
  Users, 
  Target, 
  Building2,
  Contact,
  TrendingUp,
  CheckSquare,
  Calendar,
  CreditCard, 
  BarChart2, 
  Package, 
  ShoppingBag, 
  Headphones, 
  Bell,
  Settings,
  Layers,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCcw,
  ShieldAlert,
  Eye,
  EyeOff,
  Lock,
  Unlock
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { toast } from "sonner";

const ICON_MAP: Record<string, any> = {
  dashboard: LayoutDashboard,
  crm: Users,
  sales: Target,
  customers: Building2,
  contacts: Contact,
  leads: TrendingUp,
  tasks: CheckSquare,
  meetings: Calendar,
  finance: CreditCard,
  reports: BarChart2,
  inventory: Package,
  purchase: ShoppingBag,
  support: Headphones,
  notifications: Bell,
  settings: Settings,
};

const COLOR_MAP: Record<string, string> = {
  dashboard: "text-blue-600 bg-blue-50 dark:bg-blue-950/40 dark:text-blue-400",
  crm: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 dark:text-indigo-400",
  sales: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400",
  customers: "text-sky-600 bg-sky-50 dark:bg-sky-950/40 dark:text-sky-400",
  contacts: "text-teal-600 bg-teal-50 dark:bg-teal-950/40 dark:text-teal-400",
  leads: "text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400",
  tasks: "text-orange-600 bg-orange-50 dark:bg-orange-950/40 dark:text-orange-400",
  meetings: "text-purple-600 bg-purple-50 dark:bg-purple-950/40 dark:text-purple-400",
  finance: "text-cyan-600 bg-cyan-50 dark:bg-cyan-950/40 dark:text-cyan-400",
  reports: "text-violet-600 bg-violet-50 dark:bg-violet-950/40 dark:text-violet-400",
  inventory: "text-pink-600 bg-pink-50 dark:bg-pink-950/40 dark:text-pink-400",
  purchase: "text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-400",
  support: "text-red-600 bg-red-50 dark:bg-red-950/40 dark:text-red-400",
  notifications: "text-yellow-600 bg-yellow-50 dark:bg-yellow-950/40 dark:text-yellow-400",
  settings: "text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300",
};

export default function ModuleManagerPage() {
  const [modules, setModules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchModules = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/system/modules');
      if (response.success && Array.isArray(response.data)) {
        setModules(response.data);
      } else {
        setError(response.message || "Failed to retrieve system modules");
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load modules from server");
      toast.error("Failed to load system modules");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchModules();
  }, [fetchModules]);

  const handleToggle = async (code: string, currentStatus: boolean) => {
    try {
      const response = await api.put(`/system/modules/${code}`, { isEnabled: !currentStatus });
      if (response.success) {
        toast.success(`Module ${code.toUpperCase()} ${!currentStatus ? 'enabled' : 'disabled'}`);
        setModules(prev => prev.map(m => (m.code === code || m.id === code) ? { ...m, isEnabled: !currentStatus } : m));
      } else {
        toast.error(response.message || "Failed to toggle module");
      }
    } catch (err: any) {
      toast.error("Failed to toggle module");
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20 px-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200 pb-8 dark:border-slate-800">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-none">
            <Layers className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100">Module Manager</h1>
            <p className="text-sm text-slate-500 font-medium">Enable or disable core system modules dynamically, configure navigation visibility, and manage RBAC boundaries.</p>
          </div>
        </div>
        <Button variant="outline" onClick={fetchModules} className="rounded-xl border-slate-200 h-11 px-6">
           <RefreshCcw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Refresh
        </Button>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
           <Loader2 className="h-10 w-10 text-indigo-600 animate-spin" />
           <p className="text-sm font-bold text-slate-500 uppercase tracking-widest leading-none">Scanning System Modules & Permissions...</p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 bg-rose-50/50 dark:bg-rose-950/20 rounded-2xl border border-rose-200/60 dark:border-rose-900/40 p-8 text-center">
           <ShieldAlert className="h-12 w-12 text-rose-500" />
           <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">Unable to load modules</h3>
           <p className="text-sm text-slate-500 max-w-md">{error}</p>
           <Button onClick={fetchModules} className="bg-indigo-600 text-white rounded-xl mt-2">
             Retry Scan
           </Button>
        </div>
      ) : modules.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center">
           <Layers className="h-12 w-12 text-slate-300" />
           <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300">No modules configured yet.</h3>
           <p className="text-sm text-slate-400 max-w-md">The system has not initialized any application modules. Click below to load default enterprise modules.</p>
           <Button onClick={fetchModules} className="bg-indigo-600 text-white rounded-xl mt-2">
             Initialize Modules
           </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {modules.map((module) => {
            const Icon = ICON_MAP[module.code.toLowerCase()] || Settings;
            const colorClass = COLOR_MAP[module.code.toLowerCase()] || "text-slate-600 bg-slate-50";
            
            return (
              <Card key={module.id} className={cn(
                "border border-slate-200/80 dark:border-slate-800 shadow-sm transition-all duration-300 group overflow-hidden flex flex-col rounded-2xl bg-white dark:bg-slate-900",
                !module.isEnabled && "opacity-75 grayscale-[0.3] bg-slate-50/50 dark:bg-slate-900/40"
              )}>
                <CardContent className="p-6 flex flex-col h-full justify-between space-y-4">
                  <div>
                    {/* Top Row: Icon & Toggle */}
                    <div className="flex items-center justify-between mb-4">
                        <div className={cn("h-12 w-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105 duration-300", colorClass)}>
                          <Icon className="h-6 w-6" />
                        </div>
                        <Switch 
                          checked={module.isEnabled} 
                          onCheckedChange={() => handleToggle(module.code, module.isEnabled)}
                          className="data-[state=checked]:bg-blue-600" 
                        />
                    </div>
                    
                    {/* Title & Description */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">{module.name}</h3>
                          <Badge variant="outline" className={cn(
                            "px-2 py-0.5 text-[10px] font-bold uppercase rounded-md border",
                            module.isEnabled 
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800" 
                              : "bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700"
                          )}>
                            {module.isEnabled ? "Enabled" : "Disabled"}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed line-clamp-2">
                          {module.description || `Enterprise management module for ${module.name}.`}
                        </p>
                    </div>
                  </div>

                  {/* Feature Attributes & Navigation Status */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 font-medium flex items-center gap-1.5">
                        {module.isNavVisible ? <Eye className="h-3.5 w-3.5 text-blue-500" /> : <EyeOff className="h-3.5 w-3.5 text-slate-400" />}
                        Navigation
                      </span>
                      <span className={cn("font-semibold", module.isNavVisible ? "text-blue-600 dark:text-blue-400" : "text-slate-400")}>
                        {module.isNavVisible ? "Visible" : "Hidden"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 font-medium flex items-center gap-1.5">
                        {module.roleRestricted ? <Lock className="h-3.5 w-3.5 text-amber-500" /> : <Unlock className="h-3.5 w-3.5 text-slate-400" />}
                        Access Guard
                      </span>
                      <span className={cn("font-semibold", module.roleRestricted ? "text-amber-600 dark:text-amber-400" : "text-slate-500")}>
                        {module.roleRestricted ? "Role Restricted" : "Open to All"}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Info Card */}
      <Card className="bg-slate-900 border-none shadow-xl shadow-slate-900/20 overflow-hidden relative rounded-2xl">
         <div className="absolute top-0 right-0 p-8 opacity-10 rotate-12">
            <Settings className="h-32 w-32 text-white" />
         </div>
         <CardContent className="p-8 relative z-10">
            <h3 className="text-lg font-bold text-white mb-1.5">Enterprise Module Governance</h3>
            <p className="text-slate-400 text-xs max-w-2xl leading-relaxed">
              Disabling a module will hide related navigation items, routes, and API endpoints for all non-admin users. System administrators retain diagnostic access while module states persist directly to PostgreSQL.
            </p>
            <div className="mt-4 flex gap-4">
               <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                  <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest">PostgreSQL Persistence Active</span>
               </div>
            </div>
         </CardContent>
      </Card>
    </div>
  );
}
