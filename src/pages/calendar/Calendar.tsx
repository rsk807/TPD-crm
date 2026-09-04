import React, { useState, useEffect, useCallback, useMemo } from "react";
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  Users, 
  Phone, 
  CheckSquare, 
  Bell, 
  Filter, 
  Search, 
  Loader2, 
  X, 
  MapPin, 
  Video, 
  Building2, 
  User, 
  AlertCircle,
  CalendarDays,
  ListFilter,
  CheckCircle2
} from "lucide-react";
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  isToday, 
  addDays, 
  subDays,
  addWeeks,
  subWeeks,
  parseISO
} from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { toast } from "sonner";

type ViewMode = "month" | "week" | "day" | "agenda";

interface CalendarEvent {
  id: string;
  originalId: string;
  type: "FOLLOW_UP" | "MEETING" | "REMINDER" | "TASK";
  title: string;
  startTime: string;
  endTime: string;
  status: string;
  priority?: string;
  description?: string;
  location?: string;
  meetingLink?: string;
  relatedEntity?: {
    type: string;
    id?: string;
    name: string;
  };
  assigneeName?: string;
  isOwner?: boolean;
}

const TYPE_CONFIG: Record<string, { label: string; icon: any; color: string; bg: string; border: string }> = {
  FOLLOW_UP: {
    label: "Follow-Up",
    icon: Phone,
    color: "text-emerald-700 dark:text-emerald-300",
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    border: "border-emerald-200 dark:border-emerald-800"
  },
  MEETING: {
    label: "Meeting",
    icon: Users,
    color: "text-indigo-700 dark:text-indigo-300",
    bg: "bg-indigo-50 dark:bg-indigo-950/40",
    border: "border-indigo-200 dark:border-indigo-800"
  },
  REMINDER: {
    label: "Reminder",
    icon: Bell,
    color: "text-amber-700 dark:text-amber-300",
    bg: "bg-amber-50 dark:bg-amber-950/40",
    border: "border-amber-200 dark:border-amber-800"
  },
  TASK: {
    label: "Task",
    icon: CheckSquare,
    color: "text-sky-700 dark:text-sky-300",
    bg: "bg-sky-50 dark:bg-sky-950/40",
    border: "border-sky-200 dark:border-sky-800"
  }
};

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const fetchEvents = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      let start: Date;
      let end: Date;

      if (viewMode === "month") {
        start = startOfWeek(startOfMonth(currentDate));
        end = endOfWeek(endOfMonth(currentDate));
      } else if (viewMode === "week") {
        start = startOfWeek(currentDate);
        end = endOfWeek(currentDate);
      } else {
        start = subDays(currentDate, 7);
        end = addDays(currentDate, 30);
      }

      const res = await api.get(`/calendar/events?start=${start.toISOString()}&end=${end.toISOString()}${typeFilter !== "ALL" ? `&type=${typeFilter}` : ""}`);
      if (res.success && Array.isArray(res.data)) {
        setEvents(res.data);
      }
    } catch (err) {
      if (!isSilent) toast.error("Failed to load organization calendar");
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [currentDate, viewMode, typeFilter]);

  useEffect(() => {
    fetchEvents();
    const interval = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        fetchEvents(true);
      }
    }, 5000);

    const handleSync = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        fetchEvents(true);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchEvents(true);
      }
    };

    window.addEventListener("leads-changed", handleSync);
    window.addEventListener("todos-changed", handleSync);
    window.addEventListener("calendar-changed", handleSync);
    window.addEventListener("notifications-changed", handleSync);
    window.addEventListener("meetings-changed", handleSync);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener("leads-changed", handleSync);
      window.removeEventListener("todos-changed", handleSync);
      window.removeEventListener("calendar-changed", handleSync);
      window.removeEventListener("notifications-changed", handleSync);
      window.removeEventListener("meetings-changed", handleSync);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchEvents]);

  // Navigation handlers
  const handlePrev = () => {
    if (viewMode === "month") setCurrentDate(prev => subMonths(prev, 1));
    else if (viewMode === "week") setCurrentDate(prev => subWeeks(prev, 1));
    else setCurrentDate(prev => subDays(prev, 1));
  };

  const handleNext = () => {
    if (viewMode === "month") setCurrentDate(prev => addMonths(prev, 1));
    else if (viewMode === "week") setCurrentDate(prev => addWeeks(prev, 1));
    else setCurrentDate(prev => addDays(prev, 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      const matchesType = typeFilter === "ALL" || e.type === typeFilter;
      const matchesSearch = !searchQuery.trim() || 
        e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (e.description && e.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (e.relatedEntity?.name && e.relatedEntity.name.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesType && matchesSearch;
    });
  }, [events, typeFilter, searchQuery]);

  // Month View Days Generation
  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentDate));
    const end = endOfWeek(endOfMonth(currentDate));
    return eachDayOfInterval({ start, end });
  }, [currentDate]);

  // Week View Days Generation
  const weekDays = useMemo(() => {
    const start = startOfWeek(currentDate);
    const end = endOfWeek(currentDate);
    return eachDayOfInterval({ start, end });
  }, [currentDate]);

  const getEventsForDay = (day: Date) => {
    return filteredEvents.filter(e => isSameDay(parseISO(e.startTime), day));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <CalendarIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Organization Calendar</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Unified activity schedule for follow-ups, meetings, reminders, and team operations
              </p>
            </div>
          </div>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800/60 p-1 rounded-2xl border border-slate-200/60 dark:border-slate-800">
          {(["month", "week", "day", "agenda"] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all",
                viewMode === mode
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              )}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Toolbar: Navigation + Search + Type Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-soft">
        {/* Navigation */}
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={handleToday} className="rounded-xl font-bold text-xs h-9">
            Today
          </Button>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={handlePrev} className="h-9 w-9 rounded-xl">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleNext} className="h-9 w-9 rounded-xl">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <h2 className="text-base font-black text-slate-800 dark:text-slate-100 min-w-[180px]">
            {viewMode === "month" && format(currentDate, "MMMM yyyy")}
            {viewMode === "week" && `Week of ${format(startOfWeek(currentDate), "MMM d, yyyy")}`}
            {viewMode === "day" && format(currentDate, "EEEE, MMMM d, yyyy")}
            {viewMode === "agenda" && format(currentDate, "MMMM yyyy")}
          </h2>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative w-full sm:w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              placeholder="Search schedule..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-9 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800"
            />
          </div>

          {/* Type Filter Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
            {[
              { id: "ALL", label: "All" },
              { id: "FOLLOW_UP", label: "Follow-Ups" },
              { id: "MEETING", label: "Meetings" },
              { id: "REMINDER", label: "Reminders" },
              { id: "TASK", label: "Tasks" }
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setTypeFilter(f.id)}
                className={cn(
                  "px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all whitespace-nowrap",
                  typeFilter === f.id
                    ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
                    : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Calendar View Container */}
      {loading && events.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[400px] gap-3 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8">
          <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading calendar schedule...</p>
        </div>
      ) : (
        <>
          {/* MONTH VIEW */}
          {viewMode === "month" && (
            <Card className="rounded-3xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-soft bg-white dark:bg-slate-900 p-0">
              {/* Day Headers */}
              <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-center py-3">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <span key={day} className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {day}
                  </span>
                ))}
              </div>

              {/* Grid Cells */}
              <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100 dark:divide-slate-800 min-h-[600px]">
                {monthDays.map((day) => {
                  const dayEvents = getEventsForDay(day);
                  const isCurrentMonth = isSameMonth(day, currentDate);
                  const isDayToday = isToday(day);

                  return (
                    <div
                      key={day.toISOString()}
                      className={cn(
                        "p-2 min-h-[110px] flex flex-col transition-colors",
                        !isCurrentMonth && "bg-slate-50/30 dark:bg-slate-900/40 opacity-40",
                        isDayToday && "bg-indigo-50/20 dark:bg-indigo-950/10"
                      )}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={cn(
                            "text-xs font-bold h-6 w-6 rounded-full flex items-center justify-center",
                            isDayToday
                              ? "bg-indigo-600 text-white shadow-sm"
                              : "text-slate-700 dark:text-slate-300"
                          )}
                        >
                          {format(day, "d")}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="text-[9px] font-black text-slate-400">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      {/* Day Events Stack */}
                      <div className="space-y-1 overflow-y-auto max-h-[90px] pr-0.5">
                        {dayEvents.slice(0, 3).map((event) => {
                          const conf = TYPE_CONFIG[event.type] || TYPE_CONFIG.TASK;
                          const Icon = conf.icon;

                          return (
                            <button
                              key={event.id}
                              onClick={() => setSelectedEvent(event)}
                              className={cn(
                                "w-full text-left p-1 rounded-lg border text-[10px] font-semibold truncate flex items-center gap-1 transition-all hover:scale-[1.02]",
                                conf.bg,
                                conf.border,
                                conf.color
                              )}
                            >
                              <Icon className="h-2.5 w-2.5 shrink-0" />
                              <span className="truncate">{event.title}</span>
                            </button>
                          );
                        })}

                        {dayEvents.length > 3 && (
                          <button
                            onClick={() => {
                              setCurrentDate(day);
                              setViewMode("day");
                            }}
                            className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 hover:underline pl-1"
                          >
                            +{dayEvents.length - 3} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* WEEK VIEW */}
          {viewMode === "week" && (
            <Card className="rounded-3xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-soft bg-white dark:bg-slate-900 p-0">
              <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-center py-3">
                {weekDays.map((day) => (
                  <div key={day.toISOString()} className="flex flex-col items-center">
                    <span className="text-[10px] font-black uppercase text-slate-400">
                      {format(day, "EEE")}
                    </span>
                    <span
                      className={cn(
                        "text-xs font-black h-6 w-6 rounded-full flex items-center justify-center mt-1",
                        isToday(day) ? "bg-indigo-600 text-white" : "text-slate-700 dark:text-slate-300"
                      )}
                    >
                      {format(day, "d")}
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 divide-x divide-slate-100 dark:divide-slate-800 min-h-[500px]">
                {weekDays.map((day) => {
                  const dayEvents = getEventsForDay(day);

                  return (
                    <div key={day.toISOString()} className="p-2 space-y-2">
                      {dayEvents.map((event) => {
                        const conf = TYPE_CONFIG[event.type] || TYPE_CONFIG.TASK;
                        const Icon = conf.icon;

                        return (
                          <div
                            key={event.id}
                            onClick={() => setSelectedEvent(event)}
                            className={cn(
                              "p-2.5 rounded-xl border text-xs cursor-pointer space-y-1.5 transition-all hover:shadow-md",
                              conf.bg,
                              conf.border
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <span className={cn("text-[9px] font-black uppercase tracking-wider flex items-center gap-1", conf.color)}>
                                <Icon className="h-3 w-3" />
                                {conf.label}
                              </span>
                              <span className="text-[9px] font-bold text-slate-400">
                                {format(parseISO(event.startTime), "p")}
                              </span>
                            </div>
                            <p className="font-bold text-slate-800 dark:text-slate-200 line-clamp-2">
                              {event.title}
                            </p>
                          </div>
                        );
                      })}

                      {dayEvents.length === 0 && (
                        <div className="h-full flex items-center justify-center text-center p-4">
                          <span className="text-[10px] font-bold text-slate-300 dark:text-slate-700 uppercase tracking-widest">
                            No events
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* DAY VIEW */}
          {viewMode === "day" && (
            <Card className="rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-soft bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">
                    {format(currentDate, "EEEE, MMMM d, yyyy")}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {getEventsForDay(currentDate).length} scheduled events for this day
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {getEventsForDay(currentDate).map((event) => {
                  const conf = TYPE_CONFIG[event.type] || TYPE_CONFIG.TASK;
                  const Icon = conf.icon;

                  return (
                    <div
                      key={event.id}
                      onClick={() => setSelectedEvent(event)}
                      className={cn(
                        "p-4 rounded-2xl border cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:scale-[1.005] hover:shadow-md",
                        conf.bg,
                        conf.border
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div className={cn("p-2.5 rounded-xl border bg-white dark:bg-slate-900", conf.border, conf.color)}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="outline" className="text-[9px] font-black uppercase">
                              {conf.label}
                            </Badge>
                            <Badge className="bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[9px] font-bold">
                              {event.status}
                            </Badge>
                          </div>
                          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                            {event.title}
                          </h4>
                          {event.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                              {event.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs font-bold text-slate-500 shrink-0">
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          <span>{format(parseISO(event.startTime), "p")}</span>
                        </div>
                        {event.assigneeName && (
                          <div className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-slate-400" />
                            <span>{event.assigneeName}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {getEventsForDay(currentDate).length === 0 && (
                  <div className="py-16 text-center space-y-2">
                    <CheckCircle2 className="h-8 w-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-500">No scheduled activities for this day</p>
                    <p className="text-xs text-slate-400">Enjoy your clear schedule or create new tasks</p>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* AGENDA VIEW */}
          {viewMode === "agenda" && (
            <Card className="rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-soft bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <h3 className="text-base font-black text-slate-800 dark:text-slate-100">
                  Agenda Overview ({filteredEvents.length} Items)
                </h3>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 space-y-2">
                {filteredEvents.map((event) => {
                  const conf = TYPE_CONFIG[event.type] || TYPE_CONFIG.TASK;
                  const Icon = conf.icon;

                  return (
                    <div
                      key={event.id}
                      onClick={() => setSelectedEvent(event)}
                      className="py-3 px-2 rounded-xl flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className={cn("p-2 rounded-lg", conf.bg, conf.color)}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              {event.title}
                            </span>
                            <Badge variant="outline" className="text-[9px] font-bold">
                              {event.status}
                            </Badge>
                          </div>
                          <p className="text-[10px] text-slate-400">
                            {format(parseISO(event.startTime), "EEEE, MMM d, yyyy • p")}
                          </p>
                        </div>
                      </div>

                      <div className="text-right text-xs font-bold text-slate-500">
                        <span>{event.assigneeName || "Team"}</span>
                      </div>
                    </div>
                  );
                })}

                {filteredEvents.length === 0 && (
                  <div className="py-16 text-center space-y-2">
                    <CalendarDays className="h-8 w-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-500">No events match your criteria</p>
                  </div>
                )}
              </div>
            </Card>
          )}
        </>
      )}

      {/* Event Details Drawer */}
      <Sheet open={!!selectedEvent} onOpenChange={(open) => !open && setSelectedEvent(null)}>
        <SheetContent className="sm:max-w-md p-6 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 overflow-y-auto">
          {selectedEvent && (
            <div className="space-y-6">
              <SheetHeader className="text-left space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Badge className={cn("text-[10px] font-black uppercase", TYPE_CONFIG[selectedEvent.type]?.bg, TYPE_CONFIG[selectedEvent.type]?.color)}>
                    {TYPE_CONFIG[selectedEvent.type]?.label || selectedEvent.type}
                  </Badge>
                  <Badge variant="outline" className="text-[10px] font-bold">
                    {selectedEvent.status}
                  </Badge>
                  {selectedEvent.priority && (
                    <Badge variant="secondary" className="text-[10px] font-bold">
                      {selectedEvent.priority} Priority
                    </Badge>
                  )}
                </div>
                <SheetTitle className="text-xl font-black text-slate-900 dark:text-slate-100">
                  {selectedEvent.title}
                </SheetTitle>
                <SheetDescription className="text-xs text-slate-400">
                  Scheduled organizational activity
                </SheetDescription>
              </SheetHeader>

              {/* Event Metadata Cards */}
              <div className="space-y-3">
                {/* Date & Time */}
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl flex items-center gap-3">
                  <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Scheduled Time</p>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {format(parseISO(selectedEvent.startTime), "EEEE, MMMM d, yyyy")}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {format(parseISO(selectedEvent.startTime), "p")} - {format(parseISO(selectedEvent.endTime), "p")}
                    </p>
                  </div>
                </div>

                {/* Related Entity */}
                {selectedEvent.relatedEntity && (
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl flex items-center gap-3">
                    <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Related Entity</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {selectedEvent.relatedEntity.name}
                      </p>
                    </div>
                  </div>
                )}

                {/* Assignee */}
                {selectedEvent.assigneeName && (
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl flex items-center gap-3">
                    <User className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Assigned Member</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {selectedEvent.assigneeName}
                      </p>
                    </div>
                  </div>
                )}

                {/* Location / Meeting Link if available */}
                {selectedEvent.location && (
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl flex items-center gap-3">
                    <MapPin className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Location</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {selectedEvent.location}
                      </p>
                    </div>
                  </div>
                )}

                {selectedEvent.meetingLink && (
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl flex items-center gap-3">
                    <Video className="h-4 w-4 text-purple-600 dark:text-purple-400 shrink-0" />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Conference Link</p>
                      <a 
                        href={selectedEvent.meetingLink} 
                        target="_blank" 
                        rel="noreferrer"
                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline break-all"
                      >
                        {selectedEvent.meetingLink}
                      </a>
                    </div>
                  </div>
                )}

                {/* Description */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Description & Context</p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                    {selectedEvent.description || "No additional description provided."}
                  </p>
                </div>
              </div>

              {/* Close Button */}
              <div className="pt-2">
                <Button 
                  variant="outline" 
                  onClick={() => setSelectedEvent(null)}
                  className="w-full rounded-xl font-bold text-xs"
                >
                  Close Details
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
