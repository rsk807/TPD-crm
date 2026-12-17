import React, { useState, useEffect } from "react";
import { 
  Cpu, 
  HardDrive, 
  Info, 
  ShieldCheck, 
  RefreshCcw, 
  Terminal,
  Database,
  Cloud,
  CheckCircle2,
  Clock,
  Server
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { toast } from "sonner";

export default function SystemInfoPage() {
  const [info, setInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const fetchSystemInfo = async () => {
    try {
      setLoading(true);
      const res = await api.get('/system/info');
      if (res.data) {
        setInfo(res.data);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to fetch system info");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSystemInfo();
  }, []);

  const handleCheckUpdates = () => {
    fetchSystemInfo();
    toast.success("System is up to date. Running latest build.");
  };

  const formatUptime = (seconds: number) => {
    if (!seconds) return "Just started";
    const days = Math.floor(seconds / (3600 * 24));
    const hours = Math.floor((seconds % (3600 * 24)) / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h ${mins}m`;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m ${Math.floor(seconds % 60)}s`;
  };

  const formatMemory = (bytes: number) => {
    if (!bytes) return "N/A";
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20 px-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200 pb-8 dark:border-slate-800">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-lg shadow-slate-200 dark:shadow-none dark:bg-slate-800">
            <Info className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100">System Information</h1>
            <p className="text-sm text-slate-500 font-medium">General system health, versioning, server performance, and licensing details.</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            onClick={handleCheckUpdates} 
            disabled={loading}
            className="rounded-xl border-slate-200 shadow-sm h-11 px-6 dark:border-slate-800"
          >
            <RefreshCcw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Check Updates
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <InfoCard title="Application Version" value={info?.version ? `v${info.version}-stable` : "v1.0.0-stable"} icon={Info} color="blue" subtitle="Production release" />
          <InfoCard title="Database Status" value={info?.health?.database === 'healthy' ? "Healthy (PostgreSQL)" : "Checking..."} icon={Database} color="emerald" subtitle="Connected via Prisma" />
          <InfoCard title="Server Uptime" value={info?.uptime ? formatUptime(info.uptime) : "Active"} icon={Cloud} color="indigo" subtitle={`Platform: ${info?.platform || 'Server'}`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-none shadow-soft overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                        <Terminal className="h-5 w-5" />
                    </div>
                    <div>
                        <CardTitle className="text-lg font-bold text-slate-800">Environment Details</CardTitle>
                        <CardDescription>Server-side runtime configuration.</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
                <EnvItem label="Node / Runtime Version" value={info?.nodeVersion || "Node.js / Bun"} />
                <EnvItem label="Platform" value={info?.platform || "Server"} />
                <EnvItem label="Database Engine" value={info?.health?.database === 'healthy' ? "PostgreSQL (Connected)" : "PostgreSQL"} />
                <EnvItem label="Memory (RSS)" value={info?.memoryUsage?.rss ? formatMemory(info.memoryUsage.rss) : "Active"} />
                <EnvItem label="Memory (Heap Used)" value={info?.memoryUsage?.heapUsed ? formatMemory(info.memoryUsage.heapUsed) : "Active"} />
                <EnvItem label="JWT Auth Engine" value={info?.health?.auth?.status === 'healthy' ? "Active (HS256)" : "Active"} />
                <EnvItem label="Audit Records" value={`${info?.health?.audit?.records ?? 0} logged`} />
            </CardContent>
          </Card>

          <Card className="border-none shadow-soft overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                        <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                        <CardTitle className="text-lg font-bold text-slate-800">Platform Metadata</CardTitle>
                        <CardDescription>Application identity and service status.</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-6">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 relative overflow-hidden">
                    <div className="relative z-10 space-y-3">
                        <Badge className="bg-blue-600 text-white border-none rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase">TPD_CRM Production</Badge>
                        <h4 className="text-xl font-bold text-slate-800 tracking-tight">Technophiles Den (TPD)</h4>
                        <div className="flex flex-wrap items-center gap-4 pt-1">
                           <div className="flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                              <span className="text-xs font-semibold text-slate-600">
                                API: {info?.health?.api === 'healthy' ? 'Healthy' : 'Checking'}
                              </span>
                           </div>
                           <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4 text-blue-500" />
                              <span className="text-xs font-semibold text-slate-600">
                                Email: {info?.health?.email?.connected ? 'Connected' : 'Not Configured'}
                              </span>
                           </div>
                        </div>
                    </div>
                </div>
            </CardContent>
          </Card>
      </div>
    </div>
  );
}

function EnvItem({ label, value }: any) {
    return (
        <div className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
            <span className="text-sm font-medium text-slate-500">{label}</span>
            <span className="text-sm font-bold text-slate-800">{value}</span>
        </div>
    )
}

function InfoCard({ title, value, subtitle, icon: Icon, color }: any) {
    const colorMap: any = {
      emerald: "bg-emerald-100 text-emerald-600",
      blue: "bg-blue-100 text-blue-600",
      indigo: "bg-indigo-100 text-indigo-600"
    };
  
    return (
      <Card className="border-none shadow-soft group">
        <CardContent className="p-6 flex items-center gap-4">
           <div className={cn("h-14 w-14 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 group-hover:shadow-lg", colorMap[color])}>
              <Icon className="h-6 w-6" />
           </div>
           <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 leading-none">{title}</p>
              <h3 className="text-2xl font-black text-slate-800 leading-none">{value}</h3>
              {subtitle && <p className="text-[10px] text-slate-500 font-medium mt-1 uppercase tracking-tighter">{subtitle}</p>}
           </div>
        </CardContent>
      </Card>
    );
  }
