import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Bell, KeyRound, Check, X, CheckCheck, Eye, EyeOff, Volume2, VolumeX, Clock, AlertTriangle, CalendarClock, PhoneCall, Sparkles, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { playNotificationChime, isNotificationSoundEnabled, setNotificationSoundEnabled } from "@/lib/sound";
import { formatSafeText, formatSafeDate } from "@/lib/formatters";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function NotificationDropdown() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [resetRequests, setResetRequests] = useState<any[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<any | null>(null);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [tempPassword, setTempPassword] = useState("");
  const [showTempPassword, setShowTempPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isNotificationSoundEnabled());

  const seenIdsRef = useRef<Set<string>>(new Set());
  const isInitialMountRef = useRef<boolean>(true);

  const isAdmin = user?.roles?.some((r: string) => 
    ['super admin', 'admin'].includes(r.toLowerCase())
  );

  const toggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !soundEnabled;
    setSoundEnabled(next);
    setNotificationSoundEnabled(next);
    toast.success(next ? "Notification sound enabled" : "Notification sound muted");
  };

  const fetchData = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const notifResp = await fetch("/api/auth/notifications?unreadOnly=true", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!notifResp.ok) return;
      const notifRes = await notifResp.json();

      if (notifRes.data || Array.isArray(notifRes)) {
        const raw = notifRes.data || notifRes;
        const active = Array.isArray(raw) ? raw.filter((n: any) => !n.isRead && !n.deletedAt) : [];
        
        // Detect brand new notifications arriving after initial mount
        if (!isInitialMountRef.current) {
          const hasNewNotification = active.some((n: any) => !seenIdsRef.current.has(n.id));
          if (hasNewNotification) {
            playNotificationChime();
          }
        }
        isInitialMountRef.current = false;
        
        const nextIds = new Set<string>();
        active.forEach((n: any) => nextIds.add(n.id));
        seenIdsRef.current = nextIds;

        setNotifications(active);
      }

      if (isAdmin) {
        const reqResp = await fetch("/api/auth/password-reset-requests", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (reqResp.ok) {
          const reqRes = await reqResp.json();
          if (reqRes.data || Array.isArray(reqRes)) {
            const rawReqs = reqRes.data || reqRes;
            const pending = Array.isArray(rawReqs) ? rawReqs.filter((r: any) => r.status === "Pending") : [];
            setResetRequests(pending);
          }
        }
      }
    } catch (err) {
      console.error("Failed to load notifications:", err);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        fetchData();
      }
    }, 60000);

    const handleSync = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        fetchData();
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchData();
      }
    };

    window.addEventListener("notifications-changed", handleSync);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener("notifications-changed", handleSync);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchData]);

  const generateTempPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*";
    let pass = "";
    for (let i = 0; i < 12; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setTempPassword(pass);
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    if (!tempPassword || tempPassword.length < 8) {
      toast.error("Password must be at least 8 characters long");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/auth/password-reset-requests/${selectedRequest.id}/approve`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify({ newPassword: tempPassword })
      }).then(r => r.json());

      if (res.success) {
        toast.success(`Password reset approved for ${selectedRequest.userEmail}`);
        setResetRequests(prev => prev.filter(r => r.id !== selectedRequest.id));
        setNotifications(prev => prev.filter(n => n.requestId !== selectedRequest.id && !n.message?.includes(selectedRequest.userEmail)));
        setApproveModalOpen(false);
        setTempPassword("");
        setSelectedRequest(null);
        window.dispatchEvent(new CustomEvent("notifications-changed"));
        fetchData();
      } else {
        toast.error(res.message || res.error || "Failed to approve password reset");
      }
    } catch (err) {
      toast.error("Error approving password reset request");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRejectSubmit = async (request: any) => {
    try {
      const res = await fetch(`/api/auth/password-reset-requests/${request.id}/reject`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`
        }
      }).then(r => r.json());

      if (res.success) {
        toast.success(`Password reset rejected for ${request.userEmail}`);
        setResetRequests(prev => prev.filter(r => r.id !== request.id));
        setNotifications(prev => prev.filter(n => n.requestId !== request.id && !n.message?.includes(request.userEmail)));
        window.dispatchEvent(new CustomEvent("notifications-changed"));
        fetchData();
      } else {
        toast.error(res.message || "Failed to reject request");
      }
    } catch (err) {
      toast.error("Error rejecting password reset request");
    }
  };

  const handleNotificationClick = async (n: any) => {
    await handleDismissNotification(n.id);

    let target = n.targetRoute;
    if (!target) {
      if (n.type?.startsWith("lead_") || n.type?.startsWith("followup_")) {
        target = "/leads";
      } else if (n.type?.startsWith("task_")) {
        target = "/tasks";
      } else if (n.type?.startsWith("meeting_")) {
        target = "/calendar";
      } else if (n.type?.startsWith("password_reset")) {
        target = "/settings/users";
      } else if (n.type?.startsWith("ticket_")) {
        target = "/support/tickets";
      }
    }

    if (target) {
      navigate(target);
    }
  };

  const handleDismissNotification = async (notifId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await fetch(`/api/auth/notifications/${notifId}`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}` 
        },
        body: JSON.stringify({ action: "read" })
      });
      setNotifications(prev => prev.filter(n => n.id !== notifId));
      window.dispatchEvent(new CustomEvent("notifications-changed"));
      fetchData();
    } catch (e) {
      console.error("Error dismissing notification:", e);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await fetch("/api/auth/notifications/mark-all-read", {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      setNotifications([]);
      toast.success("Notifications marked as read");
      window.dispatchEvent(new CustomEvent("notifications-changed"));
      fetchData();
    } catch (e) {
      toast.error("Failed to mark notifications as read");
    }
  };

  const totalCount = notifications.length + resetRequests.length;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="ghost" 
            size="icon" 
            className="relative cursor-pointer hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 rounded-full h-10 w-10 transition-colors"
          >
            <Bell className="h-5 w-5" />
            {totalCount > 0 && (
              <Badge className="absolute top-1 right-1 h-4 w-4 p-0 flex items-center justify-center bg-blue-600 border-2 border-white dark:border-slate-800 text-[10px] shadow-sm animate-pulse rounded-full pointer-events-none text-white">
                {totalCount}
              </Badge>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-96 p-1 rounded-2xl shadow-2xl border-slate-100 dark:border-slate-800 dark:bg-slate-900 z-50">
          <DropdownMenuGroup className="max-h-[380px] overflow-y-auto">
            <DropdownMenuLabel className="px-4 py-3 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800 dark:text-slate-100">{t("notifications")}</span>
                {totalCount > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-50 dark:bg-blue-600/20 text-blue-600 dark:text-blue-400 rounded-full">
                    {totalCount} NEW
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={toggleSound}
                  title={soundEnabled ? "Notification sound: ON (Click to mute)" : "Notification sound: MUTED (Click to enable)"}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> : <VolumeX className="h-3.5 w-3.5 text-slate-400" />}
                </button>
                {notifications.length > 0 && (
                  <button 
                    onClick={handleMarkAllRead} 
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="mx-1 bg-slate-100 dark:bg-slate-800/50" />

            {/* Password Reset Requests Section for Admins */}
            {isAdmin && resetRequests.length > 0 && (
              <div className="p-2 space-y-2 bg-amber-50/60 dark:bg-amber-950/20 rounded-xl m-1 border border-amber-200/60 dark:border-amber-900/30">
                <div className="flex items-center gap-2 px-2 text-xs font-bold text-amber-700 dark:text-amber-400">
                  <KeyRound className="h-4 w-4 text-amber-600" />
                  <span>Password Reset Requests ({resetRequests.length})</span>
                </div>
                {resetRequests.map((req) => (
                  <div key={req.id} className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-amber-100 dark:border-amber-900/40 shadow-sm space-y-2">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{formatSafeText(req.userName)} ({formatSafeText(req.userEmail)})</p>
                      <p className="text-[10px] text-slate-400">Requested: {formatSafeDate(req.createdAt, { includeTime: true })}</p>
                    </div>
                    <div className="flex gap-2 justify-end pt-1">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => handleRejectSubmit(req)}
                        className="h-7 px-2.5 text-xs text-rose-600 hover:text-rose-700 border-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      >
                        <X className="h-3.5 w-3.5 mr-1" /> Reject
                      </Button>
                      <Button 
                        size="sm" 
                        onClick={() => {
                          setSelectedRequest(req);
                          generateTempPassword();
                          setApproveModalOpen(true);
                        }}
                        className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <Check className="h-3.5 w-3.5 mr-1" /> Approve
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Standard Notifications */}
            {notifications.length > 0 ? (
              notifications.map((n) => {
                const isReminder = n.type?.startsWith("followup_reminder");
                const isOverdue = n.type === "followup_overdue";
                const isAssigned = n.type === "followup_assigned" || n.type === "lead_assigned" || n.type === "task_assigned";
                const title = formatSafeText(n.title, "Notification");
                const message = formatSafeText(n.message, "");
                const timeStr = formatSafeDate(n.createdAt, { includeTime: true });

                return (
                  <DropdownMenuItem 
                    key={n.id} 
                    onClick={() => handleNotificationClick(n)}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-colors m-1 flex justify-between items-start group border border-transparent hover:border-slate-200/60 dark:hover:border-slate-800"
                  >
                    <div className="flex items-start gap-2.5 max-w-[280px]">
                      <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                        isOverdue ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400" :
                        isReminder ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400" :
                        isAssigned ? "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400" :
                        "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}>
                        {isOverdue ? <AlertTriangle className="h-3.5 w-3.5" /> :
                         isReminder ? <Clock className="h-3.5 w-3.5" /> :
                         isAssigned ? <PhoneCall className="h-3.5 w-3.5" /> :
                         <Bell className="h-3.5 w-3.5" />}
                      </div>

                      <div className="flex flex-col gap-1 pr-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{title}</p>
                          {n.type === "followup_reminder_1h" && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 rounded">1H</span>
                          )}
                          {n.type === "followup_reminder_30m" && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 rounded">30M</span>
                          )}
                          {n.type === "followup_reminder_10m" && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 rounded">10M</span>
                          )}
                          {isOverdue && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 bg-rose-500 text-white rounded">OVERDUE</span>
                          )}
                          {n.isValidEntity === false && (
                            <span className="text-[9px] font-semibold px-1 py-0.2 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded">Archived</span>
                          )}
                        </div>
                        {message && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">{message}</p>
                        )}
                        <div className="flex items-center gap-2 pt-0.5">
                          <p className="text-[9.5px] text-slate-400 font-medium uppercase tracking-wider">{timeStr}</p>
                          {(n.targetRoute || n.requestId) && (
                            <span className="text-[9.5px] text-blue-500 font-semibold flex items-center gap-0.5 group-hover:underline">
                              Open <ExternalLink className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button 
                      onClick={(e) => handleDismissNotification(n.id, e)}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded transition-opacity"
                      title="Mark as read"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </DropdownMenuItem>
                );
              })
            ) : (
              (!isAdmin || resetRequests.length === 0) && (
                <div className="px-4 py-8 text-center text-slate-400">
                  <p className="text-xs">{t("no_notifications")}</p>
                </div>
              )
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Admin Reset Password Modal */}
      <Dialog open={approveModalOpen} onOpenChange={setApproveModalOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 dark:text-slate-100">Approve Password Reset</DialogTitle>
            <DialogDescription className="text-sm text-slate-500 dark:text-slate-400">
              Set a temporary password for <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedRequest?.userName}</span> ({selectedRequest?.userEmail}).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleApproveSubmit} className="space-y-4 py-2">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label htmlFor="temp-password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Temporary Password</Label>
                <Button 
                  type="button" 
                  variant="link" 
                  onClick={generateTempPassword}
                  className="p-0 h-auto text-xs text-blue-600 dark:text-blue-400 font-semibold"
                >
                  Generate Strong
                </Button>
              </div>
              <div className="relative flex items-center">
                <Input
                  id="temp-password"
                  type={showTempPassword ? "text" : "password"}
                  placeholder="Enter password (min 8 characters)"
                  value={tempPassword}
                  onChange={(e) => setTempPassword(e.target.value)}
                  required
                  className="h-11 rounded-xl font-mono bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowTempPassword(!showTempPassword)}
                  className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none transition-colors"
                  aria-label={showTempPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showTempPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setApproveModalOpen(false)}
                className="rounded-xl border-slate-200 dark:border-slate-700"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-md shadow-emerald-600/20"
              >
                {isSubmitting ? "Approving..." : "Approve & Update Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
