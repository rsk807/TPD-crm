import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import * as XLSX from "xlsx";
import { 
  Plus, 
  Search, 
  Filter, 
  Target, 
  TrendingUp, 
  DollarSign, 
  User, 
  Building2, 
  Mail, 
  Phone, 
  Clock, 
  CheckCircle2, 
  Trash2, 
  Archive, 
  Loader2, 
  Zap, 
  ArrowRight, 
  X, 
  AlertCircle,
  FileDown,
  UploadCloud,
  Check,
  FileSpreadsheet,
  Users,
  Calendar,
  ChevronRight,
  Info,
  Map,
  Edit,
  AlertTriangle,
  FileText,
  Bookmark,
  Send,
  Download,
  ShieldAlert,
  Globe,
  ExternalLink,
  Linkedin,
  Tag,
  Building,
  Copy,
  MessageSquare,
  CalendarClock,
  Clock3
} from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { usePermission, useAuth, isSuperAdmin } from "@/lib/AuthContext";
import { resolveUserDisplay, registerGlobalEntities, sanitizeTimelineText, formatStructuredActivity, getActiveUsers } from "@/lib/resolvers";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "@/lib/utils";
import { ColumnVisibilityDropdown } from "@/components/shared/ColumnVisibilityDropdown";
import { DataPagination } from "@/components/common/DataPagination";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

// ====================================================
// INTUITIVE LEADS DATA STRUCTURE
// ====================================================

export interface LeadActivity {
  id: string;
  type: "create" | "status" | "note" | "assign" | "convert" | "import" | "edit" | "FOLLOW_UP_SCHEDULED" | "FOLLOW_UP_UPDATED" | "FOLLOW_UP_COMPLETED" | "FOLLOW_UP_CANCELLED";
  description?: string;
  message?: string;
  createdAt: string;
  user?: string;
  actorId?: string;
  metadata?: any;
}

export interface LeadNote {
  id: string;
  text: string;
  createdAt: string;
  createdBy: string;
}

export interface LeadAttachment {
  name: string;
  size: string;
  uploadedAt: string;
}

export interface LeadFollowUp {
  id: string;
  leadId: string;
  title: string;
  comment?: string;
  scheduledAt: string;
  completedAt?: string;
  status: "PENDING" | "COMPLETED" | "CANCELLED";
  dynamicStatus: "PENDING" | "DUE_TODAY" | "OVERDUE" | "COMPLETED" | "CANCELLED";
  priority: "Low" | "Medium" | "High" | "Urgent";
  assignedTo?: string;
  assignee?: { id: string; firstName: string; lastName: string; email: string };
  creator?: { id: string; firstName: string; lastName: string; email: string };
  linkedTodoId?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MarketingLead {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  source: string;
  budget: number;
  status: "NEW" | "CONTACTED" | "QUALIFIED" | "FOLLOW-UP" | "NOT INTERESTED" | "CONVERTED" | "LOST";
  priority: "Low" | "Medium" | "High" | "Urgent";
  notes?: string;
  assignedUserId?: string;
  assignedUserName?: string;
  createdAt: string;
  lastActivityAt: string;
  createdBy: string;
  createdByName: string;
  tags: string[];
  activities: LeadActivity[];
  notesList: LeadNote[];
  attachments: LeadAttachment[];
  dpiitNumber?: string;
  industryVertical?: string;
  altPhone?: string;
  linkedinUrl?: string;
  website?: string;
  companyUrl?: string;
  address?: string;
  city?: string;
  state?: string;
  zipcode?: string;
  nextFollowUpAt?: string;
  followUps?: LeadFollowUp[];
  activeFollowUp?: LeadFollowUp | null;
}

const INITIAL_MOCK_LEADS: MarketingLead[] = [];

function HeaderCheckbox({ checked, indeterminate, onChange }: { checked: boolean; indeterminate: boolean; onChange: () => void }) {
  const ref = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 h-4 w-4 bg-white dark:bg-[#1b171a] cursor-pointer"
    />
  );
}

const STAGES = [
  { id: "New", name: "New", color: "from-blue-500 to-blue-600" },
  { id: "Contacted", name: "Contacted", color: "from-indigo-500 to-indigo-600" },
  { id: "Qualified", name: "Qualified", color: "from-cyan-500 to-cyan-600" },
  { id: "Proposal", name: "Proposal", color: "from-purple-500 to-purple-600" },
  { id: "Negotiation", name: "Negotiation", color: "from-amber-500 to-amber-600" },
  { id: "Won", name: "Won", color: "from-emerald-500 to-emerald-600" },
  { id: "Lost", name: "Lost", color: "from-red-500 to-red-600" },
];

const LEAD_COLUMNS = [
  { key: "name", label: "Name" },
  { key: "company", label: "Company Name" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "altPhone", label: "Alternative Number" },
  { key: "status", label: "Status" },
  { key: "source", label: "Channel" },
  { key: "budget", label: "Budget" },
  { key: "priority", label: "Priority" },
  { key: "assigned", label: "Assigned" },
  { key: "createdAt", label: "Created" },
  { key: "website", label: "Website" },
  { key: "companyUrl", label: "Company URL" },
  { key: "address", label: "Address" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "zipcode", label: "Zipcode" },
  { key: "notes", label: "Notes" },
  { key: "actions", label: "More" },
];

export function MarketingLeadsPage() {
  const { can } = usePermission();
  const { user } = useAuth();
  const [leads, setLeads] = useState<MarketingLead[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  // Selection states & Users
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [agentSearch, setAgentSearch] = useState("");
  const [bulkStatusOpen, setBulkStatusOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("");

  // Search and Filters State
  const [search, setSearch] = useState("");
  const [filterSource, setFilterSource] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [filterAssigned, setFilterAssigned] = useState("all");
  const [filterCity, setFilterCity] = useState("");
  const [filterState, setFilterState] = useState("");

  // Pagination State
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const getStatusLabel = (val: string) => {
    if (val === "all") return "All Statuses";
    return val;
  };

  const getSourceLabel = (val: string) => {
    if (val === "all") return "All Channels";
    return val;
  };

  const getPriorityLabel = (val: string) => {
    if (val === "all") return "All Priorities";
    return val;
  };

  const getAgentLabel = (val: string) => {
    if (val === "all") return "All Agents";
    const u = users.find(x => x.id === val);
    return u ? `${u.firstName} ${u.lastName}` : val;
  };

  const [showFilters, setShowFilters] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    name: true,
    company: true,
    email: true,
    phone: true,
    altPhone: true,
    status: true,
    source: true,
    budget: true,
    priority: true,
    assigned: true,
    createdAt: true,
    website: false,
    companyUrl: false,
    address: false,
    city: false,
    state: false,
    zipcode: false,
    notes: false,
    actions: true,
  });

  // Modern UI Modals toggles
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isConvertOpen, setIsConvertOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Focus details
  const [selectedLead, setSelectedLead] = useState<MarketingLead | null>(null);

  // Forms States

  // Single Lead Capture State
  const [newLead, setNewLead] = useState({
    name: "",
    company: "",
    email: "",
    phone: "",
    source: "Website Inquiry",
    budget: "",
    priority: "Medium" as MarketingLead["priority"],
    notes: "",
    tags: "",
    dpiitNumber: "",
    industryVertical: "",
    altPhone: "",
    linkedinUrl: "",
    website: "",
    companyUrl: "",
    address: "",
    city: "",
    state: "",
    zipcode: ""
  });

  const [editForm, setEditForm] = useState({
    id: "",
    name: "",
    company: "",
    email: "",
    phone: "",
    source: "Website Inquiry",
    budget: "",
    priority: "Medium" as MarketingLead["priority"],
    notes: "",
    tags: "",
    dpiitNumber: "",
    industryVertical: "",
    altPhone: "",
    linkedinUrl: "",
    website: "",
    companyUrl: "",
    address: "",
    city: "",
    state: "",
    zipcode: ""
  });

  // Convert Form State
  const [conversionData, setConversionData] = useState({
    title: "",
    value: "0",
    assignedUserId: "",
    priority: "Medium",
    notes: "",
    preserveNotes: true,
    preserveActivities: true,
    preserveAttachments: true,
    preserveAssignee: true,
    pipelineStage: "New",
    website: "",
    companyUrl: "",
    industryVertical: "",
    dpiitNumber: "",
    address: "",
    city: "",
    state: "",
    zipcode: "",
    phone: "",
    altPhone: "",
    email: "",
    linkedinUrl: "",
    tags: ""
  });

  // Note write state
  const [noteText, setNoteText] = useState("");

  // Tag append state
  const [newTagText, setNewTagText] = useState("");

  // Follow-Up modal and action states
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [editingFollowUp, setEditingFollowUp] = useState<LeadFollowUp | null>(null);
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpForm, setFollowUpForm] = useState({
    title: "",
    comment: "",
    date: "",
    time: "10:00",
    assignedTo: "",
    priority: "Medium",
    reminderNotes: ""
  });

  // Drag & drop upload state
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ====================================================
  // BULK IMPORT WIZARD FLOW STATE
  // ====================================================
  const [importStep, setImportStep] = useState<1 | 2 | 3 | 4>(1);
  const [duplicateStrategy, setDuplicateStrategy] = useState<"skip" | "update" | "create">("skip");
  const [uploadedFileName, setUploadedFileName] = useState<string>("leads-import.csv");
  const [importLoading, setImportLoading] = useState(false);
  const [rawTextCSV, setRawTextCSV] = useState("");
  const [parsedHeaders, setParsedHeaders] = useState<string[]>([]);
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
  const [columnMappings, setColumnMappings] = useState<Record<string, string>>({
    name: "",
    company: "",
    email: "",
    phone: "",
    status: "",
    source: "",
    budget: "",
    priority: "",
    notes: "",
    tags: "",
    dpiitNumber: "",
    industryVertical: "",
    altPhone: "",
    linkedinUrl: "",
    website: "",
    companyUrl: "",
    address: "",
    city: "",
    state: "",
    zipcode: ""
  });
  const [validationReport, setValidationReport] = useState<{
    validRows: any[];
    invalidRows: { index: number; data: any; errors: string[] }[];
    duplicateCount: number;
    emailWarnings: string[];
  }>({
    validRows: [],
    invalidRows: [],
    duplicateCount: 0,
    emailWarnings: []
  });

  // Load from backend on mount
  const fetchLeads = useCallback(async () => {
    try {
      const response = await api.get('/leads', { limit: 1000 });
      console.log('GET /api/leads response:', response);
      if (response.success && response.data) {
        const items = response.data.items || (Array.isArray(response.data) ? response.data : []);
        console.log(`Loaded ${items.length} leads from database.`);
        const mapped = items.map((l: any) => {
          const importActivity = (l.activities || []).find((a: any) => a.type === 'LEAD_IMPORTED');
          const creatorId = importActivity?.actorId || importActivity?.metadata?.importedById || l.assignedUserId || "";
          const creatorName = importActivity?.metadata?.importedBy || (l.assignedUser ? `${l.assignedUser.firstName || ''} ${l.assignedUser.lastName || ''}`.trim() : "System");

          return {
            id: l.id,
            name: l.contactPerson || l.companyName || l.title || "Lead",
            company: l.companyName || l.title || "",
            email: l.email || "",
            phone: l.phone || "",
            source: l.source || "Website Inquiry",
            budget: l.value || 0,
            status: (l.pipelineStage || l.status || "NEW").toUpperCase(),
            priority: l.priority || "Medium",
            notes: l.notes || "",
            assignedUserId: l.assignedUserId || undefined,
            assignedUserName: l.assignedUser ? `${l.assignedUser.firstName || ''} ${l.assignedUser.lastName || ''}`.trim() : undefined,
            createdAt: l.createdAt,
            lastActivityAt: l.updatedAt || l.createdAt,
            createdBy: creatorId,
            createdByName: creatorName,
            tags: l.tags || [],
            activities: l.activities || [],
            notesList: l.notes ? [{ id: "n-" + l.id, text: l.notes, createdAt: l.createdAt, createdBy: "System" }] : [],
            attachments: [],
            dpiitNumber: l.dpiitNumber || "",
            industryVertical: l.industryVertical || "",
            altPhone: l.altPhone || "",
            linkedinUrl: l.linkedinUrl || "",
            website: l.website || "",
            companyUrl: l.companyUrl || "",
            address: l.address || "",
            city: l.city || "",
            state: l.state || "",
            zipcode: l.zipcode || "",
            nextFollowUpAt: l.nextFollowUpAt || undefined,
            followUps: l.followUps || [],
            activeFollowUp: l.activeFollowUp || null
          };
        });
        setLeads(mapped);
      }
    } catch (error) {
      console.error("Failed to load leads from database", error);
    }
  }, []);

  const refreshSelectedLead = async (leadId: string) => {
    try {
      const res = await api.get(`/leads/${leadId}`);
      if (res.success && res.data) {
        const l = res.data;
        const importActivity = (l.activities || []).find((a: any) => a.type === 'LEAD_IMPORTED');
        const creatorId = importActivity?.actorId || importActivity?.metadata?.importedById || l.assignedUserId || "";
        const creatorName = importActivity?.metadata?.importedBy || (l.assignedUser ? `${l.assignedUser.firstName || ''} ${l.assignedUser.lastName || ''}`.trim() : "System");

        setSelectedLead({
          id: l.id,
          name: l.contactPerson || l.companyName || l.title || "Lead",
          company: l.companyName || l.title || "",
          email: l.email || "",
          phone: l.phone || "",
          source: l.source || "Website Inquiry",
          budget: l.value || 0,
          status: (l.pipelineStage || l.status || "NEW").toUpperCase() as any,
          priority: l.priority || "Medium",
          notes: l.notes || "",
          assignedUserId: l.assignedUserId || undefined,
          assignedUserName: l.assignedUser ? `${l.assignedUser.firstName || ''} ${l.assignedUser.lastName || ''}`.trim() : undefined,
          createdAt: l.createdAt,
          lastActivityAt: l.updatedAt || l.createdAt,
          createdBy: creatorId,
          createdByName: creatorName,
          tags: l.tags || [],
          activities: l.activities || [],
          notesList: l.notes ? [{ id: "n-" + l.id, text: l.notes, createdAt: l.createdAt, createdBy: "System" }] : [],
          attachments: [],
          dpiitNumber: l.dpiitNumber || "",
          industryVertical: l.industryVertical || "",
          altPhone: l.altPhone || "",
          linkedinUrl: l.linkedinUrl || "",
          website: l.website || "",
          companyUrl: l.companyUrl || "",
          address: l.address || "",
          city: l.city || "",
          state: l.state || "",
          zipcode: l.zipcode || "",
          nextFollowUpAt: l.nextFollowUpAt || undefined,
          followUps: l.followUps || [],
          activeFollowUp: l.activeFollowUp || null
        });
      }
    } catch (err) {
      console.error("Error refreshing selected lead:", err);
    }
  };

  const handleOpenFollowUpModal = (followUp: LeadFollowUp | null = null) => {
    if (followUp) {
      setEditingFollowUp(followUp);
      const d = new Date(followUp.scheduledAt);
      setFollowUpForm({
        title: followUp.title,
        comment: followUp.comment || "",
        date: isNaN(d.getTime()) ? "" : format(d, "yyyy-MM-dd"),
        time: isNaN(d.getTime()) ? "10:00" : format(d, "HH:mm"),
        assignedTo: followUp.assignedTo || selectedLead?.assignedUserId || (user?.id || ""),
        priority: followUp.priority || "Medium",
        reminderNotes: ""
      });
    } else {
      setEditingFollowUp(null);
      const now = new Date();
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      setFollowUpForm({
        title: "Follow-Up Call",
        comment: "",
        date: format(tomorrow, "yyyy-MM-dd"),
        time: "10:00",
        assignedTo: selectedLead?.assignedUserId || (user?.id || ""),
        priority: "Medium",
        reminderNotes: ""
      });
    }
    setIsFollowUpModalOpen(true);
  };

  const handleSaveFollowUp = async () => {
    if (!selectedLead) return;
    if (!followUpForm.title.trim()) {
      toast.error("Follow-Up Title is required");
      return;
    }
    if (!followUpForm.date || !followUpForm.time) {
      toast.error("Date and Time are required");
      return;
    }
    if (!followUpForm.assignedTo) {
      toast.error("Assigned user is required");
      return;
    }

    const scheduledAt = new Date(`${followUpForm.date}T${followUpForm.time}:00`);
    if (isNaN(scheduledAt.getTime())) {
      toast.error("Invalid scheduled date/time");
      return;
    }

    setFollowUpLoading(true);
    try {
      const payload = {
        title: followUpForm.title.trim(),
        comment: followUpForm.comment?.trim() || null,
        scheduledAt: scheduledAt.toISOString(),
        assignedTo: followUpForm.assignedTo,
        priority: followUpForm.priority,
        reminderNotes: followUpForm.reminderNotes?.trim() || null
      };

      let res;
      if (editingFollowUp) {
        res = await api.put(`/leads/${selectedLead.id}/follow-ups/${editingFollowUp.id}`, payload);
      } else {
        res = await api.post(`/leads/${selectedLead.id}/follow-ups`, payload);
      }

      if (res.success) {
        toast.success(editingFollowUp ? "Follow-Up updated successfully" : "Next Follow-Up scheduled & synced with Todo!");
        setIsFollowUpModalOpen(false);
        window.dispatchEvent(new CustomEvent("todos-changed"));
        window.dispatchEvent(new CustomEvent("leads-changed"));
        window.dispatchEvent(new CustomEvent("notifications-changed"));
        window.dispatchEvent(new CustomEvent("crm-stats-changed"));
        await refreshSelectedLead(selectedLead.id);
        fetchLeads();
      } else {
        toast.error(res.message || "Failed to schedule follow-up");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to schedule follow-up");
    } finally {
      setFollowUpLoading(false);
    }
  };

  const handleMarkFollowUpComplete = async (followUpId: string) => {
    if (!selectedLead) return;
    try {
      const res = await api.patch(`/leads/${selectedLead.id}/follow-ups/${followUpId}/complete`, {});
      if (res.success) {
        toast.success("Follow-Up marked as Completed & Todo synchronized!");
        window.dispatchEvent(new CustomEvent("todos-changed"));
        window.dispatchEvent(new CustomEvent("leads-changed"));
        window.dispatchEvent(new CustomEvent("notifications-changed"));
        window.dispatchEvent(new CustomEvent("crm-stats-changed"));
        await refreshSelectedLead(selectedLead.id);
        fetchLeads();
      } else {
        toast.error(res.message || "Failed to complete follow-up");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to complete follow-up");
    }
  };

  const handleCancelFollowUp = async (followUpId: string) => {
    if (!selectedLead) return;
    try {
      const res = await api.patch(`/leads/${selectedLead.id}/follow-ups/${followUpId}/cancel`, {});
      if (res.success) {
        toast.success("Follow-Up cancelled & Todo synchronized.");
        window.dispatchEvent(new CustomEvent("todos-changed"));
        window.dispatchEvent(new CustomEvent("leads-changed"));
        window.dispatchEvent(new CustomEvent("notifications-changed"));
        window.dispatchEvent(new CustomEvent("crm-stats-changed"));
        await refreshSelectedLead(selectedLead.id);
        fetchLeads();
      } else {
        toast.error(res.message || "Failed to cancel follow-up");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to cancel follow-up");
    }
  };

  useEffect(() => {
    fetchLeads();

    const interval = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        fetchLeads();
      }
    }, 6000);

    const handleSync = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        fetchLeads();
        if (selectedLead?.id) {
          refreshSelectedLead(selectedLead.id);
        }
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchLeads();
        if (selectedLead?.id) {
          refreshSelectedLead(selectedLead.id);
        }
      }
    };

    window.addEventListener("leads-changed", handleSync);
    window.addEventListener("todos-changed", handleSync);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const fetchUsers = async () => {
      try {
        const response = await api.get('/users');
        if (response.success && response.data) {
          setUsers(response.data || []);
          registerGlobalEntities(response.data, 'user');
        }
      } catch (error) {
        console.error("Failed to load users for assignment");
      }
    };
    fetchUsers();

    return () => {
      clearInterval(interval);
      window.removeEventListener("leads-changed", handleSync);
      window.removeEventListener("todos-changed", handleSync);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchLeads, selectedLead?.id]);

  // ====================================================
  // DATA SCOPING LOGIC
  // ====================================================
  // Backend GET /api/leads already handles server-side permission & ownership scoping.
  // Super Admin, lead.view.all, and users with lead permissions see all returned leads.
  const scopedLeads = useMemo(() => {
    if (!user) return leads;
    
    if (isSuperAdmin(user) || can("lead.view.all") || can("lead.view")) {
      return leads;
    }

    if (can("lead.view.assigned") && can("lead.view.created")) {
      return leads.filter(l => l.assignedUserId === user.id || l.createdBy === user.id);
    }
    if (can("lead.view.assigned")) {
      return leads.filter(l => l.assignedUserId === user.id);
    }
    if (can("lead.view.created")) {
      return leads.filter(l => l.createdBy === user.id);
    }

    // fallback for restricted scoped users (always preserve unassigned leads and user assigned/created leads)
    return leads.filter(l => !l.assignedUserId || l.assignedUserId === user.id || l.createdBy === user.id);
  }, [leads, user, can]);

  const canAssign = useMemo(() => {
    if (!user) return false;
    if (isSuperAdmin(user)) return true;
    return can('lead.assign') || can('lead.assign.all');
  }, [user, can]);

  // ====================================================
  // FILTERING AND SEARCHING
  // ====================================================
  const filteredLeads = useMemo(() => {
    return scopedLeads.filter(l => {
      const query = (search || "").toLowerCase().trim();
      const matchSearch = !query ||
        (l.name || "").toLowerCase().includes(query) ||
        (l.company || "").toLowerCase().includes(query) ||
        (l.email || "").toLowerCase().includes(query) ||
        (l.phone || "").toLowerCase().includes(query) ||
        (l.tags || []).some(t => t.toLowerCase().includes(query)) ||
        (l.notes || "").toLowerCase().includes(query) ||
        (l.dpiitNumber || "").toLowerCase().includes(query) ||
        (l.industryVertical || "").toLowerCase().includes(query) ||
        (l.altPhone || "").toLowerCase().includes(query) ||
        (l.linkedinUrl || "").toLowerCase().includes(query) ||
        (l.website || "").toLowerCase().includes(query) ||
        (l.companyUrl || "").toLowerCase().includes(query) ||
        (l.city || "").toLowerCase().includes(query) ||
        (l.state || "").toLowerCase().includes(query);

      const matchSource = filterSource === "all" || (l.source || "").toLowerCase() === filterSource.toLowerCase();
      const matchStatus = filterStatus === "all" || (l.status || "").toLowerCase() === filterStatus.toLowerCase();
      const matchPriority = filterPriority === "all" || (l.priority || "").toLowerCase() === filterPriority.toLowerCase();
      const matchAssigned = filterAssigned === "all" || l.assignedUserId === filterAssigned;
      const matchCity = !filterCity || (l.city || "").toLowerCase().includes(filterCity.toLowerCase().trim());
      const matchState = !filterState || (l.state || "").toLowerCase().includes(filterState.toLowerCase().trim());

      return matchSearch && matchSource && matchStatus && matchPriority && matchAssigned && matchCity && matchState;
    });
  }, [scopedLeads, search, filterSource, filterStatus, filterPriority, filterAssigned, filterCity, filterState]);

  useEffect(() => {
    setSelectedLeadIds([]);
    setPage(1);
  }, [search, filterSource, filterStatus, filterPriority, filterAssigned, filterCity, filterState]);

  const totalRecords = filteredLeads.length;
  const totalPages = Math.ceil(totalRecords / pageSize);

  useEffect(() => {
    if (page > 1 && page > totalPages && totalPages > 0) {
      setPage(1);
    }
  }, [page, totalPages]);

  const paginatedLeads = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return filteredLeads.slice(startIndex, startIndex + pageSize);
  }, [filteredLeads, page, pageSize]);

  const toggleSelectLead = (leadId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setSelectedLeadIds(prev => 
      prev.includes(leadId) ? prev.filter(id => id !== leadId) : [...prev, leadId]
    );
  };

  const toggleSelectAll = () => {
    const visibleIds = paginatedLeads.map(l => l.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedLeadIds.includes(id));
    if (allSelected) {
      setSelectedLeadIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedLeadIds(prev => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleBulkAssign = async () => {
    if (!selectedAgentId) {
      toast.error("Please select an agent to assign");
      return;
    }
    const isUnassigned = selectedAgentId === "unassigned";
    const targetAssigneeId = isUnassigned ? null : selectedAgentId;

    try {
      const res = await api.post('/leads/bulk-assign', {
        ids: selectedLeadIds,
        assignedUserId: targetAssigneeId
      });
      if (res.success) {
        toast.success(`Sales advisor assigned to ${selectedLeadIds.length} leads successfully`);
        fetchLeads();
        setBulkAssignOpen(false);
        setSelectedAgentId("");
        setAgentSearch("");
        setSelectedLeadIds([]);
      } else {
        toast.error(res.message || "Failed to bulk assign leads");
      }
    } catch (err) {
      toast.error("Error updating lead assignments in database");
    }
  };

  const handleBulkStatusChange = async (status: MarketingLead["status"]) => {
    try {
      await Promise.all(selectedLeadIds.map(id => api.patch(`/leads/${id}/stage`, { pipelineStage: status })));
      toast.success(`Status updated for ${selectedLeadIds.length} leads in database`);
      fetchLeads();
      setBulkStatusOpen(false);
      setSelectedStatus("");
      setSelectedLeadIds([]);
    } catch (err) {
      toast.error("Error updating lead statuses");
    }
  };

  const [isBulkDeleteConfirmOpen, setIsBulkDeleteConfirmOpen] = useState(false);
  const [leadToDelete, setLeadToDelete] = useState<string | null>(null);
  const [deleteActionLoading, setDeleteActionLoading] = useState(false);

  const handleBulkDelete = () => {
    if (selectedLeadIds.length === 0) return;
    setIsBulkDeleteConfirmOpen(true);
  };

  const executeBulkDelete = async () => {
    setDeleteActionLoading(true);
    try {
      const res = await api.post('/leads/bulk-delete', { ids: selectedLeadIds });
      if (res.success) {
        toast.success(`Deleted ${res.data?.count || selectedLeadIds.length} leads successfully`);
        fetchLeads();
        setSelectedLeadIds([]);
        setIsBulkDeleteConfirmOpen(false);
      } else {
        toast.error(res.message || "Failed to delete leads");
      }
    } catch (err) {
      toast.error("Error deleting leads from database");
    } finally {
      setDeleteActionLoading(false);
    }
  };

  const handleBulkExport = () => {
    const selectedLeadsList = leads.filter(l => selectedLeadIds.includes(l.id));
    if (selectedLeadsList.length === 0) return;

    const headers = ["Name", "Company", "Email", "Phone", "Status", "Source", "Budget", "Priority", "Assigned Advisor", "Created Date", "DPIIT Number", "Industry Vertical", "Alternate Contact Number", "LinkedIn URL", "Website"];
    const rows = selectedLeadsList.map(l => [
      l.name || "",
      l.company || "",
      l.email || "",
      l.phone || "",
      l.status || "",
      l.source || "",
      l.budget || 0,
      l.priority || "",
      l.assignedUserName || "Unassigned",
      new Date(l.createdAt).toLocaleDateString(),
      l.dpiitNumber || "",
      l.industryVertical || "",
      l.altPhone || "",
      l.linkedinUrl || "",
      l.website || ""
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(","))].join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `marketing_leads_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV export downloaded successfully!");
  };

  const activeUsers = useMemo(() => getActiveUsers(users), [users]);

  const filteredUsers = useMemo(() => {
    return activeUsers.filter(u => 
      `${u.firstName || ""} ${u.lastName || ""}`.toLowerCase().includes(agentSearch.toLowerCase()) ||
      (u.email || "").toLowerCase().includes(agentSearch.toLowerCase())
    );
  }, [activeUsers, agentSearch]);

  // ====================================================
  // STATISTICS GRAPHICS/ANALYTICS DATA
  // ====================================================
  const stats = useMemo(() => {
    const total = scopedLeads.length;
    const active = scopedLeads.filter(l => l.status !== "CONVERTED" && l.status !== "LOST" && l.status !== "NOT INTERESTED");
    const newLeads = scopedLeads.filter(l => l.status === "NEW").length;
    const qualifiedLeads = scopedLeads.filter(l => l.status === "QUALIFIED").length;
    const convertedLeads = scopedLeads.filter(l => l.status === "CONVERTED").length;
    const winRate = total > 0 ? (convertedLeads / total) * 100 : 0;
    
    // Source analysis maps
    const sourceCounts: Record<string, number> = {};
    scopedLeads.forEach(l => {
      sourceCounts[l.source] = (sourceCounts[l.source] || 0) + 1;
    });

    return {
      totalLeads: total,
      newLeads,
      qualifiedLeads,
      convertedLeads,
      winRate,
      activeLeadsCount: active.length,
      sourceCounts
    };
  }, [scopedLeads]);

  // ====================================================
  // EVENT TIMELINE & ACTIVITY RECORDER
  // ====================================================
  const recordActivity = (lead: MarketingLead, type: LeadActivity["type"], description: string): MarketingLead => {
    const act: LeadActivity = {
      id: "act-" + Date.now() + Math.random().toString(36).substr(2, 4),
      type,
      description,
      createdAt: new Date().toISOString(),
      user: user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email : "System"
    };
    return {
      ...lead,
      lastActivityAt: new Date().toISOString(),
      activities: [act, ...(lead.activities || [])]
    };
  };

  // ====================================================
  // SYSTEM CRUD ACTIONS
  // ====================================================

  // 1. ADD SINGLE LEAD
  const handleSingleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!can("lead.create")) {
      toast.error("Permission denied (lead.create) required.");
      return;
    }
    if (!newLead.name || !newLead.company || !newLead.email) {
      toast.error("Contact Name, Company, and Email are mandatory fields.");
      return;
    }

    try {
      const payload = {
        title: `${newLead.company} - ${newLead.name}`,
        companyName: newLead.company,
        contactPerson: newLead.name,
        email: newLead.email,
        phone: newLead.phone,
        source: newLead.source,
        value: parseFloat(newLead.budget) || 0,
        pipelineStage: "New",
        priority: newLead.priority,
        notes: newLead.notes,
        tags: newLead.tags ? newLead.tags.split(",").map(s => s.trim()).filter(Boolean) : [],
        dpiitNumber: newLead.dpiitNumber,
        industryVertical: newLead.industryVertical,
        altPhone: newLead.altPhone,
        linkedinUrl: newLead.linkedinUrl,
        website: newLead.website,
        companyUrl: newLead.companyUrl,
        address: newLead.address,
        city: newLead.city,
        state: newLead.state,
        zipcode: newLead.zipcode
      };

      const res = await api.post('/leads', payload);
      if (res.success) {
        toast.success("Inbound marketing lead captured in PostgreSQL database.");
        fetchLeads();
        setIsAddOpen(false);
        setNewLead({
          name: "",
          company: "",
          email: "",
          phone: "",
          source: "Website Inquiry",
          budget: "",
          priority: "Medium",
          notes: "",
          tags: "",
          dpiitNumber: "",
          industryVertical: "",
          altPhone: "",
          linkedinUrl: "",
          website: "",
          companyUrl: "",
          address: "",
          city: "",
          state: "",
          zipcode: ""
        });
      } else {
        toast.error(res.message || "Failed to create lead");
      }
    } catch (err) {
      toast.error("Failed to create lead in database");
    }
  };

  const handleEditLeadClick = (lead: MarketingLead) => {
    setEditForm({
      id: lead.id,
      name: lead.name,
      company: lead.company,
      email: lead.email,
      phone: lead.phone || "",
      source: lead.source,
      budget: lead.budget !== undefined ? lead.budget.toString() : "",
      priority: lead.priority,
      notes: lead.notes || "",
      tags: lead.tags ? lead.tags.join(", ") : "",
      dpiitNumber: lead.dpiitNumber || "",
      industryVertical: lead.industryVertical || "",
      altPhone: lead.altPhone || "",
      linkedinUrl: lead.linkedinUrl || "",
      website: lead.website || "",
      companyUrl: lead.companyUrl || "",
      address: lead.address || "",
      city: lead.city || "",
      state: lead.state || "",
      zipcode: lead.zipcode || ""
    });
    setIsEditOpen(true);
  };

  const handleEditLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.name || !editForm.company || !editForm.email) {
      toast.error("Contact Name, Company, and Email are mandatory fields.");
      return;
    }

    try {
      const payload = {
        title: `${editForm.company} - ${editForm.name}`,
        companyName: editForm.company,
        contactPerson: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
        source: editForm.source,
        value: parseFloat(editForm.budget) || 0,
        priority: editForm.priority,
        notes: editForm.notes,
        tags: editForm.tags ? editForm.tags.split(",").map(s => s.trim()).filter(Boolean) : [],
        dpiitNumber: editForm.dpiitNumber,
        industryVertical: editForm.industryVertical,
        altPhone: editForm.altPhone,
        linkedinUrl: editForm.linkedinUrl,
        website: editForm.website,
        companyUrl: editForm.companyUrl,
        address: editForm.address,
        city: editForm.city,
        state: editForm.state,
        zipcode: editForm.zipcode
      };

      const res = await api.put(`/leads/${editForm.id}`, payload);
      if (res.success) {
        toast.success("Marketing lead updated in database.");
        fetchLeads();
        setIsEditOpen(false);
      } else {
        toast.error(res.message || "Failed to update lead");
      }
    } catch (err) {
      toast.error("Failed to update lead in database");
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard.`);
  };

  const handleCopyContactInfo = (lead: MarketingLead) => {
    const text = `Contact Name: ${lead.name}
Company: ${lead.company}
Email: ${lead.email}
Phone: ${lead.phone || "N/A"}
Alt Phone: ${lead.altPhone || "N/A"}
Website: ${lead.website || "N/A"}
LinkedIn: ${lead.linkedinUrl || "N/A"}
DPIIT Number: ${lead.dpiitNumber || "N/A"}
Industry Vertical: ${lead.industryVertical || "N/A"}`;
    navigator.clipboard.writeText(text);
    toast.success("All contact info copied to clipboard.");
  };

  // 2. LEAD UPDATE (EDIT ASSIGN STATUS ETC)
  const handleUpdateStatusAndAssign = async (leadId: string, status: MarketingLead["status"], assignedId?: string) => {
    if (!can("lead.manage")) {
      toast.error("Permission denied (lead.manage) required.");
      return;
    }

    const targetAssignee = assignedId === 'unassigned' || !assignedId ? null : assignedId;
    const pipelineStage = status === 'NEW' ? 'New' : status;

    try {
      const res = await api.put(`/leads/${leadId}`, {
        status,
        pipelineStage,
        assignedUserId: assignedId !== undefined ? targetAssignee : undefined
      });
      if (res.success) {
        toast.success("Lead status & assignment saved in database.");
        await fetchLeads();
        if (selectedLead && selectedLead.id === leadId) {
          setSelectedLead({ ...selectedLead, status, assignedUserId: targetAssignee || undefined });
        }
      } else {
        toast.error(res.message || "Failed to update lead");
      }
    } catch (err) {
      toast.error("Failed to persist lead changes");
    }
  };

  // 3. ADD NOTE
  const handleAddInquiryNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !noteText.trim()) return;

    const currentNotes = selectedLead.notes || "";
    const appendedNotes = currentNotes 
      ? `${currentNotes}\n[${new Date().toLocaleDateString()} by ${user?.firstName || 'User'}]: ${noteText.trim()}`
      : `[${new Date().toLocaleDateString()} by ${user?.firstName || 'User'}]: ${noteText.trim()}`;

    try {
      const res = await api.put(`/leads/${selectedLead.id}`, {
        notes: appendedNotes
      });
      if (res.success) {
        toast.success("Additional note saved to database.");
        setNoteText("");
        await fetchLeads();
        setSelectedLead(prev => prev ? { ...prev, notes: appendedNotes } : null);
      } else {
        toast.error(res.message || "Failed to save note");
      }
    } catch (err) {
      toast.error("Failed to save note to database");
    }
  };

  // 4. ADD TAG IN DRAWER
  const handleAddTag = async () => {
    if (!selectedLead || !newTagText.trim()) return;
    if (selectedLead.tags.includes(newTagText.trim())) {
      toast.error("Tag is already associated.");
      return;
    }

    const newTags = [...selectedLead.tags, newTagText.trim()];
    try {
      const res = await api.put(`/leads/${selectedLead.id}`, {
        tags: newTags
      });
      if (res.success) {
        toast.success("Tag saved to database.");
        setNewTagText("");
        await fetchLeads();
        setSelectedLead(prev => prev ? { ...prev, tags: newTags } : null);
      } else {
        toast.error(res.message || "Failed to save tag");
      }
    } catch (err) {
      toast.error("Failed to save tag to database");
    }
  };

  const handleRemoveTag = async (tag: string) => {
    if (!selectedLead) return;
    const newTags = selectedLead.tags.filter(t => t !== tag);
    try {
      const res = await api.put(`/leads/${selectedLead.id}`, {
        tags: newTags
      });
      if (res.success) {
        toast.success("Tag removed from database.");
        await fetchLeads();
        setSelectedLead(prev => prev ? { ...prev, tags: newTags } : null);
      } else {
        toast.error(res.message || "Failed to remove tag");
      }
    } catch (err) {
      toast.error("Failed to update tags in database");
    }
  };

  // 5. DELETE LEAD
  const handleDeleteLeadClick = (leadId: string) => {
    if (!can("lead.delete")) {
      toast.error("Permission denied (lead.delete) required.");
      return;
    }
    setLeadToDelete(leadId);
  };

  const executeDeleteSingleLead = async () => {
    if (!leadToDelete) return;
    setDeleteActionLoading(true);
    try {
      const res = await api.delete(`/leads/${leadToDelete}`);
      if (res.success) {
        toast.success("Lead record permanently removed from database.");
        fetchLeads();
        setIsDetailOpen(false);
        setSelectedLead(null);
        setLeadToDelete(null);
      } else {
        toast.error(res.message || "Failed to delete lead");
      }
    } catch (err) {
      toast.error("Error deleting lead from database");
    } finally {
      setDeleteActionLoading(false);
    }
  };

  // ====================================================
  // CONVERT TO OPPORTUNITY (THE CRUCIAL FEATURE)
  // ====================================================
  const handleInitiateConversion = (lead: MarketingLead) => {
    if (!can("lead.convert")) {
      toast.error("You do not have permission to convert leads.");
      return;
    }
    setSelectedLead(lead);
    setConversionData({
      title: `${lead.company} - ${lead.source} Project`,
      value: lead.budget.toString(),
      assignedUserId: lead.assignedUserId || "",
      priority: lead.priority || "Medium",
      notes: "CRM Qualified Transfer",
      preserveNotes: true,
      preserveActivities: true,
      preserveAttachments: true,
      preserveAssignee: true,
      pipelineStage: "New",
      website: lead.website || "",
      companyUrl: lead.companyUrl || "",
      industryVertical: lead.industryVertical || "",
      dpiitNumber: lead.dpiitNumber || "",
      address: lead.address || "",
      city: lead.city || "",
      state: lead.state || "",
      zipcode: lead.zipcode || "",
      phone: lead.phone || "",
      altPhone: lead.altPhone || "",
      email: lead.email || "",
      linkedinUrl: lead.linkedinUrl || "",
      tags: lead.tags ? lead.tags.join(", ") : ""
    });
    setIsConvertOpen(true);
  };

  const handleConversionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) return;

    try {
      // 1. Cleanly update existing lead with any modified details
      const updatePayload: any = {
        title: conversionData.title || `${selectedLead.company} - ${selectedLead.name}`,
        companyName: selectedLead.company,
        contactPerson: selectedLead.name,
        email: conversionData.email || selectedLead.email,
        phone: conversionData.phone || selectedLead.phone,
        altPhone: conversionData.altPhone || selectedLead.altPhone,
        linkedinUrl: conversionData.linkedinUrl || selectedLead.linkedinUrl,
        dpiitNumber: conversionData.dpiitNumber || selectedLead.dpiitNumber,
        industryVertical: conversionData.industryVertical || selectedLead.industryVertical,
        website: conversionData.website || selectedLead.website,
        companyUrl: conversionData.companyUrl || selectedLead.companyUrl,
        address: conversionData.address || selectedLead.address,
        city: conversionData.city || selectedLead.city,
        state: conversionData.state || selectedLead.state,
        zipcode: conversionData.zipcode || selectedLead.zipcode,
        value: parseFloat(conversionData.value) || selectedLead.budget || 0,
        priority: conversionData.priority || selectedLead.priority,
        tags: conversionData.tags ? conversionData.tags.split(",").map(t => t.trim()).filter(Boolean) : (selectedLead.tags || [])
      };

      if (conversionData.notes && conversionData.notes.trim()) {
        const cleanConversionNote = sanitizeTimelineText(conversionData.notes.trim());
        updatePayload.notes = selectedLead.notes 
          ? `${sanitizeTimelineText(selectedLead.notes)}\n\n[Conversion Note]: ${cleanConversionNote}`
          : cleanConversionNote;
      }

      await api.put(`/leads/${selectedLead.id}`, updatePayload);

      // 2. Convert existing lead to customer (links customer & updates status to 'Converted' / pipelineStage='Won')
      const response = await api.post(`/leads/${selectedLead.id}/convert`, {});

      if (response.success) {
        toast.success("Lead successfully qualified and converted (1 Lead, 1 Customer linked, Zero duplicates)!");
        await fetchLeads();
        setIsConvertOpen(false);
        setIsDetailOpen(false);
        setSelectedLead(null);
      } else {
        toast.error(response.message || "Failed to convert lead.");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Qualification conversion failed.");
    }
  };

  // ====================================================
  // BULK IMPORT WIZARD DETAILED MULTI-STEP LOGIC
  // ====================================================
  
  // Custom CSV parser handling commas, quotes & formatting
  const parseCSVLines = (text: string) => {
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (lines.length === 0) return { headers: [], rows: [] };

    // Standard split by comma with consideration for escaped internal commas
    const parseCSVRow = (row: string) => {
      const result = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < row.length; i++) {
        const char = row[i];
        if (char === '"' || char === "'") {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseCSVRow(lines[0]);
    const rows: Record<string, string>[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVRow(lines[i]);
      const rowObj: Record<string, string> = {};
      headers.forEach((h, index) => {
        rowObj[h] = values[index] || "";
      });
      rows.push(rowObj);
    }

    return { headers, rows };
  };

  // Drag-and-Drop Handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleUploadedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleUploadedFile(e.target.files[0]);
    }
  };

  const handleUploadedFile = (file: File) => {
    setUploadedFileName(file.name);
    const isExcel = file.name.endsWith(".xlsx") || file.name.endsWith(".xls");
    if (isExcel) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const buffer = event.target?.result as ArrayBuffer;
          const workbook = XLSX.read(buffer, { type: "array" });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          
          const rawRows = XLSX.utils.sheet_to_json<any[]>(firstSheet, { header: 1, defval: "" });
          if (rawRows.length === 0) {
            toast.error("Excel sheet cannot be loaded empty.");
            return;
          }
          
          const headers = rawRows[0].map((h: any) => String(h || "").trim()).filter(Boolean);
          const rows: Record<string, string>[] = [];
          
          for (let i = 1; i < rawRows.length; i++) {
            const values = rawRows[i];
            const rowObj: Record<string, string> = {};
            headers.forEach((h: string, index: number) => {
              rowObj[h] = values[index] !== undefined ? String(values[index]).trim() : "";
            });
            const hasValue = Object.values(rowObj).some(v => v !== "");
            if (hasValue) {
              rows.push(rowObj);
            }
          }

          toast.success(`Successfully uploaded and parsed Excel Workbook: ${file.name}`);
          setRawTextCSV(`[Binary Excel Data: ${file.name}]`);
          processParsedData(headers, rows);
        } catch (err) {
          console.error("Excel workbook imported parse failure", err);
          toast.error("Format mismatch or corrupted file. Ensure it is a valid Excel workbook (.xlsx).");
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        setRawTextCSV(content);
        const { headers, rows } = parseCSVLines(content);
        if (headers.length === 0) {
          toast.error("CSV file contains no readable content.");
          return;
        }
        processParsedData(headers, rows);
        toast.info(`Uploaded CSV File: ${file.name}`);
      };
      reader.readAsText(file);
    }
  };

  const processParsedData = (headers: string[], rows: Record<string, string>[]) => {
    setParsedHeaders(headers);
    setParsedRows(rows);

    // Auto-detect mappings based on intelligent header name matching
    const newMappings = { ...columnMappings };

    headers.forEach(h => {
      const norm = h.toLowerCase().trim().replace(/[\s\-_.]/g, "");
      
      // Name
      if (
        norm === "name" || 
        norm === "leadname" || 
        norm === "fullname" || 
        norm === "contact" || 
        norm === "person" || 
        norm === "contactname" || 
        norm === "leadcontact"
      ) {
        newMappings.name = h;
      } 
      // Company
      else if (
        norm === "company" || 
        norm === "brand" || 
        norm === "organization" || 
        norm === "firm" || 
        norm === "companyname" || 
        norm === "orgname"
      ) {
        newMappings.company = h;
      } 
      // Email
      else if (
        norm === "email" || 
        norm === "mail" || 
        norm === "emailaddress" || 
        norm === "emailid" || 
        norm === "primaryemail" || 
        norm === "primarymail"
      ) {
        newMappings.email = h;
      } 
      // Phone
      else if (
        norm === "phone" || 
        norm === "telephone" || 
        norm === "mobile" || 
        norm === "phonephone" || 
        norm === "directmobileno" || 
        norm === "mobilenumber" || 
        norm === "mobileno" || 
        norm === "phonenumber"
      ) {
        newMappings.phone = h;
      } 
      // Alt Phone
      else if (
        norm === "alternatecontactnumber" || 
        norm === "alternatephone" || 
        norm === "altphone" || 
        norm === "alternatecontact" || 
        norm === "altcontact" || 
        norm === "altmobileno"
      ) {
        newMappings.altPhone = h;
      } 
      // Status
      else if (norm === "status" || norm === "leadstatus" || norm === "state" || norm === "intakestatus") {
        newMappings.status = h;
      } 
      // Source / Channel
      else if (
        norm === "source" || 
        norm === "channel" || 
        norm === "campaign" || 
        norm === "campaignsource" || 
        norm === "leadsource"
      ) {
        newMappings.source = h;
      } 
      // Budget
      else if (
        norm === "budget" || 
        norm === "value" || 
        norm === "amount" || 
        norm === "money" || 
        norm === "budgetpool" || 
        norm === "estimatedbudget"
      ) {
        newMappings.budget = h;
      } 
      // Priority
      else if (norm === "priority" || norm === "importance" || norm === "priorityrating") {
        newMappings.priority = h;
      } 
      // Notes
      else if (
        norm === "notes" || 
        norm === "description" || 
        norm === "comment" || 
        norm === "clientremarks" || 
        norm === "remarks" || 
        norm === "designation"
      ) {
        newMappings.notes = h;
      } 
      // Tags
      else if (norm === "tags" || norm === "labels" || norm === "category" || norm === "tag" || norm === "city") {
        newMappings.tags = h;
      } 
      // DPIIT
      else if (
        norm === "dpiitnumber" || 
        norm === "dpiit" || 
        norm === "dpiitno" || 
        norm === "dpiitregistrationcode"
      ) {
        newMappings.dpiitNumber = h;
      } 
      // Industry Vertical
      else if (
        norm === "industryvertical" || 
        norm === "industry" || 
        norm === "vertical" || 
        norm === "industrysegment"
      ) {
        newMappings.industryVertical = h;
      } 
      // LinkedIn
      else if (
        norm === "linkedinurl" || 
        norm === "linkedin" || 
        norm === "prospectlinkedin" || 
        norm === "linkedinprofile"
      ) {
        newMappings.linkedinUrl = h;
      } 
      // Website
      else if (
        norm === "website" || 
        norm === "websiteurl" || 
        norm === "weburl" || 
        norm === "siteurl" || 
        norm === "site"
      ) {
        newMappings.website = h;
      }
      // Company URL
      else if (
        norm === "companyurl" || 
        norm === "companywebsite" || 
        norm === "corpurl" || 
        norm === "companylink"
      ) {
        newMappings.companyUrl = h;
      }
      // Address
      else if (
        norm === "address" || 
        norm === "streetaddress" || 
        norm === "businessaddress" || 
        norm === "location"
      ) {
        newMappings.address = h;
      }
      // City
      else if (
        norm === "city" || 
        norm === "town" || 
        norm === "municipality"
      ) {
        newMappings.city = h;
      }
      // State
      else if (
        norm === "state" || 
        norm === "province" || 
        norm === "region"
      ) {
        newMappings.state = h;
      }
      // Zipcode
      else if (
        norm === "zip" || 
        norm === "zipcode" || 
        norm === "postalcode" || 
        norm === "pin" || 
        norm === "pincode"
      ) {
        newMappings.zipcode = h;
      }
    });

    setColumnMappings(newMappings);
    setImportStep(2); // Progress to Mapping Step
  };

  const processCSVContent = (content: string) => {
    const { headers, rows } = parseCSVLines(content);
    if (headers.length === 0) {
      toast.error("CSV file contains no readable content.");
      return;
    }
    processParsedData(headers, rows);
  };

  // Run Step 3: Validate mapped data
  const handleRunValidation = () => {
    if (!columnMappings.name || !columnMappings.company || !columnMappings.email) {
      toast.error("Mapping Error: At least Lead Name, Company, and Email column targets must be assigned.");
      return;
    }

    const valid: any[] = [];
    const invalid: { index: number; data: any; errors: string[] }[] = [];
    let dupCount = 0;
    const warnEmails: string[] = [];

    parsedRows.forEach((row, i) => {
      const rowErrors: string[] = [];
      
      const rName = row[columnMappings.name]?.trim();
      const rCompany = row[columnMappings.company]?.trim();
      const rEmail = row[columnMappings.email]?.trim();
      const rPhone = columnMappings.phone ? row[columnMappings.phone]?.trim() : "";
      const rBudget = columnMappings.budget ? parseFloat(row[columnMappings.budget]) : 0;
      const rStatus = columnMappings.status ? row[columnMappings.status]?.toUpperCase().trim() : "NEW";
      const rSource = columnMappings.source ? row[columnMappings.source]?.trim() : "Imported Lead";
      const rPriority = columnMappings.priority ? row[columnMappings.priority]?.trim() : "Medium";
      const rNotes = columnMappings.notes ? row[columnMappings.notes]?.trim() : "Imported via CSV Wizard";
      const rTags = columnMappings.tags ? row[columnMappings.tags]?.split(",").map(t => t.trim()).filter(Boolean) : [];
      const rDpiitNumber = columnMappings.dpiitNumber ? row[columnMappings.dpiitNumber]?.trim() : "";
      const rIndustryVertical = columnMappings.industryVertical ? row[columnMappings.industryVertical]?.trim() : "";
      const rAltPhone = columnMappings.altPhone ? row[columnMappings.altPhone]?.trim() : "";
      const rLinkedinUrl = columnMappings.linkedinUrl ? row[columnMappings.linkedinUrl]?.trim() : "";
      const rWebsite = columnMappings.website ? row[columnMappings.website]?.trim() : "";
      const rCompanyUrl = columnMappings.companyUrl ? row[columnMappings.companyUrl]?.trim() : "";
      const rAddress = columnMappings.address ? row[columnMappings.address]?.trim() : "";
      const rCity = columnMappings.city ? row[columnMappings.city]?.trim() : "";
      const rState = columnMappings.state ? row[columnMappings.state]?.trim() : "";
      const rZipcode = columnMappings.zipcode ? row[columnMappings.zipcode]?.trim() : "";

      // Email formatting validation basic check
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!rName) rowErrors.push("Contact Name is empty");
      if (!rCompany) rowErrors.push("Company Name is empty");
      if (!rEmail) {
        rowErrors.push("Email is missing");
      } else if (!emailRegex.test(rEmail)) {
        rowErrors.push(`Email address '${rEmail}' is poorly formatted`);
      }

      // Check duplicates of phone or email against system
      const systemEmailDup = leads.some(l => l.email.toLowerCase() === rEmail?.toLowerCase());
      const stateEmailDup = valid.some(v => v.email.toLowerCase() === rEmail?.toLowerCase());
      if (systemEmailDup || stateEmailDup) {
        dupCount++;
        warnEmails.push(rEmail);
      }

      const validatedPriority = ["Low", "Medium", "High", "Urgent"].includes(rPriority) ? rPriority : "Medium";
      const validatedStatus = ["NEW", "CONTACTED", "QUALIFIED", "FOLLOW-UP", "NOT INTERESTED", "CONVERTED", "LOST"].includes(rStatus) ? rStatus : "NEW";

      const rData = {
        name: rName,
        company: rCompany,
        email: rEmail,
        phone: rPhone,
        budget: isNaN(rBudget) ? 0 : rBudget,
        status: validatedStatus as MarketingLead["status"],
        priority: validatedPriority as MarketingLead["priority"],
        source: rSource || "Import Wizard",
        notes: rNotes,
        tags: rTags,
        dpiitNumber: rDpiitNumber,
        industryVertical: rIndustryVertical,
        altPhone: rAltPhone,
        linkedinUrl: rLinkedinUrl,
        website: rWebsite,
        companyUrl: rCompanyUrl,
        address: rAddress,
        city: rCity,
        state: rState,
        zipcode: rZipcode,
        hasDuplicateWarning: systemEmailDup || stateEmailDup
      };

      if (rowErrors.length > 0) {
        invalid.push({ index: i + 1, data: rData, errors: rowErrors });
      } else {
        valid.push(rData);
      }
    });

    setValidationReport({
      validRows: valid,
      invalidRows: invalid,
      duplicateCount: dupCount,
      emailWarnings: warnEmails
    });

    setImportStep(3); // Progress to steps preview
  };

  // Download row error report as CSV
  const downloadErrorReport = () => {
    if (validationReport.invalidRows.length === 0) {
      toast.info("No invalid rows to export.");
      return;
    }

    let csvContent = "Row Number,Lead Name,Company Name,Email,Validation Errors\n";
    validationReport.invalidRows.forEach(inv => {
      const row = [
        inv.index,
        `"${(inv.data?.name || '').replace(/"/g, '""')}"`,
        `"${(inv.data?.company || '').replace(/"/g, '""')}"`,
        `"${(inv.data?.email || '').replace(/"/g, '""')}"`,
        `"${inv.errors.join('; ').replace(/"/g, '""')}"`
      ];
      csvContent += row.join(",") + "\n";
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", `lead_import_errors_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Row error report downloaded successfully.");
  };

  // Convert step 3 validation preview to PostgreSQL persistence
  const commitImportedLeads = async () => {
    if (!can("lead.create")) {
      toast.error("You do not have permission to create leads.");
      return;
    }
    if (validationReport.validRows.length === 0) {
      toast.error("No valid entries to integrate.");
      return;
    }

    setImportLoading(true);
    try {
      const payloadLeads = validationReport.validRows.map(v => ({
        contactPerson: v.name,
        companyName: v.company,
        email: v.email,
        phone: v.phone || undefined,
        source: v.source || "Import Wizard",
        value: v.budget || 0,
        pipelineStage: v.status === "NEW" ? "New" : (v.status || "New"),
        priority: v.priority || "Medium",
        notes: v.notes || undefined,
        tags: v.tags || [],
        dpiitNumber: v.dpiitNumber || undefined,
        industryVertical: v.industryVertical || undefined,
        altPhone: v.altPhone || undefined,
        linkedinUrl: v.linkedinUrl || undefined,
        website: v.website || undefined,
        companyUrl: v.companyUrl || undefined,
        address: v.address || undefined,
        city: v.city || undefined,
        state: v.state || undefined,
        zipcode: v.zipcode || undefined
      }));

      const res = await api.post('/leads/import', {
        leads: payloadLeads,
        duplicateStrategy,
        fileName: uploadedFileName || "leads-import.csv"
      });

      if (res.success) {
        const { importedCount = 0, updatedCount = 0, skippedCount = 0, failedCount = 0 } = res.data || {};
        toast.success(`Import complete! ${importedCount} persisted to PostgreSQL, ${updatedCount} updated, ${skippedCount} skipped.`);
        
        if (failedCount > 0) {
          toast.warning(`${failedCount} rows failed server validation.`);
        }

        // Truth Verification: Re-fetch directly from PostgreSQL
        await fetchLeads();

        // Clear wizard state and close modal
        setRawTextCSV("");
        setParsedHeaders([]);
        setParsedRows([]);
        setColumnMappings({
          name: "",
          company: "",
          email: "",
          phone: "",
          status: "",
          source: "",
          budget: "",
          priority: "",
          notes: "",
          tags: "",
          dpiitNumber: "",
          industryVertical: "",
          altPhone: "",
          linkedinUrl: "",
          website: "",
          companyUrl: "",
          address: "",
          city: "",
          state: "",
          zipcode: ""
        });
        setImportStep(1);
        setIsImportOpen(false);
      } else {
        toast.error(res.message || "Failed to persist imported leads in PostgreSQL database.");
      }
    } catch (err: any) {
      console.error("Lead import persistence error:", err);
      toast.error(err.message || "Network error while saving leads into PostgreSQL.");
    } finally {
      setImportLoading(false);
    }
  };

  // 6. EXPORT LEADS TO CSV
  const handleExportLeadsToCSV = () => {
    if (!can("lead.view")) {
      toast.error("You do not have permission to view leads.");
      return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Lead Name,Company Name,Email Address,Phone Number,Inbound Status,Inbound Source,Est Budget,Priority,Tags,Created Date,DPIIT Number,Industry Vertical,Alternate Contact Number,LinkedIn URL,Website\n";

    filteredLeads.forEach(l => {
      const row = [
        `"${l.name.replace(/"/g, '""')}"`,
        `"${l.company.replace(/"/g, '""')}"`,
        `"${l.email.replace(/"/g, '""')}"`,
        `"${(l.phone || '').replace(/"/g, '""')}"`,
        l.status,
        `"${l.source.replace(/"/g, '""')}"`,
        l.budget,
        l.priority,
        `"${l.tags.join(', ')}"`,
        new Date(l.createdAt).toLocaleDateString(),
        `"${(l.dpiitNumber || '').replace(/"/g, '""')}"`,
        `"${(l.industryVertical || '').replace(/"/g, '""')}"`,
        `"${(l.altPhone || '').replace(/"/g, '""')}"`,
        `"${(l.linkedinUrl || '').replace(/"/g, '""')}"`,
        `"${(l.website || '').replace(/"/g, '""')}"`
      ].join(",");
      csvContent += row + "\r\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Inbound_Marketing_Leads_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Database leads pool extracted successfully in standard CSV report.");
  };

  // Sample CSV generator for copy-pasting code templates
  const copySampleCSVToClipboard = () => {
    const sample = `Lead Name,Company Name,Email,Phone,Source,Budget,Priority,Notes,Tags\nJames Miller,Solar Labs Corp,james@solarlabs.io,+1 (555) 555-0199,Google Ads,12000,High,"Needs wholesale energy databases",Solar;Integration\nAlice Springs,Eco Friendly Packaging,alice@ecopack.co,,LinkedIn,4500,Low,"Self referred through eco banner",Packaging;LowBudget`;
    navigator.clipboard.writeText(sample);
    toast.success("Sample Excel/CSV spreadsheet format copied to clipboard!");
  };

  // Reusable template download function
  const downloadTemplate = (format: "xlsx" | "csv" = "xlsx") => {
    const headers = [
      "Lead Name",
      "Company Name",
      "Email",
      "Phone",
      "Alternate Phone",
      "Website",
      "Company URL",
      "LinkedIn URL",
      "Industry Vertical",
      "DPIIT Number",
      "Address",
      "City",
      "State",
      "Zipcode",
      "Source",
      "Budget",
      "Priority",
      "Notes"
    ];

    const data = [
      [
        "Rohan Sharma",
        "Vertex Tech Solutions",
        "rohan.sharma@vertextech.com",
        "+91 98765 43210",
        "+91 98765 43211",
        "https://vertextech.com",
        "https://company-vertextech.com",
        "https://linkedin.com/in/rohansharma-vertex",
        "SaaS",
        "DPIIT-78901",
        "123 Financial Row, Suite 500",
        "Mumbai",
        "MH",
        "400001",
        "Google Ads",
        50000,
        "High",
        "Looking for customized enterprise CRM cloud integration service."
      ],
      [
        "Sarah Jenkins",
        "Apex Healthcare Ltd",
        "s.jenkins@apexhealth.co.uk",
        "+44 7911 123456",
        "",
        "https://product.apexhealth.co.uk",
        "https://company.apexhealth.co.uk",
        "https://linkedin.com/company/apex-healthcare",
        "Healthcare",
        "",
        "45 Park Lane",
        "London",
        "ENG",
        "W1K 1PR",
        "LinkedIn",
        120000,
        "Urgent",
        "Requires security compliance audit checklist and multi-user portal access."
      ],
      [
        "Amir Patel",
        "Innova Fin Solutions",
        "amir@innovafin.in",
        "+91 81234 56789",
        "+91 81234 98765",
        "https://innovafin.in/product",
        "https://innovafin.in",
        "https://linkedin.com/in/amirpatel-innova",
        "FinTech",
        "DPIIT-12345",
        "10th Main, Indiranagar",
        "Bengaluru",
        "KA",
        "560038",
        "Website Inquiry",
        25000,
        "Medium",
        "Interested in automated pre-sales qualification funnel."
      ]
    ];

    if (format === "xlsx") {
      try {
        // Generate REAL Excel workbook dynamically in the browser
        const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Leads Import Template");
        
        // Write standard workbook binaries to avoid carriage transmission corruptions
        const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
        const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", "TPD_CRM-leads-template.xlsx");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        toast.success("Leads Excel template downloaded successfully.");
      } catch (err: any) {
        console.error("XLSX export failed", err);
        toast.error("Excel generation failed, downloading CSV fallback instead.");
        downloadTemplate("csv");
      }
    } else {
      // Dynamic clean CSV generation client-side to ensure zero corruption
      try {
        const formatCell = (val: any) => {
          if (val === null || val === undefined) return '""';
          const str = String(val);
          if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        };
        const lines = [headers.map(formatCell).join(",")];
        for (const row of data) {
          lines.push(row.map(formatCell).join(","));
        }
        const csvContent = "\uFEFF" + lines.join("\n"); // Include BOM for proper UTF-8 handling in Excel
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", "TPD_CRM-leads-template.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        toast.success("Leads CSV template downloaded successfully.");
      } catch (err) {
        toast.error("Failed to generate CSV template.");
      }
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-24">
      
      {/* View Header with Top buttons alignment */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-3">
            <Target className="h-7 w-7 text-indigo-600 animate-pulse" />
            <span>Leads Management</span>
          </h1>
        </div>
        
        {/* Core Top Action buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {can("lead.create") && (
            <Button 
              onClick={() => setIsAddOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-11 px-5 rounded-xl shadow-md gap-1.5 transition-all text-xs"
            >
              <Plus className="h-4 w-4" />
              <span>Add Single Lead</span>
            </Button>
          )}

          {can("lead.create") && (
            <Button 
              onClick={() => { setImportStep(1); setIsImportOpen(true); }}
              variant="outline"
              className="border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800/50 font-bold h-11 px-4 rounded-xl shadow-sm gap-1.5 transition-all hover:bg-slate-50 text-xs"
            >
              <UploadCloud className="h-4 w-4 text-slate-400" />
              <span>Bulk Upload Leads</span>
            </Button>
          )}

          {can("lead.view") && (
            <Button 
              onClick={handleExportLeadsToCSV}
              variant="outline"
              className="border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800/50 font-bold h-11 px-4 rounded-xl shadow-sm gap-1.5 transition-all hover:bg-slate-50 text-xs"
              title="Export visible leads to CSV Spreadsheet report"
            >
              <Download className="h-4 w-4 text-slate-400" />
              <span>Export Leads</span>
            </Button>
          )}
        </div>
      </div>

      {/* COMPREHENSIVE STATUS METRICS STATS HUD */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#1E1A1D] p-4 flex items-center gap-3.5 shadow-sm">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center border border-slate-100 dark:border-slate-700 text-slate-600">
            <Users className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1 shadow-soft">Total Leads Group</p>
            <p className="text-xl font-bold font-mono text-slate-800 dark:text-white leading-none truncate">{stats.totalLeads}</p>
          </div>
        </Card>

        <Card className="border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#1E1A1D] p-4 flex items-center gap-3.5 shadow-sm">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-orange-50 dark:bg-orange-600/10 flex items-center justify-center border border-orange-100 dark:border-orange-600/20 text-orange-600">
            <Target className="h-5 w-5 animate-pulse" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">New Triaged</p>
            <p className="text-xl font-bold font-mono text-slate-800 dark:text-white leading-none truncate">{stats.newLeads}</p>
          </div>
        </Card>

        <Card className="border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#1E1A1D] p-4 flex items-center gap-3.5 shadow-sm">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-600/10 flex items-center justify-center border border-blue-100 dark:border-blue-600/20 text-blue-600">
            <Clock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Qualified Pool</p>
            <p className="text-xl font-bold font-mono text-slate-800 dark:text-white leading-none truncate">{stats.qualifiedLeads}</p>
          </div>
        </Card>

        <Card className="border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#1E1A1D] p-4 flex items-center gap-3.5 shadow-sm">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-600/10 flex items-center justify-center border border-emerald-100 dark:border-emerald-600/20 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Converted Opps</p>
            <p className="text-xl font-bold font-mono text-slate-800 dark:text-white leading-none truncate">{stats.convertedLeads}</p>
          </div>
        </Card>

        <Card className="border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#1E1A1D] p-4 flex items-center gap-3.5 shadow-sm col-span-2 lg:col-span-1">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-violet-50 dark:bg-violet-600/10 flex items-center justify-center border border-violet-100 dark:border-violet-600/20 text-violet-600">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Conversion Rate</p>
            <p className="text-xl font-bold font-mono text-slate-800 dark:text-white leading-none truncate">{stats.winRate.toFixed(1)}%</p>
          </div>
        </Card>
      </div>

      {/* FILTER TOOLBAR PANEL */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          {/* Search Bar (50% width on md/desktop screens) */}
          <div className="relative group w-full md:w-[50%]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
            <Input 
              type="text"
              placeholder="Search by contact identity, company organization, email address, custom tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10.5 h-11 border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b171a] rounded-xl shadow-soft text-sm w-full font-medium"
            />
          </div>

          {/* Controls container (Filters, Columns, Clear) */}
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto md:justify-end">
            {/* Filters Button */}
            <Button 
              type="button"
              variant="outline" 
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                "h-11 px-4 rounded-xl border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800/50 font-bold gap-2 transition-all hover:bg-slate-50 text-xs",
                showFilters && "bg-blue-50 dark:bg-blue-600/10 border-blue-200 text-blue-600"
              )}
            >
              <Filter className="h-4 w-4" />
              <span>Filters</span>
            </Button>

            {/* Columns Visibility Dropdown */}
            <ColumnVisibilityDropdown 
              columns={LEAD_COLUMNS}
              visibleColumns={visibleColumns}
              onChange={setVisibleColumns}
              persistenceKey="marketing_leads_column_visibility_v3"
              showLabel={true}
            />

            {/* Dedicated Clear Button */}
            <Button 
              type="button"
              variant="outline" 
              onClick={() => {
                setSearch("");
                setFilterSource("all");
                setFilterStatus("all");
                setFilterPriority("all");
                setFilterAssigned("all");
                setFilterCity("");
                setFilterState("");
                setPage(1);
              }}
              className="h-11 px-4 rounded-xl border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800/50 font-bold gap-2 transition-all hover:bg-slate-50 text-xs hover:text-red-500 hover:border-red-200 dark:hover:border-red-950/40"
            >
              <X className="h-4 w-4" />
              <span>Clear</span>
            </Button>
          </div>
        </div>

        {/* Expandable Filters Panel - Show only if showFilters is true */}
        {showFilters && (
          <Card className="p-6 border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-white/[0.02] rounded-2xl shadow-inner animate-in slide-in-from-top-4 duration-300">
            <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-6">
              
              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Intake Status</Label>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="h-10 border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b171a] rounded-xl text-xs">
                    <SelectValue placeholder="All Statuses">{getStatusLabel(filterStatus)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="NEW">NEW</SelectItem>
                    <SelectItem value="CONTACTED">CONTACTED</SelectItem>
                    <SelectItem value="QUALIFIED">QUALIFIED</SelectItem>
                    <SelectItem value="FOLLOW-UP">FOLLOW-UP</SelectItem>
                    <SelectItem value="NOT INTERESTED">NOT INTERESTED</SelectItem>
                    <SelectItem value="CONVERTED">CONVERTED</SelectItem>
                    <SelectItem value="LOST">LOST</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Campaign Channel</Label>
                <Select value={filterSource} onValueChange={setFilterSource}>
                  <SelectTrigger className="h-10 border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b171a] rounded-xl text-xs">
                    <SelectValue placeholder="All Channels">{getSourceLabel(filterSource)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Channels</SelectItem>
                    <SelectItem value="Google Ads">Google Ads</SelectItem>
                    <SelectItem value="LinkedIn">LinkedIn</SelectItem>
                    <SelectItem value="Website Inquiry">Website Inquiry</SelectItem>
                    <SelectItem value="Trade Show">Trade Show</SelectItem>
                    <SelectItem value="Cold Outreach">Cold Outreach</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Core Priority</Label>
                <Select value={filterPriority} onValueChange={setFilterPriority}>
                  <SelectTrigger className="h-10 border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b171a] rounded-xl text-xs">
                    <SelectValue placeholder="All Priorities">{getPriorityLabel(filterPriority)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Priorities</SelectItem>
                    <SelectItem value="Low">Low</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                    <SelectItem value="Urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Assigned Sales Agent</Label>
                <Select value={filterAssigned} onValueChange={setFilterAssigned}>
                  <SelectTrigger className="h-10 border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b171a] rounded-xl text-xs">
                    <SelectValue placeholder="All Agents">{getAgentLabel(filterAssigned)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Agents</SelectItem>
                    {activeUsers.map(u => (
                      <SelectItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">City</Label>
                <Input
                  type="text"
                  placeholder="Search city..."
                  value={filterCity}
                  onChange={(e) => setFilterCity(e.target.value)}
                  className="h-10 border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b171a] rounded-xl text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">State</Label>
                <Input
                  type="text"
                  placeholder="Search state..."
                  value={filterState}
                  onChange={(e) => setFilterState(e.target.value)}
                  className="h-10 border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b171a] rounded-xl text-xs"
                />
              </div>

            </div>
          </Card>
        )}
      </div>

      {/* CORE LEADS WORKFLOW DATATABLE */}
      <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1e1c1f] rounded-2xl overflow-hidden shadow-soft">
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 dark:bg-white/[0.01] text-[9.5px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                <th className="px-6 py-4.5 w-12 text-center">
                  <HeaderCheckbox 
                    checked={paginatedLeads.length > 0 && paginatedLeads.every(l => selectedLeadIds.includes(l.id))}
                    indeterminate={paginatedLeads.some(l => selectedLeadIds.includes(l.id)) && !paginatedLeads.every(l => selectedLeadIds.includes(l.id))}
                    onChange={toggleSelectAll}
                  />
                </th>
                {visibleColumns.name && <th className="px-6 py-4.5 whitespace-nowrap">Name</th>}
                {visibleColumns.company && <th className="px-6 py-4.5 whitespace-nowrap">Company Name</th>}
                {visibleColumns.email && <th className="px-6 py-4.5 whitespace-nowrap">Email</th>}
                {visibleColumns.phone && <th className="px-6 py-4.5 whitespace-nowrap">Phone</th>}
                {visibleColumns.altPhone && <th className="px-6 py-4.5 whitespace-nowrap">Alternative Number</th>}
                {visibleColumns.status && <th className="px-6 py-4.5 whitespace-nowrap">Status</th>}
                {visibleColumns.source && <th className="px-6 py-4.5 whitespace-nowrap">Channel</th>}
                {visibleColumns.budget && <th className="px-6 py-4.5 whitespace-nowrap">Budget</th>}
                {visibleColumns.priority && <th className="px-6 py-4.5 whitespace-nowrap">Priority</th>}
                {visibleColumns.assigned && <th className="px-6 py-4.5 whitespace-nowrap">Assigned</th>}
                {visibleColumns.createdAt && <th className="px-6 py-4.5 whitespace-nowrap">Created</th>}
                {visibleColumns.website && <th className="px-6 py-4.5 whitespace-nowrap">Website</th>}
                {visibleColumns.companyUrl && <th className="px-6 py-4.5 whitespace-nowrap">Company URL</th>}
                {visibleColumns.address && <th className="px-6 py-4.5 whitespace-nowrap">Address</th>}
                {visibleColumns.city && <th className="px-6 py-4.5 whitespace-nowrap">City</th>}
                {visibleColumns.state && <th className="px-6 py-4.5 whitespace-nowrap">State</th>}
                {visibleColumns.zipcode && <th className="px-6 py-4.5 whitespace-nowrap">Zipcode</th>}
                {visibleColumns.notes && <th className="px-6 py-4.5 whitespace-nowrap">Notes</th>}
                {visibleColumns.actions && <th className="px-6 py-4.5 text-right font-sans whitespace-nowrap">More</th>}
              </tr>
            </thead>
            <tbody>
              {paginatedLeads.length === 0 ? (
                <tr>
                  <td colSpan={Object.values(visibleColumns).filter(Boolean).length + 1} className="text-center py-20 text-slate-400">
                    <div className="flex flex-col items-center gap-3">
                      <AlertCircle className="h-9 w-9 text-slate-300 dark:text-white/10" />
                      <p className="font-bold text-sm text-slate-600 dark:text-slate-300">No raw pre-sales leads found</p>
                      <p className="text-xs max-w-sm text-center text-slate-400">
                        Capture a manual inbound lead above, ingest via the Excel/CSV bulk import wizard, or relax database filters.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedLeads.map((lead) => {
                  // Duplicate warning check
                  const hasEmailDup = leads.filter(l => l.id !== lead.id && l.email.toLowerCase() === lead.email.toLowerCase()).length > 0;
                  const hasPhoneDup = lead.phone && leads.filter(l => l.id !== lead.id && l.phone === lead.phone).length > 0;

                  return (
                    <tr 
                      key={lead.id} 
                      className={cn(
                        "border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-white/[0.02] cursor-pointer transition-all group",
                        selectedLeadIds.includes(lead.id) && "bg-blue-50/30 dark:bg-blue-900/10"
                      )}
                      onClick={() => { setSelectedLead(lead); setIsDetailOpen(true); }}
                    >
                      <td className="px-6 py-4.5 text-center w-12" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedLeadIds.includes(lead.id)}
                          onChange={(e) => toggleSelectLead(lead.id, e as any)}
                          className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 h-4 w-4 bg-white dark:bg-[#1b171a] cursor-pointer"
                        />
                      </td>
                      
                      {/* Name column */}
                      {visibleColumns.name && (
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 transition-colors leading-tight whitespace-nowrap">
                                {lead.name}
                              </span>
                              {lead.tags?.slice(0, 2).map(tag => (
                                <span key={tag} className="text-[9px] font-bold tracking-tight px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                  {tag}
                                </span>
                              ))}
                              {(lead.notes || (lead.notesList && lead.notesList.length > 0) || (lead.activities && lead.activities.some((a: any) => a.type === 'NOTE_ADDED' || a.type === 'FOLLOW_UP'))) && (
                                <button 
                                  type="button"
                                  title={`${lead.notesList?.length || (lead.notes ? 1 : 0)} Note(s) Available - Click to open drawer`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedLead(lead);
                                    setIsDetailOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20 text-[10px] font-bold hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-colors shrink-0"
                                >
                                  <MessageSquare className="h-3 w-3 shrink-0" />
                                  <span>{lead.notesList?.length || (lead.notes ? 1 : 0)}</span>
                                </button>
                              )}

                              {/* Follow-Up Indicator button */}
                              {lead.activeFollowUp && (
                                <button
                                  type="button"
                                  title={
                                    lead.activeFollowUp.dynamicStatus === 'OVERDUE'
                                      ? `Overdue Follow-Up: ${lead.activeFollowUp.title} (${new Date(lead.activeFollowUp.scheduledAt).toLocaleString()})`
                                      : lead.activeFollowUp.dynamicStatus === 'DUE_TODAY'
                                      ? `Due Today: ${lead.activeFollowUp.title} (${new Date(lead.activeFollowUp.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
                                      : lead.activeFollowUp.dynamicStatus === 'COMPLETED'
                                      ? `Follow-Up Completed: ${lead.activeFollowUp.title}`
                                      : `Next Follow-Up Scheduled: ${lead.activeFollowUp.title} (${new Date(lead.activeFollowUp.scheduledAt).toLocaleString()})`
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedLead(lead);
                                    setIsDetailOpen(true);
                                  }}
                                  className={cn(
                                    "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold transition-colors shrink-0 border",
                                    lead.activeFollowUp.dynamicStatus === 'OVERDUE'
                                      ? "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800"
                                      : lead.activeFollowUp.dynamicStatus === 'DUE_TODAY'
                                      ? "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                                      : lead.activeFollowUp.dynamicStatus === 'COMPLETED'
                                      ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                                      : "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                                  )}
                                >
                                  <CalendarClock className="h-3 w-3 shrink-0" />
                                  <span>
                                    {lead.activeFollowUp.dynamicStatus === 'OVERDUE' ? 'Overdue' :
                                     lead.activeFollowUp.dynamicStatus === 'DUE_TODAY' ? 'Due Today' :
                                     lead.activeFollowUp.dynamicStatus === 'COMPLETED' ? 'Completed' : 'Follow-Up'}
                                  </span>
                                </button>
                              )}
                            </div>
                            {(hasEmailDup || hasPhoneDup) && (
                              <span className="flex items-center gap-1 text-[9px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 px-1.5 py-0.5 rounded-md mt-1 w-max">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                Duplicate detected
                              </span>
                            )}
                          </div>
                        </td>
                      )}

                      {/* Company Name column */}
                      {visibleColumns.company && (
                        <td className="px-6 py-4 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {lead.company}
                        </td>
                      )}

                      {/* Email column */}
                      {visibleColumns.email && (
                        <td className="px-6 py-4 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap select-all">
                          <span className={hasEmailDup ? "text-amber-500 font-bold decoration-dotted underline" : ""}>{lead.email}</span>
                        </td>
                      )}

                      {/* Phone column */}
                      {visibleColumns.phone && (
                        <td className="px-6 py-4 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap font-mono select-all">
                          {lead.phone ? (
                            <span className={hasPhoneDup ? "text-amber-500 font-bold decoration-dotted underline" : ""}>{lead.phone}</span>
                          ) : (
                            <span className="text-slate-400 italic">—</span>
                          )}
                        </td>
                      )}

                      {/* Alternative Number column */}
                      {visibleColumns.altPhone && (
                        <td className="px-6 py-4 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap font-mono select-all">
                          {lead.altPhone || <span className="text-slate-400 italic">—</span>}
                        </td>
                      )}

                      {/* Status Column */}
                      {visibleColumns.status && (
                        <td className="px-6 py-4">
                          <span className={`text-[10px] font-extrabold font-mono px-2.5 py-1 rounded-full ${
                            lead.status === "NEW" ? "bg-orange-50 dark:bg-orange-500/10 text-orange-600 border border-orange-100 dark:border-orange-500/20" :
                            lead.status === "CONTACTED" ? "bg-sky-50 dark:bg-sky-500/10 text-sky-600 border border-sky-100 dark:border-sky-500/20" :
                            lead.status === "QUALIFIED" ? "bg-amber-100 dark:bg-amber-500/10 text-amber-700 border border-amber-200" :
                            lead.status === "FOLLOW-UP" ? "bg-violet-50 dark:bg-violet-500/10 text-violet-600 border border-violet-100 dark:border-violet-500/20" :
                            lead.status === "CONVERTED" ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 border border-emerald-100 dark:border-emerald-500/20" :
                            "bg-slate-100 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 border border-slate-200/50"
                          }`}>
                            {lead.status}
                          </span>
                        </td>
                      )}

                      {/* Source column */}
                      {visibleColumns.source && (
                        <td className="px-6 py-4">
                          <span className="text-xs font-semibold px-2 py-0.5 bg-slate-100 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300">
                            {lead.source}
                          </span>
                        </td>
                      )}

                      {/* Budget Column */}
                      {visibleColumns.budget && (
                        <td className="px-6 py-4">
                          <span className="text-sm font-bold font-mono text-slate-800 dark:text-slate-100">
                            ${(lead.budget || 0).toLocaleString()}
                          </span>
                        </td>
                      )}

                      {/* Priority Column */}
                      {visibleColumns.priority && (
                        <td className="px-6 py-4">
                          <span className={`text-xs font-bold ${
                            lead.priority === "Urgent" ? "text-red-500" :
                            lead.priority === "High" ? "text-amber-500" :
                            lead.priority === "Medium" ? "text-blue-500" :
                            "text-slate-400"
                          }`}>
                            ● {lead.priority}
                          </span>
                        </td>
                      )}

                      {/* Assigned Advisor */}
                      {visibleColumns.assigned && (
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5">
                            <div className="h-6 w-6 rounded-full bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center text-[10px] font-bold text-slate-500 border border-slate-200/50">
                              {lead.assignedUserName ? lead.assignedUserName[0] : <User className="h-3 w-3" />}
                            </div>
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {lead.assignedUserName || <span className="text-slate-400 italic font-medium">Unassigned</span>}
                            </span>
                          </div>
                        </td>
                      )}

                      {/* Created date / timeline indicator */}
                      {visibleColumns.createdAt && (
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-medium font-mono text-slate-500 dark:text-slate-400">
                              {new Date(lead.createdAt).toLocaleDateString()}
                            </span>
                            <span className="text-[10px] text-slate-400 italic">
                              Activity: {new Date(lead.lastActivityAt || lead.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </td>
                      )}

                      {/* Website Column */}
                      {visibleColumns.website && (
                        <td className="px-6 py-4 text-xs select-all whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {lead.website ? (
                            <a href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                              {lead.website}
                            </a>
                          ) : (
                            <span className="text-slate-400 italic">—</span>
                          )}
                        </td>
                      )}

                      {/* Company URL Column */}
                      {visibleColumns.companyUrl && (
                        <td className="px-6 py-4 text-xs select-all whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {lead.companyUrl ? (
                            <a href={lead.companyUrl.startsWith('http') ? lead.companyUrl : `https://${lead.companyUrl}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                              {lead.companyUrl}
                            </a>
                          ) : (
                            <span className="text-slate-400 italic">—</span>
                          )}
                        </td>
                      )}

                      {/* Address Column */}
                      {visibleColumns.address && (
                        <td className="px-6 py-4 text-xs text-[#524451] dark:text-slate-400 max-w-[200px] truncate" title={lead.address}>
                          {lead.address ? (
                            lead.address.length > 40 ? `${lead.address.substring(0, 40)}...` : lead.address
                          ) : (
                            <span className="text-slate-400 italic">—</span>
                          )}
                        </td>
                      )}

                      {/* City Column */}
                      {visibleColumns.city && (
                        <td className="px-6 py-4 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {lead.city || <span className="text-slate-400 italic">—</span>}
                        </td>
                      )}

                      {/* State Column */}
                      {visibleColumns.state && (
                        <td className="px-6 py-4 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {lead.state || <span className="text-slate-400 italic">—</span>}
                        </td>
                      )}

                      {/* Zipcode Column */}
                      {visibleColumns.zipcode && (
                        <td className="px-6 py-4 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap font-mono">
                          {lead.zipcode || <span className="text-slate-400 italic">—</span>}
                        </td>
                      )}

                      {/* Notes Column */}
                      {visibleColumns.notes && (
                        <td className="px-6 py-4 text-xs text-[#524451] dark:text-slate-400 max-w-[200px] truncate" title={lead.notes}>
                          {lead.notes ? (
                            lead.notes.length > 50 ? `${lead.notes.substring(0, 50)}...` : lead.notes
                          ) : (
                            <span className="text-slate-400 italic">—</span>
                          )}
                        </td>
                      )}

                      {/* Explicit Action Options with click stop propagation */}
                      {visibleColumns.actions && (
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                            
                            {lead.status !== "CONVERTED" && can("lead.convert") && (
                              <Button
                                onClick={() => handleInitiateConversion(lead)}
                                size="sm"
                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-8 px-2.5 rounded-lg text-[10px] gap-1 shadow-md hover:scale-[1.02] active:scale-95"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Convert Opportunity</span>
                              </Button>
                            )}

                            <Button
                              variant="ghost" 
                              size="icon"
                              onClick={() => { setSelectedLead(lead); setIsDetailOpen(true); }}
                              className="h-8 w-8 text-slate-400 hover:text-blue-600 rounded-lg"
                              title="Open Detail Card & Audit timeline"
                            >
                              <FileText className="h-3.5 w-3.5" />
                            </Button>

                            <Button
                              variant="ghost" 
                              size="icon"
                              onClick={() => { handleEditLeadClick(lead); }}
                              className="h-8 w-8 text-slate-400 hover:text-amber-500 rounded-lg"
                              title="Edit Pre-Sales Lead Record"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>

                            {can("lead.delete") && (
                              <Button
                                variant="ghost" 
                                size="icon"
                                onClick={() => handleDeleteLeadClick(lead.id)}
                                className="h-8 w-8 text-slate-400 hover:text-red-600 rounded-lg"
                                title="Delete Inbound Lead Record"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}

                          </div>
                        </td>
                      )}

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
        <DataPagination
          page={page}
          totalPages={totalPages}
          totalRecords={totalRecords}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </Card>

      {/* ====================================================
          MODAL: DIALOG ARCHITECTURE FOR SINGLE LEAD CREATION
         ==================================================== */}
      <AnimatePresence>
        {isAddOpen && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 md:p-4 z-50 overflow-hidden">
            <motion.div 
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white dark:bg-[#1A181C] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl max-h-[calc(100vh-1.5rem)] md:max-h-[85vh] flex flex-col overflow-hidden my-auto"
            >
              <div className="flex items-center justify-between bg-slate-50/50 dark:bg-white/[0.02] border-b border-slate-100 dark:border-slate-800 px-6 py-4.5 shrink-0">
                <div className="flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400">
                  <Target className="h-5 w-5" />
                  <h3 className="font-extrabold text-lg text-slate-800 dark:text-slate-100 font-sans tracking-tight">Capture Pre-Sales Lead</h3>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsAddOpen(false)} className="rounded-full h-8 w-8">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <form onSubmit={handleSingleLeadSubmit} className="flex-1 flex flex-col overflow-hidden">
                <div className="p-6 md:p-8 space-y-6 flex-1 overflow-y-auto">
                  
                  {/* SECTION 1: COMPANY & CONTACT */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">1. Company & Contact Profile</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      
                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-name" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Contact Name *</Label>
                        <Input
                          id="lead-name"
                          required
                          placeholder="Alex Patel"
                          value={newLead.name}
                          onChange={(e) => setNewLead({ ...newLead, name: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-company" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Company Name *</Label>
                        <Input
                          id="lead-company"
                          required
                          placeholder="Future Innovations LLC"
                          value={newLead.company}
                          onChange={(e) => setNewLead({ ...newLead, company: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-email" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Email Address *</Label>
                        <Input
                          id="lead-email"
                          required
                          type="email"
                          placeholder="contact@brand.com"
                          value={newLead.email}
                          onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-phone" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Phone Number</Label>
                        <Input
                          id="lead-phone"
                          placeholder="+1 (555) 789-0123"
                          value={newLead.phone}
                          onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-altphone" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Alternate Phone</Label>
                        <Input
                          id="lead-altphone"
                          placeholder="+1 (555) 987-6543"
                          value={newLead.altPhone}
                          onChange={(e) => setNewLead({ ...newLead, altPhone: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-linkedin" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">LinkedIn URL</Label>
                        <Input
                          id="lead-linkedin"
                          placeholder="linkedin.com/in/username"
                          value={newLead.linkedinUrl}
                          onChange={(e) => setNewLead({ ...newLead, linkedinUrl: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                    </div>
                  </div>

                  {/* SECTION 2: BUSINESS DETAILS */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">2. Business Details</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      
                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-company-url" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Company URL</Label>
                        <Input
                          id="lead-company-url"
                          placeholder="https://company.example.com"
                          value={newLead.companyUrl}
                          onChange={(e) => setNewLead({ ...newLead, companyUrl: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-website" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Website URL</Label>
                        <Input
                          id="lead-website"
                          placeholder="https://product.example.com"
                          value={newLead.website}
                          onChange={(e) => setNewLead({ ...newLead, website: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-vertical" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Industry Vertical</Label>
                        <Input
                          id="lead-vertical"
                          placeholder="SaaS / FinTech / Healthcare"
                          value={newLead.industryVertical}
                          onChange={(e) => setNewLead({ ...newLead, industryVertical: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-dpiit" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">DPIIT Number</Label>
                        <Input
                          id="lead-dpiit"
                          placeholder="DPIIT-12345"
                          value={newLead.dpiitNumber}
                          onChange={(e) => setNewLead({ ...newLead, dpiitNumber: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                    </div>
                  </div>

                  {/* SECTION 3: LOCATION INFORMATION */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">3. Location Information</h4>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      
                      <div className="grid gap-1.5 md:col-span-2">
                        <Label htmlFor="lead-address" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Business Address</Label>
                        <Input
                          id="lead-address"
                          placeholder="123 Financial Row, Suite 500"
                          value={newLead.address}
                          onChange={(e) => setNewLead({ ...newLead, address: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-city" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">City</Label>
                        <Input
                          id="lead-city"
                          placeholder="Raipur"
                          value={newLead.city}
                          onChange={(e) => setNewLead({ ...newLead, city: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="lead-state" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">State</Label>
                            <Input
                              id="lead-state"
                              placeholder="CG"
                              value={newLead.state}
                              onChange={(e) => setNewLead({ ...newLead, state: e.target.value })}
                              className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="lead-zipcode" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Zip</Label>
                            <Input
                              id="lead-zipcode"
                              placeholder="492001"
                              value={newLead.zipcode}
                              onChange={(e) => setNewLead({ ...newLead, zipcode: e.target.value })}
                              className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                            />
                          </div>
                        </div>
                      </div>

                    </div>
                  </div>

                  {/* SECTION 4: LEAD CLASSIFICATION */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">4. Lead Classification</h4>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      
                      <div className="grid gap-1.5">
                        <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Intake Channel</Label>
                        <Select value={newLead.source} onValueChange={(val) => setNewLead({ ...newLead, source: val })}>
                          <SelectTrigger className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]">
                            <SelectValue placeholder="Channel" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Google Ads">Google Ads</SelectItem>
                            <SelectItem value="LinkedIn">LinkedIn</SelectItem>
                            <SelectItem value="Website Inquiry">Website Inquiry</SelectItem>
                            <SelectItem value="Trade Show">Trade Show</SelectItem>
                            <SelectItem value="Cold Outreach">Cold Outreach</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-budget" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Budget ($)</Label>
                        <Input
                          id="lead-budget"
                          type="number"
                          placeholder="0.00"
                          value={newLead.budget}
                          onChange={(e) => setNewLead({ ...newLead, budget: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Priority Rating</Label>
                        <Select value={newLead.priority} onValueChange={(val: any) => setNewLead({ ...newLead, priority: val })}>
                          <SelectTrigger className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]">
                            <SelectValue placeholder="Priority" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Low">Low</SelectItem>
                            <SelectItem value="Medium">Medium</SelectItem>
                            <SelectItem value="High">High</SelectItem>
                            <SelectItem value="Urgent">Urgent</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="lead-tags-input" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Tag Group (comma list)</Label>
                        <Input
                          id="lead-tags-input"
                          placeholder="Cloud, SaaS, UrgentContact"
                          value={newLead.tags}
                          onChange={(e) => setNewLead({ ...newLead, tags: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                    </div>
                  </div>

                  {/* SECTION 5: INTERNAL NOTES */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">5. Internal Notes</h4>
                    <div className="grid gap-1.5">
                      <Label htmlFor="lead-notes" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Inbound Requirements / Client Remarks</Label>
                      <Textarea
                        id="lead-notes"
                        placeholder="Add system details, requirements or initial outreach responses here..."
                        value={newLead.notes}
                        onChange={(e) => setNewLead({ ...newLead, notes: e.target.value })}
                        className="rounded-xl min-h-[100px] border-slate-200 bg-white dark:bg-[#1A181C] text-xs"
                      />
                    </div>
                  </div>

                </div>

                <div className="flex justify-end gap-3 px-6 py-4 bg-slate-50 dark:bg-white/[0.01] border-t border-slate-100 dark:border-slate-800 shrink-0">
                  <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)} className="rounded-xl">
                    Discard
                  </Button>
                  <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl px-6">
                    Capture Lead
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ====================================================
          MODAL: DIALOG ARCHITECTURE FOR SINGLE LEAD EDITING
         ==================================================== */}
      <AnimatePresence>
        {isEditOpen && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 md:p-4 z-50 overflow-hidden">
            <motion.div 
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white dark:bg-[#1A181C] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl max-h-[calc(100vh-1.5rem)] md:max-h-[85vh] flex flex-col overflow-hidden my-auto"
            >
              <div className="flex items-center justify-between bg-slate-50/50 dark:bg-white/[0.02] border-b border-slate-100 dark:border-slate-800 px-6 py-4.5 shrink-0">
                <div className="flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400">
                  <Edit className="h-5 w-5" />
                  <h3 className="font-extrabold text-lg text-slate-800 dark:text-slate-100 font-sans tracking-tight">Edit Pre-Sales Lead</h3>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsEditOpen(false)} className="rounded-full h-8 w-8">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <form onSubmit={handleEditLeadSubmit} className="flex-1 flex flex-col overflow-hidden">
                <div className="p-6 md:p-8 space-y-6 flex-1 overflow-y-auto">
                  
                  {/* SECTION 1: COMPANY & CONTACT */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">1. Company & Contact Profile</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      
                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-name" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Contact Name *</Label>
                        <Input
                          id="edit-lead-name"
                          required
                          placeholder="Alex Patel"
                          value={editForm.name}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-company" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Company Name *</Label>
                        <Input
                          id="edit-lead-company"
                          required
                          placeholder="Future Innovations LLC"
                          value={editForm.company}
                          onChange={(e) => setEditForm({ ...editForm, company: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-email" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Email Address *</Label>
                        <Input
                          id="edit-lead-email"
                          required
                          type="email"
                          placeholder="contact@brand.com"
                          value={editForm.email}
                          onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-phone" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Phone Number</Label>
                        <Input
                          id="edit-lead-phone"
                          placeholder="+1 (555) 789-0123"
                          value={editForm.phone}
                          onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-altphone" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Alternate Phone</Label>
                        <Input
                          id="edit-lead-altphone"
                          placeholder="+1 (555) 987-6543"
                          value={editForm.altPhone}
                          onChange={(e) => setEditForm({ ...editForm, altPhone: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-linkedin" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">LinkedIn URL</Label>
                        <Input
                          id="edit-lead-linkedin"
                          placeholder="linkedin.com/in/username"
                          value={editForm.linkedinUrl}
                          onChange={(e) => setEditForm({ ...editForm, linkedinUrl: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                    </div>
                  </div>

                  {/* SECTION 2: BUSINESS DETAILS */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">2. Business Details</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      
                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-company-url" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Company URL</Label>
                        <Input
                          id="edit-lead-company-url"
                          placeholder="https://company.example.com"
                          value={editForm.companyUrl}
                          onChange={(e) => setEditForm({ ...editForm, companyUrl: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-website" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Website URL</Label>
                        <Input
                          id="edit-lead-website"
                          placeholder="https://product.example.com"
                          value={editForm.website}
                          onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-vertical" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Industry Vertical</Label>
                        <Input
                          id="edit-lead-vertical"
                          placeholder="SaaS / FinTech / Healthcare"
                          value={editForm.industryVertical}
                          onChange={(e) => setEditForm({ ...editForm, industryVertical: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-dpiit" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">DPIIT Number</Label>
                        <Input
                          id="edit-lead-dpiit"
                          placeholder="DPIIT-12345"
                          value={editForm.dpiitNumber}
                          onChange={(e) => setEditForm({ ...editForm, dpiitNumber: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                    </div>
                  </div>

                  {/* SECTION 3: LOCATION INFORMATION */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">3. Location Information</h4>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      
                      <div className="grid gap-1.5 md:col-span-2">
                        <Label htmlFor="edit-lead-address" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Business Address</Label>
                        <Input
                          id="edit-lead-address"
                          placeholder="123 Financial Row, Suite 500"
                          value={editForm.address}
                          onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-city" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">City</Label>
                        <Input
                          id="edit-lead-city"
                          placeholder="Raipur"
                          value={editForm.city}
                          onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="edit-lead-state" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">State</Label>
                            <Input
                              id="edit-lead-state"
                              placeholder="CG"
                              value={editForm.state}
                              onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
                              className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="edit-lead-zipcode" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Zip</Label>
                            <Input
                              id="edit-lead-zipcode"
                              placeholder="492001"
                              value={editForm.zipcode}
                              onChange={(e) => setEditForm({ ...editForm, zipcode: e.target.value })}
                              className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                            />
                          </div>
                        </div>
                      </div>

                    </div>
                  </div>

                  {/* SECTION 4: LEAD CLASSIFICATION */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">4. Lead Classification</h4>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      
                      <div className="grid gap-1.5">
                        <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Intake Channel</Label>
                        <Select value={editForm.source} onValueChange={(val) => setEditForm({ ...editForm, source: val })}>
                          <SelectTrigger className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]">
                            <SelectValue placeholder="Channel" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Google Ads">Google Ads</SelectItem>
                            <SelectItem value="LinkedIn">LinkedIn</SelectItem>
                            <SelectItem value="Website Inquiry">Website Inquiry</SelectItem>
                            <SelectItem value="Trade Show">Trade Show</SelectItem>
                            <SelectItem value="Cold Outreach">Cold Outreach</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-budget" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Budget ($)</Label>
                        <Input
                          id="edit-lead-budget"
                          type="number"
                          placeholder="0.00"
                          value={editForm.budget}
                          onChange={(e) => setEditForm({ ...editForm, budget: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Priority Rating</Label>
                        <Select value={editForm.priority} onValueChange={(val: any) => setEditForm({ ...editForm, priority: val })}>
                          <SelectTrigger className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]">
                            <SelectValue placeholder="Priority" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Low">Low</SelectItem>
                            <SelectItem value="Medium">Medium</SelectItem>
                            <SelectItem value="High">High</SelectItem>
                            <SelectItem value="Urgent">Urgent</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-lead-tags-input" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Tag Group (comma list)</Label>
                        <Input
                          id="edit-lead-tags-input"
                          placeholder="Cloud, SaaS, UrgentContact"
                          value={editForm.tags}
                          onChange={(e) => setEditForm({ ...editForm, tags: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                    </div>
                  </div>

                  {/* SECTION 5: INTERNAL NOTES */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">5. Internal Notes</h4>
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-lead-notes" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Inbound Requirements / Client Remarks</Label>
                      <Textarea
                        id="edit-lead-notes"
                        placeholder="Add system details, requirements or initial outreach responses here..."
                        value={editForm.notes}
                        onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                        className="rounded-xl min-h-[100px] border-slate-200 bg-white dark:bg-[#1A181C] text-xs"
                      />
                    </div>
                  </div>

                </div>

                <div className="flex justify-end gap-3 px-6 py-4 bg-slate-50 dark:bg-white/[0.01] border-t border-slate-100 dark:border-slate-800 shrink-0">
                  <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)} className="rounded-xl">
                    Discard
                  </Button>
                  <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl px-6">
                    Save Changes
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ====================================================
          WIZARD: MULTI-STEP EXCEL/CSV LEADS BULK IMPORT WIZARD
         ==================================================== */}
      <AnimatePresence>
        {isImportOpen && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 md:p-4 z-50 overflow-hidden">
            <motion.div 
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white dark:bg-[#1A181C] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[calc(100vh-1.5rem)] md:max-h-[85vh] flex flex-col overflow-hidden my-auto"
            >
              <div className="bg-slate-900 border-b border-slate-800 text-white p-4 md:py-4.5 md:px-5 shrink-0">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2.5">
                    <FileSpreadsheet className="h-5 w-5 text-indigo-400" />
                    <div>
                      <h3 className="font-bold text-base md:text-lg leading-tight">CRM Leads Import Wizard</h3>
                      <p className="text-[11px] text-slate-400">Step {importStep} of 4: Ingest and configure raw spreadsheet files</p>
                    </div>
                  </div>
                  <Button variant="ghost" onClick={() => setIsImportOpen(false)} className="rounded-full text-slate-400 hover:text-white h-8 w-8 p-0">
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {/* Wizard step progress badges layout */}
                <div className="grid grid-cols-4 gap-2 mt-4">
                  {[
                    { number: 1, label: "Ingest CSV Spreadsheet" },
                    { number: 2, label: "Map Column Fields" },
                    { number: 3, label: "Conflict & Duplicate Checks" },
                    { number: 4, label: "Registry Insertion" }
                  ].map(step => (
                    <div 
                      key={step.number} 
                      className={`h-1.5 rounded-full relative ${
                        importStep >= step.number ? "bg-indigo-500" : "bg-slate-700"
                      }`}
                      title={step.label}
                    >
                      <span className="hidden md:inline absolute left-0 -bottom-4.5 text-[9px] font-bold text-slate-400 whitespace-nowrap">
                        {step.number}. {step.label.substring(0, 15)}...
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* STEP 1: UPLOAD AND RETEIVE TEXT FILE */}
              {importStep === 1 && (
                <div className="flex flex-col flex-1 overflow-hidden bg-white dark:bg-[#1a181c]">
                  <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-4">
                    
                    {/* Drag and Drop Container */}
                    <div 
                      onDragEnter={handleDrag}
                      onDragOver={handleDrag}
                      onDragLeave={handleDrag}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-xl p-6 md:p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2.5 ${
                        dragActive 
                          ? "border-indigo-500 bg-indigo-50/20" 
                          : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-white/20"
                      }`}
                    >
                      <input 
                        ref={fileInputRef}
                        type="file" 
                        accept=".csv,.txt"
                        onChange={handleFileInputChange}
                        className="hidden" 
                      />
                      <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center text-slate-500">
                        <UploadCloud className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs md:text-sm font-bold text-slate-700 dark:text-slate-200">Drag & Drop spreadsheet CSV here, or <span className="text-indigo-600">click to browse files</span></p>
                        <p className="text-[10px] text-slate-400 mt-1">Accepts raw standard comma-separated text sheets (.csv, .txt files)</p>
                      </div>
                    </div>

                    <div className="relative flex items-center justify-center my-1">
                      <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200 dark:border-slate-700" /></div>
                      <span className="relative bg-white dark:bg-[#1A181C] px-3 text-[10px] font-black uppercase text-slate-400">OR PASTE RAW TEXT SHEET DATA</span>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="paste-area" className="text-xs font-bold text-slate-500">Raw Comma Separated Plaintext Matrix</Label>
                      <Textarea 
                        id="paste-area"
                        value={rawTextCSV}
                        onChange={(e) => setRawTextCSV(e.target.value)}
                        placeholder="Lead Name,Company Name,Email,Phone,Source,Budget,Priority,Notes&#10;Arthur Pendragon,Camelot,king@camelot.org,1234567,Google Ads,150000,Urgent,Needs full-service suite ERP&#10;Gwen Stacy,Spider Labs,gwen@spiders.web,,LinkedIn,500,Low,Inbound inquiry only"
                        className="font-mono text-xs h-24 md:h-28 border-slate-200 dark:border-slate-700 select-all"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-slate-50 dark:bg-white/[0.01] p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 gap-3">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <Info className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                        <span>Want to check alignment? Play around with our pre-formatted file model blueprint.</span>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <Button 
                          type="button" 
                          size="sm" 
                          variant="outline" 
                          onClick={() => downloadTemplate("csv")}
                          className="text-[11px] rounded-lg h-8 font-bold bg-white text-slate-700 gap-1"
                        >
                          <Download className="h-3 w-3" />
                          <span>CSV Model</span>
                        </Button>
                        <Button 
                          type="button" 
                          size="sm" 
                          variant="outline" 
                          onClick={() => downloadTemplate("xlsx")}
                          className="text-[11px] rounded-lg h-8 font-bold bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/30 hover:bg-indigo-100/50 gap-1.5"
                        >
                          <Download className="h-4 w-4" />
                          <span>Copy Template Model</span>
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 p-4 bg-slate-50/50 dark:bg-white/[0.02] border-t border-slate-100 dark:border-slate-800 shrink-0">
                    <Button variant="outline" onClick={() => setIsImportOpen(false)} className="rounded-xl h-9.5 text-xs font-bold">Cancel</Button>
                    <Button 
                      disabled={!rawTextCSV.trim()}
                      onClick={() => processCSVContent(rawTextCSV)}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl px-6 h-9.5 text-xs"
                    >
                      Parse Spreadsheet Rows
                    </Button>
                  </div>
                </div>
              )}

              {/* STEP 2: COLUMN MAPPINGS SELECTION */}
              {importStep === 2 && (
                <div className="flex flex-col flex-1 overflow-hidden bg-white dark:bg-[#1a181c]">
                  <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-4">
                    <div className="p-3 bg-indigo-50/50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 rounded-xl">
                      <p className="text-[11px] text-indigo-800 dark:text-indigo-400 font-semibold leading-relaxed">
                        We auto-detected your header columns. Map your spreadsheet's source columns to the system CRM target columns. Contact Name, Company, and Email are strictly mandatory.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {[
                        { key: "name", label: "Lead Contact Name *", color: "border-blue-300 dark:border-blue-900/40 bg-blue-50/10" },
                        { key: "company", label: "Company / Brand Name *", color: "border-blue-300 dark:border-blue-900/40 bg-blue-50/10" },
                        { key: "email", label: "Primary Email Address *", color: "border-blue-300 dark:border-blue-900/40 bg-blue-50/10" },
                        { key: "phone", label: "Phone Contact Number" },
                        { key: "status", label: "Triaged Lead Status" },
                        { key: "source", label: "Inbound Source Channel" },
                        { key: "budget", label: "Estimated Resource Budget" },
                        { key: "priority", label: "Core Priority Assignment" },
                        { key: "notes", label: "Inquiry Requirements Notes" },
                        { key: "tags", label: "Labels Tags Group" },
                        { key: "dpiitNumber", label: "DPIIT Number" },
                        { key: "industryVertical", label: "Industry Vertical" },
                        { key: "altPhone", label: "Alternate Contact Number" },
                        { key: "linkedinUrl", label: "LinkedIn URL" },
                        { key: "website", label: "Website URL" },
                        { key: "companyUrl", label: "Company URL" },
                        { key: "address", label: "Business Address" },
                        { key: "city", label: "City" },
                        { key: "state", label: "State" },
                        { key: "zipcode", label: "Zip / Postal Code" }
                      ].map(target => (
                        <div key={target.key} className={`p-2.5 border rounded-xl flex items-center justify-between ${target.color || "border-slate-150 dark:border-slate-800"}`}>
                          <div className="space-y-0.5 min-w-0 pr-2">
                            <span className="text-xs font-bold block truncate">{target.label}</span>
                            <span className="text-[9.5px] text-slate-400 italic block">Target system column</span>
                          </div>
                          <Select 
                            value={columnMappings[target.key]} 
                            onValueChange={(val) => setColumnMappings({ ...columnMappings, [target.key]: val })}
                          >
                            <SelectTrigger className="h-8.5 w-36 rounded-lg text-xs bg-white dark:bg-[#1A181C] border-slate-200">
                              <SelectValue placeholder="Do Not Import" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="">Do Not Import</SelectItem>
                              {parsedHeaders.map(h => (
                                <SelectItem key={h} value={h}>{h}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-between items-center p-4 bg-slate-50/50 dark:bg-white/[0.02] border-t border-slate-100 dark:border-slate-800 shrink-0">
                    <Button variant="outline" onClick={() => setImportStep(1)} className="rounded-xl h-9.5 text-xs font-bold">Back</Button>
                    <Button 
                      onClick={handleRunValidation}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl px-6 h-9.5 text-xs shadow-md"
                    >
                      Run Integrity Checks
                    </Button>
                  </div>
                </div>
              )}

              {/* STEP 3: INTEGRITY CHECKS REPORTS & PREVIEW */}
              {importStep === 3 && (
                <div className="flex flex-col flex-1 overflow-hidden bg-white dark:bg-[#1a181c]">
                  <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <Card className="p-3 border border-emerald-100 dark:border-none bg-emerald-50/40 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-400">
                        <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5">Qualifying Rows</p>
                        <p className="text-xl font-black font-mono leading-none">{validationReport.validRows.length}</p>
                        <p className="text-[9.5px] opacity-80 mt-1">No integrity blockages found</p>
                      </Card>

                      <Card className="p-3 border border-red-105 dark:border-none bg-red-50/45 dark:bg-red-500/10 text-red-800 dark:text-red-400">
                        <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5">Disqualified Rows Report</p>
                        <p className="text-xl font-black font-mono leading-none">{validationReport.invalidRows.length}</p>
                        <p className="text-[9.5px] opacity-80 mt-1">Missing identifiers / bad formatting</p>
                      </Card>

                      <Card className="p-3 border border-amber-105 dark:border-none bg-amber-50/45 dark:bg-amber-500/10 text-amber-800 dark:text-amber-400">
                        <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5">Duplicate warnings</p>
                        <p className="text-xl font-black font-mono leading-none">{validationReport.duplicateCount}</p>
                        <p className="text-[9.5px] opacity-80 mt-1">Email exists inside database</p>
                      </Card>
                    </div>

                    {/* Disqualified Report block with Download Option */}
                    {validationReport.invalidRows.length > 0 && (
                      <div className="p-3.5 bg-red-50/60 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-bold text-red-800 dark:text-red-400 uppercase flex items-center gap-1.5">
                            <ShieldAlert className="h-4 w-4" />
                            {validationReport.invalidRows.length} Row parsing blockages detected
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={downloadErrorReport}
                            className="h-7 text-[10px] font-bold text-red-700 dark:text-red-400 border-red-200 dark:border-red-900/40 bg-white dark:bg-red-950/20 hover:bg-red-50 gap-1"
                          >
                            <Download className="h-3 w-3" />
                            Download Error CSV
                          </Button>
                        </div>
                        <div className="text-[10px] text-slate-600 dark:text-slate-400 space-y-1 max-h-24 overflow-y-auto">
                          {validationReport.invalidRows.map((inv, key) => (
                            <div key={key} className="p-1 px-2.5 bg-white dark:bg-slate-800/50 border border-red-100 dark:border-slate-800 rounded-lg flex justify-between">
                              <span><strong>Row {inv.index}:</strong> {inv.data.name || 'Unnamed'} - {inv.data.company || 'Unknown Org'}</span>
                              <span className="text-red-500 font-bold font-mono">{inv.errors.join(", ")}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* DUPLICATE HANDLING STRATEGY (Requirement 1) */}
                    <div className="p-3.5 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                          Duplicate Resolution Strategy
                        </Label>
                        <span className="text-[10px] text-slate-400">Match by Email / Phone / (Company + Name)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setDuplicateStrategy("skip")}
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            duplicateStrategy === "skip"
                              ? "border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200"
                              : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                          }`}
                        >
                          <p className="text-xs font-bold">Skip Duplicates</p>
                          <p className="text-[10px] opacity-75 mt-0.5">Ignore matching existing records</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDuplicateStrategy("update")}
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            duplicateStrategy === "update"
                              ? "border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200"
                              : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                          }`}
                        >
                          <p className="text-xs font-bold">Update Existing</p>
                          <p className="text-[10px] opacity-75 mt-0.5">Overwrites matching DB records</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDuplicateStrategy("create")}
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            duplicateStrategy === "create"
                              ? "border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200"
                              : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                          }`}
                        >
                          <p className="text-xs font-bold">Import All</p>
                          <p className="text-[10px] opacity-75 mt-0.5">Create new record regardless</p>
                        </button>
                      </div>
                    </div>

                    {/* OK ROW STREAM PREVIEW */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-500">Qualifying Leads Matrix Stream ({validationReport.validRows.length})</Label>
                      <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden max-h-36 overflow-y-auto bg-slate-50/50 dark:bg-slate-900/30">
                        <table className="w-full text-left font-mono text-[10.5px] text-slate-700 dark:text-slate-300 bg-white dark:bg-transparent">
                          <thead>
                            <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                              <th className="p-1.5 pl-3">Lead Target Name</th>
                              <th className="p-1.5">Organization</th>
                              <th className="p-1.5">Email</th>
                              <th className="p-1.5">Budget</th>
                              <th className="p-1.5">Priority</th>
                              <th className="p-1.5">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {validationReport.validRows.map((v, idx) => (
                              <tr key={idx} className="border-b border-slate-100 dark:border-slate-800/50 last:border-0">
                                <td className="p-1.5 pl-3 font-sans font-bold">{v.name}</td>
                                <td className="p-1.5 font-sans text-slate-500">{v.company}</td>
                                <td className={`p-1.5 ${v.hasDuplicateWarning ? 'text-amber-600 dark:text-amber-400 bg-amber-50/40 dark:bg-amber-950/20 font-bold' : ''}`}>{v.email}</td>
                                <td className="p-1.5">${(v.budget || 0).toLocaleString()}</td>
                                <td className="p-1.5 text-indigo-600 font-bold">{v.priority}</td>
                                <td className="p-1.5 text-slate-500">{v.status}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center p-4 bg-slate-50/50 dark:bg-white/[0.02] border-t border-slate-100 dark:border-slate-800 shrink-0">
                    <Button variant="outline" disabled={importLoading} onClick={() => setImportStep(2)} className="rounded-xl h-9.5 text-xs font-bold">Back</Button>
                    <Button 
                      disabled={importLoading || validationReport.validRows.length === 0}
                      onClick={commitImportedLeads}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl px-6 h-9.5 text-xs shadow-md gap-1.5"
                    >
                      {importLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      <span>{importLoading ? "Persisting to PostgreSQL..." : `Commit ${validationReport.validRows.length} Leads into Pool`}</span>
                    </Button>
                  </div>
                </div>
              )}

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ====================================================
          MODAL: CRITICAL DECISION FLOW CONVERTING TO ACTIVE OPP
         ==================================================== */}
      <AnimatePresence>
        {isConvertOpen && selectedLead && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 md:p-4 z-50 overflow-hidden">
            <motion.div 
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white dark:bg-[#1A181C] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl max-h-[calc(100vh-1.5rem)] md:max-h-[85vh] flex flex-col overflow-hidden my-auto duration-200"
            >
              {/* Sticky Header */}
              <div className="flex items-center justify-between bg-slate-50/50 dark:bg-white/[0.02] border-b border-slate-100 dark:border-slate-800 px-6 py-4.5 shrink-0">
                <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
                  <Zap className="h-5 w-5 animate-pulse" />
                  <h3 className="font-extrabold text-lg text-slate-800 dark:text-slate-100 font-sans tracking-tight">Convert Pre-Sales Lead</h3>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsConvertOpen(false)} className="rounded-full h-8 w-8">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <form onSubmit={handleConversionSubmit} className="flex-1 flex flex-col overflow-hidden">
                {/* Scrollable Body Container */}
                <div className="p-6 md:p-8 space-y-6 flex-1 overflow-y-auto">
                  
                  {/* SECTION 1: LEAD QUALIFICATION SUMMARY */}
                  <div className="p-4 bg-emerald-50/30 dark:bg-emerald-500/5 border border-emerald-100 dark:border-emerald-500/10 rounded-2xl space-y-3 shrink-0">
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <p className="text-xs font-black text-emerald-800 dark:text-emerald-400 uppercase tracking-widest font-sans">1. Lead Qualification Summary</p>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 gap-x-4 text-xs font-sans">
                      <div>
                        <span className="text-[10px] block font-bold text-slate-400 uppercase">Contact Name</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedLead.name}</span>
                      </div>
                      <div>
                        <span className="text-[10px] block font-bold text-slate-400 uppercase">Company Name</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedLead.company}</span>
                      </div>
                      <div>
                        <span className="text-[10px] block font-bold text-slate-400 uppercase">Email Address</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedLead.email || "—"}</span>
                      </div>
                      <div>
                        <span className="text-[10px] block font-bold text-slate-400 uppercase">Marketing Channel</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-350">{selectedLead.source}</span>
                      </div>
                      <div>
                        <span className="text-[10px] block font-bold text-slate-400 uppercase">Lead Budget</span>
                        <span className="font-semibold text-emerald-600">${(selectedLead.budget || 0).toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-[10px] block font-bold text-slate-400 uppercase">Lead Priority</span>
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">{selectedLead.priority || "Medium"}</span>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 2: OPPORTUNITY DETAILS */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">2. Opportunity Details</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="grid gap-1.5 md:col-span-2">
                        <Label htmlFor="opt-title" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Opportunity Title *</Label>
                        <Input
                          id="opt-title"
                          required
                          value={conversionData.title}
                          onChange={(e) => setConversionData({ ...conversionData, title: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="opt-value" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Opportunity Value ($) *</Label>
                        <Input
                          id="opt-value"
                          required
                          type="number"
                          value={conversionData.value}
                          onChange={(e) => setConversionData({ ...conversionData, value: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Pipeline Stage *</Label>
                        <Select 
                          value={conversionData.pipelineStage} 
                          onValueChange={(val) => setConversionData({ ...conversionData, pipelineStage: val })}
                        >
                          <SelectTrigger className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]">
                            <SelectValue placeholder="Select Pipeline Stage" />
                          </SelectTrigger>
                          <SelectContent>
                            {STAGES.map(stage => (
                              <SelectItem key={stage.id} value={stage.id}>{stage.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid gap-1.5">
                        <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Opp Priority Rating *</Label>
                        <Select 
                          value={conversionData.priority} 
                          onValueChange={(val) => setConversionData({ ...conversionData, priority: val })}
                        >
                          <SelectTrigger className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]">
                            <SelectValue placeholder="Priority" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Low">Low</SelectItem>
                            <SelectItem value="Medium">Medium</SelectItem>
                            <SelectItem value="High">High</SelectItem>
                            <SelectItem value="Urgent">Urgent</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid gap-1.5">
                        <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Assign Active Advisor Agent *</Label>
                        <Select 
                          value={conversionData.assignedUserId} 
                          onValueChange={(val) => setConversionData({ ...conversionData, assignedUserId: val })}
                        >
                          <SelectTrigger className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]">
                            <SelectValue placeholder="Select Managed Advisor">
                              {resolveUserDisplay(conversionData.assignedUserId, users, "Select Managed Advisor")}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {activeUsers.map(u => (
                              <SelectItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 3: BUSINESS DETAILS */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">3. Business Details</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="grid gap-1.5">
                        <Label htmlFor="opt-website" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Website URL</Label>
                        <Input
                          id="opt-website"
                          placeholder="https://product.example.com"
                          value={conversionData.website}
                          onChange={(e) => setConversionData({ ...conversionData, website: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="opt-company-url" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Company URL</Label>
                        <Input
                          id="opt-company-url"
                          placeholder="https://company.example.com"
                          value={conversionData.companyUrl}
                          onChange={(e) => setConversionData({ ...conversionData, companyUrl: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="opt-vertical" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Industry Vertical</Label>
                        <Input
                          id="opt-vertical"
                          placeholder="SaaS / FinTech / Healthcare"
                          value={conversionData.industryVertical}
                          onChange={(e) => setConversionData({ ...conversionData, industryVertical: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="opt-dpiit" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">DPIIT Number</Label>
                        <Input
                          id="opt-dpiit"
                          placeholder="DPIIT-12345"
                          value={conversionData.dpiitNumber}
                          onChange={(e) => setConversionData({ ...conversionData, dpiitNumber: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* SECTION 4: LOCATION INFORMATION */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">4. Location Information</h4>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="grid gap-1.5 md:col-span-2">
                        <Label htmlFor="opt-address" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Business Address</Label>
                        <Input
                          id="opt-address"
                          placeholder="123 Financial Row, Suite 500"
                          value={conversionData.address}
                          onChange={(e) => setConversionData({ ...conversionData, address: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="opt-city" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">City</Label>
                        <Input
                          id="opt-city"
                          placeholder="Raipur"
                          value={conversionData.city}
                          onChange={(e) => setConversionData({ ...conversionData, city: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <div className="grid grid-cols-2 gap-2 font-sans">
                          <div className="space-y-1.5 font-sans">
                            <Label htmlFor="opt-state" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase font-bold">State</Label>
                            <Input
                              id="opt-state"
                              placeholder="CG"
                              value={conversionData.state}
                              onChange={(e) => setConversionData({ ...conversionData, state: e.target.value })}
                              className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                            />
                          </div>
                          <div className="space-y-1.5 font-sans">
                            <Label htmlFor="opt-zipcode" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase font-bold">Zip</Label>
                            <Input
                              id="opt-zipcode"
                              placeholder="492001"
                              value={conversionData.zipcode}
                              onChange={(e) => setConversionData({ ...conversionData, zipcode: e.target.value })}
                              className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 5: CONTACT DETAILS */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">5. Contact Details</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="grid gap-1.5">
                        <Label htmlFor="opt-phone" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase font-bold text-xs">Phone Number</Label>
                        <Input
                          id="opt-phone"
                          placeholder="+1 (555) 789-0123"
                          value={conversionData.phone}
                          onChange={(e) => setConversionData({ ...conversionData, phone: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5 font-sans">
                        <Label htmlFor="opt-altphone" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase font-bold text-xs">Alternate Phone</Label>
                        <Input
                          id="opt-altphone"
                          placeholder="+1 (555) 987-6543"
                          value={conversionData.altPhone}
                          onChange={(e) => setConversionData({ ...conversionData, altPhone: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5 font-sans">
                        <Label htmlFor="opt-email" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase font-bold text-xs">Email Address *</Label>
                        <Input
                          id="opt-email"
                          required
                          type="email"
                          placeholder="contact@brand.com"
                          value={conversionData.email}
                          onChange={(e) => setConversionData({ ...conversionData, email: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5 font-sans">
                        <Label htmlFor="opt-linkedin" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase font-bold text-xs">LinkedIn URL</Label>
                        <Input
                          id="opt-linkedin"
                          placeholder="linkedin.com/in/username"
                          value={conversionData.linkedinUrl}
                          onChange={(e) => setConversionData({ ...conversionData, linkedinUrl: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>

                      <div className="grid gap-1.5 md:col-span-2 font-sans">
                        <Label htmlFor="opt-tags" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase font-bold text-xs">Opportunity Tags Group (comma list)</Label>
                        <Input
                          id="opt-tags"
                          placeholder="Cloud, Enterprise, SaaS"
                          value={conversionData.tags}
                          onChange={(e) => setConversionData({ ...conversionData, tags: e.target.value })}
                          className="rounded-xl h-10 border-slate-200 bg-white dark:bg-[#1A181C]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* SECTION 6: NOTES & TRANSFER SETTINGS */}
                  <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-white/[0.01] rounded-2xl space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">6. Notes & Transfer Settings</h4>
                    
                    <div className="space-y-2 border-b pb-3 border-slate-100 dark:border-slate-800 font-sans text-xs">
                      <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Presales Qualifications Handover checks</span>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-1">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-600 dark:text-slate-300">
                          <input 
                            type="checkbox" 
                            checked={conversionData.preserveNotes} 
                            onChange={(e) => setConversionData({ ...conversionData, preserveNotes: e.target.checked })}
                            className="rounded border-slate-200"
                          />
                          <span>Preserve Notes timeline</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-600 dark:text-slate-300">
                          <input 
                            type="checkbox" 
                            checked={conversionData.preserveActivities} 
                            onChange={(e) => setConversionData({ ...conversionData, preserveActivities: e.target.checked })}
                            className="rounded border-slate-200"
                          />
                          <span>Preserve pre-sales log trail</span>
                        </label>
                      </div>
                    </div>

                    <div className="grid gap-1.5 pt-1.5">
                      <Label htmlFor="opt-handover-notes" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Presales Agent Handoff Remarks</Label>
                      <Textarea
                        id="opt-handover-notes"
                        placeholder="Add agent requirements, notes or handoff instructions..."
                        value={conversionData.notes}
                        onChange={(e) => setConversionData({ ...conversionData, notes: e.target.value })}
                        className="rounded-xl min-h-[85px] border-slate-200 bg-white dark:bg-[#1A181C] text-xs"
                      />
                    </div>
                  </div>

                </div>

                {/* Sticky Footer */}
                <div className="flex justify-between items-center px-6 py-4.5 bg-slate-100/40 dark:bg-[#1E1C20] border-t border-slate-200 dark:border-slate-800 shrink-0">
                  <Button type="button" variant="outline" onClick={() => setIsConvertOpen(false)} className="rounded-xl border-slate-200 h-10 text-xs font-bold">
                    Back
                  </Button>
                  <Button 
                    type="submit" 
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl px-7 h-10 gap-1.5 shadow-md shadow-emerald-500/20 text-xs animate-pulse-once"
                  >
                    <span>Promote & Qualify CRM Opportunity</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ====================================================
          MODAL DRAWER: LEADS AUDIT TRAIL TIMELINE AND NOTES DETAILS
         ==================================================== */}
      <AnimatePresence>
        {isDetailOpen && selectedLead && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex justify-end z-50">
            
            {/* Overlay click to exit */}
            <div className="absolute inset-0 cursor-pointer" onClick={() => setIsDetailOpen(false)} />

            {/* Slide over Drawer Panel */}
            <motion.div
              initial={{ x: "100%", opacity: 0.95 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "100%", opacity: 0.95 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative w-full max-w-2xl bg-white dark:bg-[#1E1C20] h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
            >
              
              {/* Drawer Sticky Header */}
              <div className="sticky top-0 bg-slate-900 text-white p-6 border-b border-slate-800 shrink-0 flex items-center justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-indigo-400 shrink-0" />
                    <h3 className="text-lg font-bold truncate leading-none tracking-tight">{selectedLead.name}</h3>
                  </div>
                  <p className="text-xs text-slate-400 font-semibold">{selectedLead.company}</p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedLead.status !== "CONVERTED" && (
                    <Button
                      onClick={() => handleInitiateConversion(selectedLead)}
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[11px] h-9 px-4 gap-1.5 shadow-md rounded-xl"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Promote to Pipeline</span>
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => setIsDetailOpen(false)} className="rounded-full text-slate-400 hover:text-white h-9 w-9 p-0">
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              </div>

              {/* CRM PROFESSIONAL QUICK ACTIONS RIBBON */}
              <div className="bg-slate-50 dark:bg-white/[0.02] border-b border-slate-100 dark:border-slate-800 px-6 py-3 shrink-0 flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleEditLeadClick(selectedLead)}
                  className="h-8.5 text-xs font-bold rounded-lg gap-1.5"
                >
                  <Edit className="h-3.5 w-3.5 text-blue-500" />
                  <span>Edit Profile</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopyContactInfo(selectedLead)}
                  className="h-8.5 text-xs font-bold rounded-lg gap-1.5"
                >
                  <Copy className="h-3.5 w-3.5 text-slate-500" />
                  <span>Copy Info</span>
                </Button>

                {can("lead.delete") && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDeleteLeadClick(selectedLead.id)}
                    className="h-8.5 text-xs font-bold text-red-600 dark:text-red-400 border-red-100 dark:border-red-950/30 hover:bg-red-50 dark:hover:bg-red-950/10 rounded-lg gap-1.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Purge File</span>
                  </Button>
                )}
              </div>

              {/* Drawer Body Area */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/30 dark:bg-black/10">
                
                {/* Status Assignment Selection Specs Widget */}
                <div className="bg-white dark:bg-[#1A181C] border border-slate-200/60 dark:border-slate-800 p-5 rounded-xl space-y-4 shadow-xs">
                  <p className="text-[11px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider flex items-center gap-1.5">
                    <Target className="h-4 w-4 text-indigo-500" />
                    Intake Trilateral Routing
                  </p>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">Intake status state</label>
                      <Select 
                        value={selectedLead.status} 
                        onValueChange={(val: any) => handleUpdateStatusAndAssign(selectedLead.id, val)}
                      >
                        <SelectTrigger className="h-10 rounded-xl text-xs bg-white dark:bg-[#1A181C] border-slate-200">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NEW">NEW</SelectItem>
                          <SelectItem value="CONTACTED">CONTACTED</SelectItem>
                          <SelectItem value="QUALIFIED">QUALIFIED</SelectItem>
                          <SelectItem value="FOLLOW-UP">FOLLOW-UP</SelectItem>
                          <SelectItem value="NOT INTERESTED">NOT INTERESTED</SelectItem>
                          <SelectItem value="CONVERTED">CONVERTED</SelectItem>
                          <SelectItem value="LOST">LOST</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">Core Sales Advisor</label>
                      <Select 
                        disabled={!canAssign}
                        value={selectedLead.assignedUserId || ""} 
                        onValueChange={(val) => handleUpdateStatusAndAssign(selectedLead.id, selectedLead.status, val)}
                      >
                        <SelectTrigger className="h-10 rounded-xl text-xs bg-white dark:bg-[#1A181C] border-slate-200">
                          <SelectValue placeholder="Unassigned Advisor">
                            {resolveUserDisplay(selectedLead.assignedUserId, users, "Unassigned Advisor")}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">Do Not Assign Advisor</SelectItem>
                          {activeUsers.map(u => (
                            <SelectItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest block mb-0.5">Budget Pool</span>
                      <span className="text-sm font-bold font-mono text-slate-800 dark:text-slate-100">${(selectedLead.budget || 0).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest block mb-0.5">Priority Rating</span>
                      <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{selectedLead.priority}</span>
                    </div>
                    <div>
                      <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest block mb-0.5">Channel channel</span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{selectedLead.source}</span>
                    </div>
                  </div>
                </div>

                {/* SUBSECTION 1: CONTACT INFORMATION */}
                <div className="bg-white dark:bg-[#1A181C] border border-slate-200/60 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-xs">
                  <p className="text-[11px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider flex items-center gap-1.5">
                    <User className="h-4 w-4 text-indigo-500" />
                    Contact Information
                  </p>
                  <div className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                    <div className="py-2.5 flex justify-between">
                      <span className="text-slate-400 font-medium">Contact Name:</span>
                      <span className="text-slate-800 dark:text-slate-200 font-semibold">{selectedLead.name}</span>
                    </div>
                    <div className="py-2.5 flex justify-between items-center group/row">
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="text-slate-400 font-medium whitespace-nowrap ml-1.5">Email address:</span>
                        <span className="text-slate-800 dark:text-slate-200 font-semibold truncate select-all">{selectedLead.email}</span>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6 rounded opacity-0 group-hover/row:opacity-100 text-slate-400 hover:text-slate-800" 
                        onClick={() => copyToClipboard(selectedLead.email, "Email Address")}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="py-2.5 flex justify-between items-center group/row">
                      <div className="flex items-center gap-2 min-w-0">
                        <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="text-slate-400 font-medium whitespace-nowrap ml-1.5">Phone:</span>
                        <span className="text-slate-800 dark:text-slate-200 font-semibold font-mono">{selectedLead.phone || "N/A"}</span>
                      </div>
                      {selectedLead.phone && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6 rounded opacity-0 group-hover/row:opacity-100 text-slate-400 hover:text-slate-800" 
                          onClick={() => copyToClipboard(selectedLead.phone || "", "Phone Number")}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                    <div className="py-2.5 flex justify-between items-center group/row">
                      <div className="flex items-center gap-2 min-w-0">
                        <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="text-slate-400 font-medium whitespace-nowrap ml-1.5">Alternate Phone:</span>
                        <span className="text-slate-800 dark:text-slate-200 font-semibold font-mono">{selectedLead.altPhone || "N/A"}</span>
                      </div>
                      {selectedLead.altPhone && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6 rounded opacity-0 group-hover/row:opacity-100 text-slate-400 hover:text-slate-800" 
                          onClick={() => copyToClipboard(selectedLead.altPhone || "", "Alternate Phone")}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                    <div className="py-2.5 flex justify-between items-center">
                      <div className="flex items-center gap-2 min-w-0">
                        <Linkedin className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="text-slate-400 font-medium whitespace-nowrap ml-1.5">LinkedIn Profile:</span>
                        {selectedLead.linkedinUrl ? (
                          <a 
                            href={selectedLead.linkedinUrl.startsWith('http') ? selectedLead.linkedinUrl : `https://${selectedLead.linkedinUrl}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {selectedLead.linkedinUrl} <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400 italic">—</span>
                        )}
                      </div>
                    </div>
                    {/* Intake origin date */}
                    <div className="py-2.5 flex items-center gap-2 text-xs select-none">
                      <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                      <span className="text-slate-400 font-medium whitespace-nowrap">File Created on:</span>
                      <span className="text-slate-600 dark:text-slate-400 font-medium">{new Date(selectedLead.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* SUBSECTION 2: COMPANY DETAILS */}
                <div className="bg-white dark:bg-[#1A181C] border border-slate-200/60 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-xs">
                  <p className="text-[11px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider flex items-center gap-1.5">
                    <Building className="h-4 w-4 text-indigo-500" />
                    Company Details
                  </p>
                  <div className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                    <div className="py-2.5 flex justify-between">
                      <span className="text-slate-400 font-medium">Company Name:</span>
                      <span className="text-slate-800 dark:text-slate-200 font-semibold">{selectedLead.company}</span>
                    </div>
                    <div className="py-2.5 flex justify-between items-center">
                      <span className="text-slate-400 font-medium">Company URL:</span>
                      {selectedLead.companyUrl ? (
                        <a 
                          href={selectedLead.companyUrl.startsWith('http') ? selectedLead.companyUrl : `https://${selectedLead.companyUrl}`} 
                          target="_blank" 
                          rel="noreferrer" 
                          className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {selectedLead.companyUrl} <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400 italic">—</span>
                      )}
                    </div>
                    <div className="py-2.5 flex justify-between items-center">
                      <span className="text-slate-400 font-medium">Website:</span>
                      {selectedLead.website ? (
                        <a 
                          href={selectedLead.website.startsWith('http') ? selectedLead.website : `https://${selectedLead.website}`} 
                          target="_blank" 
                          rel="noreferrer" 
                          className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {selectedLead.website} <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400 italic">—</span>
                      )}
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-slate-400 font-medium">Industry Vertical:</span>
                      <span className="text-slate-800 dark:text-slate-200 font-semibold">{selectedLead.industryVertical || <span className="text-slate-400 italic">—</span>}</span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-slate-400 font-medium">DPIIT Number:</span>
                      <span className="text-slate-800 dark:text-slate-200 font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-[11px]">{selectedLead.dpiitNumber || <span className="text-slate-400 italic">—</span>}</span>
                    </div>
                  </div>
                </div>

                {/* SUBSECTION 3: LOCATION INFORMATION */}
                <div className="bg-white dark:bg-[#1A181C] border border-slate-200/60 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-xs">
                  <p className="text-[11px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-indigo-500" />
                    Location Information
                  </p>
                  <div className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                    <div className="py-2.5 flex justify-between">
                      <span className="text-slate-400 font-medium">Business Address:</span>
                      <span className="text-slate-800 dark:text-slate-200 font-semibold">{selectedLead.address || <span className="text-slate-400 italic">—</span>}</span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-slate-400 font-medium">City:</span>
                      <span className="text-slate-800 dark:text-slate-200 font-semibold">{selectedLead.city || <span className="text-slate-400 italic">—</span>}</span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-slate-400 font-medium">State:</span>
                      <span className="text-slate-800 dark:text-slate-200 font-semibold">{selectedLead.state || <span className="text-slate-400 italic">—</span>}</span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-slate-400 font-medium">Zipcode:</span>
                      <span className="text-slate-800 dark:text-slate-200 font-semibold font-mono">{selectedLead.zipcode || <span className="text-slate-400 italic">—</span>}</span>
                    </div>
                  </div>
                </div>

                {/* Tags management block */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Assigned label Tags Group</h4>
                    <Button
                      type="button"
                      onClick={() => handleOpenFollowUpModal()}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-7 px-3 rounded-lg text-xs gap-1.5 shadow-sm transition-all shrink-0 hover:scale-[1.02] active:scale-95"
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      <span>Next Follow-Up</span>
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedLead.tags?.map(tag => (
                      <span 
                        key={tag} 
                        className="text-[11px] font-bold bg-indigo-50 dark:bg-indigo-600/15 border border-indigo-100 dark:border-indigo-600/20 text-indigo-700 dark:text-indigo-400 pl-2 pr-1.5 py-0.5 rounded-lg flex items-center gap-1"
                      >
                        <span>{tag}</span>
                        <X 
                          className="h-3 w-3 cursor-pointer opacity-60 hover:opacity-100" 
                          onClick={() => handleRemoveTag(tag)}
                        />
                      </span>
                    ))}
                    {selectedLead.tags?.length === 0 && (
                      <span className="text-xs italic text-slate-400">No label tags mapped yet.</span>
                    )}

                    <div className="flex items-center gap-1.5 ml-1.5 shrink-0">
                      <Input 
                        placeholder="Add tag" 
                        value={newTagText}
                        onChange={(e) => setNewTagText(e.target.value)}
                        className="h-7 w-20 text-[10px] rounded px-1.5 border-slate-200"
                        onKeyDown={(e) => { if (e.key === 'Enter') handleAddTag(); }}
                      />
                      <Button size="icon" variant="ghost" className="h-7 w-7 border rounded bg-slate-50" onClick={handleAddTag}>
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Notes system inside details */}
                <div className="space-y-3.5">
                  <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">PRESALES NOTES & TIMELINE COMMENTS ({selectedLead.notesList?.length || 0})</h4>
                  
                  {/* Append notes form */}
                  <form onSubmit={handleAddInquiryNote} className="space-y-2">
                    <Textarea 
                      placeholder="Type a pre-sales team update, qualifying note, or client requirements response..."
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      className="text-xs rounded-xl min-h-[60px] border-slate-200"
                    />
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" className="bg-indigo-600 font-bold px-4 rounded-lg h-8 gap-1.5 text-xs">
                        <Send className="h-3.5 w-3.5" />
                        <span>Record Note</span>
                      </Button>
                    </div>
                  </form>

                  {/* Notes chronic blocks */}
                  <div className="space-y-2 max-h-44 overflow-y-auto">
                    {selectedLead.notesList?.map((note, idx) => {
                      const cleanText = sanitizeTimelineText(note.text);
                      if (!cleanText) return null;
                      return (
                        <div key={idx} className="p-3 bg-slate-50 dark:bg-white/[0.01] border border-slate-200/50 dark:border-slate-800 rounded-xl space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 font-mono">
                            <span>{note.createdBy && note.createdBy !== 'undefined' ? note.createdBy : 'Advisor'}</span>
                            <span>{new Date(note.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans whitespace-pre-wrap">{cleanText}</p>
                        </div>
                      );
                    })}
                    {(!selectedLead.notesList || selectedLead.notesList.length === 0) && !selectedLead.notes && (
                      <p className="text-xs italic text-slate-400 text-center py-4 bg-slate-50/50 rounded-lg">No internal notes captured on report yet.</p>
                    )}
                  </div>
                </div>

                {/* FOLLOW-UP TIMELINE SECTION */}
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                      <CalendarClock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      FOLLOW-UP TIMELINE ({selectedLead.followUps?.length || 0})
                    </h4>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenFollowUpModal()}
                      className="h-7 text-xs font-bold text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 gap-1 rounded-lg"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Schedule Follow-Up</span>
                    </Button>
                  </div>

                  <div className="space-y-2.5 max-h-64 overflow-y-auto">
                    {selectedLead.followUps?.map((fu) => {
                      const isOverdue = fu.dynamicStatus === 'OVERDUE';
                      const isDueToday = fu.dynamicStatus === 'DUE_TODAY';
                      const isCompleted = fu.dynamicStatus === 'COMPLETED';
                      const isCancelled = fu.dynamicStatus === 'CANCELLED';

                      return (
                        <div 
                          key={fu.id} 
                          className={cn(
                            "p-3.5 bg-white dark:bg-[#1A181C] border rounded-xl shadow-xs space-y-2 transition-all border-l-4",
                            isOverdue ? "border-slate-200 dark:border-slate-800 border-l-red-500 bg-red-50/10" :
                            isDueToday ? "border-slate-200 dark:border-slate-800 border-l-amber-500 bg-amber-50/10" :
                            isCompleted ? "border-slate-200 dark:border-slate-800 border-l-emerald-500 opacity-80" :
                            isCancelled ? "border-slate-200 dark:border-slate-800 border-l-slate-400 opacity-60" :
                            "border-slate-200 dark:border-slate-800 border-l-blue-500"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={cn(
                                  "text-xs font-bold text-slate-800 dark:text-slate-100",
                                  isCompleted && "line-through text-slate-400"
                                )}>
                                  {fu.title}
                                </span>
                                
                                {/* Dynamic Status Badge */}
                                <span className={cn(
                                  "text-[9px] font-black uppercase px-2 py-0.5 rounded-full border",
                                  isOverdue ? "bg-red-50 text-red-600 border-red-200 dark:bg-red-950/30 dark:text-red-400" :
                                  isDueToday ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400" :
                                  isCompleted ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400" :
                                  isCancelled ? "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400" :
                                  "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400"
                                )}>
                                  {isOverdue ? 'Overdue' : isDueToday ? 'Due Today' : isCompleted ? 'Completed' : isCancelled ? 'Cancelled' : 'Pending'}
                                </span>

                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                  {fu.priority}
                                </span>
                              </div>

                              {fu.comment && (
                                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                                  {fu.comment}
                                </p>
                              )}
                            </div>

                            {/* Actions for this follow-up */}
                            <div className="flex items-center gap-1 shrink-0">
                              {!isCompleted && !isCancelled && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => handleMarkFollowUpComplete(fu.id)}
                                  className="h-7 w-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-lg"
                                  title="Mark as Completed"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {!isCompleted && !isCancelled && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => handleOpenFollowUpModal(fu)}
                                  className="h-7 w-7 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg"
                                  title="Edit / Reschedule"
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {!isCompleted && !isCancelled && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => handleCancelFollowUp(fu.id)}
                                  className="h-7 w-7 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
                                  title="Cancel Follow-Up"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1.5 border-t border-slate-100 dark:border-slate-800/60">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              <span className="font-semibold text-slate-600 dark:text-slate-300">
                                Scheduled: {new Date(fu.scheduledAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                              </span>
                            </div>
                            
                            <div className="flex items-center gap-2">
                              <span>Assigned: <strong className="text-slate-600 dark:text-slate-300">{fu.assignee ? `${fu.assignee.firstName || ''} ${fu.assignee.lastName || ''}`.trim() : 'Unassigned'}</strong></span>
                              {fu.completedAt && (
                                <span className="text-emerald-600 font-medium">Completed: {new Date(fu.completedAt).toLocaleDateString()}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {(!selectedLead.followUps || selectedLead.followUps.length === 0) && (
                      <div className="text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                        <CalendarClock className="h-6 w-6 text-slate-300 dark:text-slate-600 mx-auto" />
                        <p className="text-xs font-semibold text-slate-400">No follow-ups scheduled for this lead.</p>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleOpenFollowUpModal()}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-7 px-3 text-xs rounded-lg gap-1"
                        >
                          <Plus className="h-3 w-3" /> Schedule Next Follow-Up
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Audit trail sequence logs */}
                <div className="space-y-4">
                  <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Lead Activity Timeline & Inbound Logs</h4>
                  
                  <div className="space-y-3">
                    {selectedLead.activities?.map((rawAct) => {
                      const act = formatStructuredActivity(rawAct, users);
                      return (
                        <div key={act.id} className="p-3 bg-white dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-xl shadow-sm space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={`h-6 w-6 rounded-lg flex items-center justify-center text-xs font-bold ${
                                act.iconType === "import" ? "bg-blue-50 text-blue-600 dark:bg-blue-900/20" :
                                act.iconType === "assign" ? "bg-amber-50 text-amber-600 dark:bg-amber-900/20" :
                                act.iconType === "followup" ? "bg-purple-50 text-purple-600 dark:bg-purple-900/20" :
                                act.iconType === "qualify" ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20" :
                                act.iconType === "convert" ? "bg-emerald-500 text-white" :
                                "bg-slate-100 text-slate-600 dark:bg-slate-800"
                              }`}>
                                {act.iconType === "import" ? "📥" :
                                 act.iconType === "assign" ? "👤" :
                                 act.iconType === "followup" ? "📞" :
                                 act.iconType === "qualify" ? "🎯" :
                                 act.iconType === "convert" ? "💼" : "📝"}
                              </span>
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{act.title}</span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono">{act.date}</span>
                          </div>

                          <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1 pl-8">
                            <p><span className="text-slate-400 font-medium">By:</span> <span className="font-bold">{act.actorName}</span></p>
                            {act.targetName && (
                              <p><span className="text-slate-400 font-medium">Assigned To:</span> <span className="font-bold">{act.targetName}</span></p>
                            )}
                            {act.notes && (
                              <p className="bg-slate-50 dark:bg-slate-900/40 p-2 rounded-lg text-slate-700 dark:text-slate-300 font-sans whitespace-pre-wrap mt-1">
                                {act.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {(!selectedLead.activities || selectedLead.activities.length === 0) && (
                      <p className="text-xs italic text-slate-400 text-center py-4 bg-slate-50/50 rounded-lg">No audit activity logged yet.</p>
                    )}
                  </div>
                </div>

              </div>

              {/* Drawer purge action footer */}
              <div className="p-4.5 bg-slate-50/50 dark:bg-[#1A181C] border-t border-slate-100 dark:border-slate-800 shrink-0 flex justify-between items-center text-xs">
                <span className="font-mono text-[9px] text-slate-400 font-bold uppercase tracking-widest">LEAD FILE ID: {selectedLead.id}</span>
                {can("lead.delete") && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => handleDeleteLeadClick(selectedLead.id)}
                    className="h-8.5 rounded-lg text-red-600 font-bold hover:bg-red-50 dark:hover:bg-white/5 text-xs gap-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Permanent Purge</span>
                  </Button>
                )}
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Sticky Bulk Actions Bar */}
      {selectedLeadIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#120f11] border border-stone-800 text-white rounded-2xl shadow-2xl px-6 py-3.5 flex items-center gap-6 animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-2 border-r border-stone-800 pr-5">
            <span className="h-5 w-5 bg-blue-600 text-white font-mono text-xs rounded-full flex items-center justify-center font-bold">
              {selectedLeadIds.length}
            </span>
            <span className="text-xs font-semibold text-stone-300">Selected</span>
          </div>

          <div className="flex items-center gap-2">
            {canAssign && (
              <Button 
                onClick={() => setBulkAssignOpen(true)}
                size="sm" 
                variant="ghost" 
                className="hover:bg-stone-800 text-stone-200 hover:text-white font-semibold text-xs h-9 px-3 gap-1.5 focus:bg-stone-800"
              >
                <User className="h-3.5 w-3.5 text-blue-400" />
                Assign Agent
              </Button>
            )}

            <Button 
              onClick={() => setBulkStatusOpen(true)}
              size="sm" 
              variant="ghost" 
              className="hover:bg-stone-800 text-stone-200 hover:text-white font-semibold text-xs h-9 px-3 gap-1.5 focus:bg-stone-800"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Change Status
            </Button>

            <Button 
              onClick={handleBulkExport}
              size="sm" 
              variant="ghost" 
              className="hover:bg-stone-800 text-stone-200 hover:text-white font-semibold text-xs h-9 px-3 gap-1.5 focus:bg-stone-800"
            >
              <Download className="h-3.5 w-3.5 text-amber-400" />
              Export
            </Button>

            {can('lead.delete') && (
              <Button 
                onClick={handleBulkDelete}
                size="sm" 
                variant="ghost" 
                className="hover:bg-red-950/40 text-red-400 hover:text-red-300 font-semibold text-xs h-9 px-3 gap-1.5 focus:bg-red-950/45 focus:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </div>

          <div className="border-l border-stone-800 pl-5">
            <Button 
              onClick={() => setSelectedLeadIds([])}
              size="sm" 
              variant="outline" 
              className="bg-stone-900 hover:bg-stone-850 border-stone-800 hover:border-stone-750 text-stone-300 hover:text-white font-bold text-xs h-8 px-2.5 rounded-lg"
            >
              Clear Selection
            </Button>
          </div>
        </div>
      )}

      {/* Bulk Assign Modal */}
      <Dialog open={bulkAssignOpen} onOpenChange={setBulkAssignOpen}>
        <DialogContent className="sm:max-w-[425px] bg-white dark:bg-[#1e1c1f] border-slate-200 dark:border-slate-700 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-800 dark:text-slate-100 italic">Bulk Assign pre-sales Advisor</DialogTitle>
            <DialogDescription className="text-slate-500 dark:text-slate-400 text-sm">
              Assign {selectedLeadIds.length} selected pre-sales leads to a Sales Advisor.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="relative group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
              <Input 
                placeholder="Search advisors by name or email..." 
                className="pl-10 h-10 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl shadow-soft" 
                value={agentSearch}
                onChange={(e) => setAgentSearch(e.target.value)}
              />
            </div>

            <div className="max-h-[220px] overflow-y-auto border border-slate-100 dark:border-slate-800 rounded-xl divide-y divide-slate-50 dark:divide-white/5 bg-slate-50/30 dark:bg-white/[0.01]">
              <div 
                onClick={() => setSelectedAgentId("unassigned")}
                className={cn(
                  "p-3 flex items-center justify-between cursor-pointer transition-colors hover:bg-slate-100/55 dark:hover:bg-white/5",
                  selectedAgentId === "unassigned" ? "bg-blue-50/50 dark:bg-blue-900/10 text-blue-600" : "text-slate-700 dark:text-slate-300"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-7 w-7 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500 text-xs font-bold font-sans">
                    ?
                  </div>
                  <span className="text-xs font-bold font-sans">Unassign Advisor</span>
                </div>
                {selectedAgentId === "unassigned" && <Check className="h-4 w-4 text-blue-600" />}
              </div>

              {filteredUsers.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400 font-sans">No advisors found</div>
              ) : (
                filteredUsers.map((user) => {
                  const isUserSelected = selectedAgentId === user.id;
                  return (
                    <div 
                      key={user.id}
                      onClick={() => setSelectedAgentId(user.id)}
                      className={cn(
                        "p-3 flex items-center justify-between cursor-pointer transition-colors hover:bg-slate-100/55 dark:hover:bg-white/5",
                        isUserSelected ? "bg-blue-50/50 dark:bg-blue-900/10 text-blue-600" : "text-slate-700 dark:text-slate-300"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold font-mono">
                          {user.firstName?.[0] || ""}{user.lastName?.[0] || ""}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold font-sans">{user.firstName} {user.lastName}</span>
                          <span className="text-[10px] text-slate-400 font-medium font-mono">{user.email}</span>
                        </div>
                      </div>
                      {isUserSelected && <Check className="h-4 w-4 text-blue-600" />}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setBulkAssignOpen(false);
                setSelectedAgentId("");
                setAgentSearch("");
              }}
              className="rounded-xl border-slate-200 font-bold text-xs font-sans"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleBulkAssign}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-premium px-5 font-sans"
            >
              Assign Advisor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Change Status Modal */}
      <Dialog open={bulkStatusOpen} onOpenChange={setBulkStatusOpen}>
        <DialogContent className="sm:max-w-[425px] bg-white dark:bg-[#1e1c1f] border-slate-200 dark:border-slate-700 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-800 dark:text-slate-100 italic">Bulk Change pre-sales Status</DialogTitle>
            <DialogDescription className="text-slate-500 dark:text-slate-400 text-sm font-sans">
              Update the intake status for {selectedLeadIds.length} selected pre-sales leads.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-2 py-4">
            {["NEW", "CONTACTED", "QUALIFIED", "FOLLOW-UP", "NOT INTERESTED", "CONVERTED", "LOST"].map((status) => {
              const isStatusSelected = selectedStatus === status;
              return (
                <div 
                  key={status}
                  onClick={() => setSelectedStatus(status)}
                  className={cn(
                    "p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all",
                    isStatusSelected 
                      ? "border-blue-500 bg-blue-50/40 dark:bg-blue-900/15 text-blue-600" 
                      : "border-slate-150 dark:border-slate-800 bg-slate-50/20 dark:bg-white/[0.01] hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={cn(
                      "h-2.5 w-2.5 rounded-full",
                      status === "NEW" ? "bg-orange-500" :
                      status === "CONTACTED" ? "bg-sky-500" :
                      status === "QUALIFIED" ? "bg-amber-500" :
                      status === "FOLLOW-UP" ? "bg-violet-500" :
                      status === "CONVERTED" ? "bg-emerald-500" :
                      "bg-slate-500"
                    )} />
                    <span className="text-sm font-bold font-sans">{status}</span>
                  </div>
                  {isStatusSelected && <Check className="h-4 w-4 text-blue-600 font-black" />}
                </div>
              );
            })}
          </div>

          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setBulkStatusOpen(false);
                setSelectedStatus("");
              }}
              className="rounded-xl border-slate-200 font-bold text-xs font-sans"
            >
              Cancel
            </Button>
            <Button 
              onClick={() => handleBulkStatusChange(selectedStatus as any)}
              disabled={!selectedStatus}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-premium px-5 font-sans"
            >
              Update Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule / Edit Follow-Up Modal */}
      <Dialog open={isFollowUpModalOpen} onOpenChange={setIsFollowUpModalOpen}>
        <DialogContent className="sm:max-w-[550px] bg-white dark:bg-[#1A181C] border-slate-200 dark:border-slate-800 rounded-3xl p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-6 bg-slate-50/70 dark:bg-white/[0.02] border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center">
                <CalendarClock className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  {editingFollowUp ? "Edit Follow-Up" : "Schedule Next Follow-Up"}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedLead ? `Lead: ${selectedLead.name} (${selectedLead.company || "No Company"})` : "Set upcoming lead interaction"}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={(e) => { e.preventDefault(); handleSaveFollowUp(); }} className="p-6 space-y-4">
            {/* Title */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Follow-Up Title <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder="e.g., Demo Walkthrough Call, Proposal Discussion"
                value={followUpForm.title}
                onChange={(e) => setFollowUpForm({ ...followUpForm, title: e.target.value })}
                required
                className="text-xs rounded-xl border-slate-200 dark:border-slate-700 h-9.5"
              />
            </div>

            {/* Comment */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Follow-Up Comment / Agenda
              </Label>
              <Textarea
                placeholder="Details of the discussion, client specific requirements, or call agenda..."
                value={followUpForm.comment}
                onChange={(e) => setFollowUpForm({ ...followUpForm, comment: e.target.value })}
                className="text-xs rounded-xl border-slate-200 dark:border-slate-700 min-h-[70px]"
              />
            </div>

            {/* Date & Time Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Date <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="date"
                  value={followUpForm.date}
                  onChange={(e) => setFollowUpForm({ ...followUpForm, date: e.target.value })}
                  required
                  className="text-xs rounded-xl border-slate-200 dark:border-slate-700 h-9.5"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Time <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="time"
                  value={followUpForm.time}
                  onChange={(e) => setFollowUpForm({ ...followUpForm, time: e.target.value })}
                  required
                  className="text-xs rounded-xl border-slate-200 dark:border-slate-700 h-9.5"
                />
              </div>
            </div>

            {/* Assign To & Priority Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Assign To <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={followUpForm.assignedTo}
                  onValueChange={(val) => setFollowUpForm({ ...followUpForm, assignedTo: val })}
                >
                  <SelectTrigger className="text-xs rounded-xl border-slate-200 dark:border-slate-700 h-9.5">
                    <SelectValue placeholder="Select advisor" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56">
                    {getActiveUsers(users).map((u: any) => (
                      <SelectItem key={u.id} value={u.id} className="text-xs">
                        {u.firstName} {u.lastName} ({u.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Priority</Label>
                <Select
                  value={followUpForm.priority}
                  onValueChange={(val) => setFollowUpForm({ ...followUpForm, priority: val as any })}
                >
                  <SelectTrigger className="text-xs rounded-xl border-slate-200 dark:border-slate-700 h-9.5">
                    <SelectValue placeholder="Priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Low" className="text-xs">Low</SelectItem>
                    <SelectItem value="Medium" className="text-xs">Medium</SelectItem>
                    <SelectItem value="High" className="text-xs">High</SelectItem>
                    <SelectItem value="Urgent" className="text-xs">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Reminder Notes */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Reminder Notes (Optional)
              </Label>
              <Input
                placeholder="Internal tips, reminder alarm notes, or special instructions..."
                value={followUpForm.reminderNotes}
                onChange={(e) => setFollowUpForm({ ...followUpForm, reminderNotes: e.target.value })}
                className="text-xs rounded-xl border-slate-200 dark:border-slate-700 h-9.5"
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFollowUpModalOpen(false)}
                className="rounded-xl border-slate-200 dark:border-slate-700 font-bold text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={followUpLoading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs px-5 gap-1.5 shadow-md"
              >
                {followUpLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{editingFollowUp ? "Update Follow-Up" : "Schedule Follow-Up"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Confirm Dialog */}
      <ConfirmDialog
        open={isBulkDeleteConfirmOpen}
        onOpenChange={setIsBulkDeleteConfirmOpen}
        title="Delete Selected Leads"
        description={`Are you sure you want to permanently delete the ${selectedLeadIds.length} selected leads from PostgreSQL? This action cannot be undone.`}
        confirmText={`Delete ${selectedLeadIds.length} Leads`}
        variant="destructive"
        onConfirm={executeBulkDelete}
        loading={deleteActionLoading}
      />

      {/* Single Delete Lead Confirm Dialog */}
      <ConfirmDialog
        open={!!leadToDelete}
        onOpenChange={(open) => !open && setLeadToDelete(null)}
        title="Delete Lead File"
        description="Are you positive you wish to permanently delete this inbound lead record and its activity histories from the database? This action cannot be undone."
        confirmText="Delete Lead"
        variant="destructive"
        onConfirm={executeDeleteSingleLead}
        loading={deleteActionLoading}
      />
    </div>
  );
}
