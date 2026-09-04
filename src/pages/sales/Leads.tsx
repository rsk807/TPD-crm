import React, { useState, useEffect, useMemo } from "react";
import { 
  Plus, 
  Search, 
  Filter, 
  Download, 
  LayoutGrid, 
  List, 
  MoreVertical,
  MoreHorizontal,
  Target,
  TrendingUp,
  CreditCard,
  User,
  Calendar,
  ChevronDown,
  Trash2,
  Edit2,
  CheckCircle2,
  Eye,
  Building2,
  Phone,
  FileText,
  XCircle,
  Clock,
  Briefcase,
  ExternalLink,
  Loader2,
  ChevronRight,
  Zap,
  ArrowRight,
  GripVertical,
  Globe,
  MessageSquare,
  Check,
  X
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, usePermission, isSuperAdmin } from "@/lib/AuthContext";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuGroup
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { ColumnVisibilityDropdown } from "@/components/shared/ColumnVisibilityDropdown";
import { resolveUserDisplay, registerGlobalEntities, sanitizeTimelineText, formatStructuredActivity, getActiveUsers } from "@/lib/resolvers";
import { DataPagination } from "@/components/common/DataPagination";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";

// DND Imports
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragOverEvent,
  DragEndEvent,
  defaultDropAnimationSideEffects,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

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

export default function LeadsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { can, canAccess } = usePermission();
  const canCreateLead = canAccess("lead.create");
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeLead, setActiveLead] = useState<any>(null);

  // Pagination state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filterStage = searchParams.get("stage");

  // Selection states & Users
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [agentSearch, setAgentSearch] = useState("");
  const [bulkStageOpen, setBulkStageOpen] = useState(false);
  const [selectedStage, setSelectedStage] = useState("");

  const [viewOpportunityOpen, setViewOpportunityOpen] = useState(false);
  const [viewingLead, setViewingLead] = useState<any>(null);

  const handleViewOpportunity = (lead: any) => {
    setViewingLead(lead);
    setViewOpportunityOpen(true);
  };

  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem("sales_leads_column_visibility");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          name: parsed.name !== undefined ? parsed.name : true,
          company: parsed.company !== undefined ? parsed.company : true,
          dpiitNumber: parsed.dpiitNumber !== undefined ? parsed.dpiitNumber : false,
          industryVertical: parsed.industryVertical !== undefined ? parsed.industryVertical : false,
          phone: parsed.phone !== undefined ? parsed.phone : true,
          altPhone: parsed.altPhone !== undefined ? parsed.altPhone : false,
          website: parsed.website !== undefined ? parsed.website : false,
          companyUrl: parsed.companyUrl !== undefined ? parsed.companyUrl : false,
          city: parsed.city !== undefined ? parsed.city : false,
          state: parsed.state !== undefined ? parsed.state : false,
          zipcode: parsed.zipcode !== undefined ? parsed.zipcode : false,
          linkedinUrl: parsed.linkedinUrl !== undefined ? parsed.linkedinUrl : false,
          email: parsed.email !== undefined ? parsed.email : true,
          owner: parsed.owner !== undefined ? parsed.owner : true,
          status: parsed.status !== undefined ? parsed.status : true,
        };
      } catch (e) {}
    }
    return {
      name: true,
      company: true,
      dpiitNumber: false,
      industryVertical: false,
      phone: true,
      altPhone: false,
      website: false,
      companyUrl: false,
      city: false,
      state: false,
      zipcode: false,
      linkedinUrl: false,
      email: true,
      owner: true,
      status: true,
    };
  });

  const LEAD_COLUMNS = [
    { key: "name", label: "Name" },
    { key: "company", label: "Company" },
    { key: "dpiitNumber", label: "DPIIT Number" },
    { key: "industryVertical", label: "Industry Vertical" },
    { key: "phone", label: "Phone" },
    { key: "altPhone", label: "Alternate Contact Number" },
    { key: "website", label: "Website" },
    { key: "companyUrl", label: "Company URL" },
    { key: "city", label: "City" },
    { key: "state", label: "State" },
    { key: "zipcode", label: "Zip / Postal Code" },
    { key: "linkedinUrl", label: "LinkedIn URL" },
    { key: "email", label: "Email" },
    { key: "owner", label: "Assigned To" },
    { key: "status", label: "Status" },
  ];

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const response = await api.get('/leads', { 
        limit: 100, 
        search,
        pipelineStage: filterStage ? filterStage.charAt(0).toUpperCase() + filterStage.slice(1) : undefined
      });
      if (response.success && response.data) {
        setLeads(response.data.items || []);
      }
    } catch (error) {
      toast.error("Failed to fetch opportunities");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSelectedLeadIds([]);
    setPage(1);
    fetchLeads();
  }, [search, filterStage]);

  const totalRecords = leads.length;
  const totalPages = Math.ceil(totalRecords / pageSize);

  useEffect(() => {
    if (page > 1 && page > totalPages && totalPages > 0) {
      setPage(1);
    }
  }, [page, totalPages]);

  const paginatedLeads = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return leads.slice(startIndex, startIndex + pageSize);
  }, [leads, page, pageSize]);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await api.get('/users');
        if (response.success && response.data) {
          setUsers(response.data || []);
          registerGlobalEntities(response.data, 'user');
        }
      } catch (error) {
        console.error("Failed to load users", error);
      }
    };
    fetchUsers();
  }, []);

  const canAssign = useMemo(() => {
    if (!user) return false;
    if (isSuperAdmin(user)) return true;
    return can('lead.assign') || can('lead.assign.all');
  }, [user, can]);

  const activeUsers = useMemo(() => getActiveUsers(users), [users]);

  const filteredUsers = useMemo(() => {
    return activeUsers.filter(u => 
      `${u.firstName || ""} ${u.lastName || ""}`.toLowerCase().includes(agentSearch.toLowerCase()) ||
      (u.email || "").toLowerCase().includes(agentSearch.toLowerCase())
    );
  }, [activeUsers, agentSearch]);

  const toggleSelectLead = (leadId: string) => {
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
    try {
      const response = await api.post('/leads/bulk-assign', {
        ids: selectedLeadIds,
        assignedUserId: selectedAgentId
      });
      if (response.success) {
        toast.success(`Assigned ${selectedLeadIds.length} leads successfully`);
        setBulkAssignOpen(false);
        setSelectedAgentId("");
        setAgentSearch("");
        setSelectedLeadIds([]);
        fetchLeads();
      } else {
        toast.error("Failed to assign leads");
      }
    } catch (error) {
      toast.error("An error occurred during bulk assignment");
    }
  };

  const handleBulkStageChange = async (stage: string) => {
    try {
      const response = await api.post('/leads/bulk-status', {
        ids: selectedLeadIds,
        pipelineStage: stage
      });
      if (response.success) {
        toast.success(`Stage updated for ${selectedLeadIds.length} leads`);
        setBulkStageOpen(false);
        setSelectedLeadIds([]);
        fetchLeads();
      } else {
        toast.error("Failed to update status");
      }
    } catch (error) {
      toast.error("An error occurred during stage update");
    }
  };

  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [leadToDelete, setLeadToDelete] = useState<any | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const handleBulkDelete = () => {
    if (selectedLeadIds.length === 0) return;
    setIsBulkDeleteOpen(true);
  };

  const executeBulkDelete = async () => {
    setDeleteLoading(true);
    try {
      const response = await api.post('/leads/bulk-delete', {
        ids: selectedLeadIds
      });
      if (response.success) {
        toast.success(`Deleted ${selectedLeadIds.length} leads successfully`);
        setSelectedLeadIds([]);
        setIsBulkDeleteOpen(false);
        fetchLeads();
      } else {
        toast.error("Failed to delete leads");
      }
    } catch (error) {
      toast.error("An error occurred during deletion");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleExport = (exportSelected = false) => {
    const listToExport = exportSelected ? leads.filter(l => selectedLeadIds.includes(l.id)) : leads;
    if (listToExport.length === 0) {
      toast.info("No leads available to export");
      return;
    }

    const headers = [
      "Title", 
      "Company", 
      "Contact Person", 
      "Email", 
      "Phone", 
      "Alternate Contact Number",
      "Website",
      "LinkedIn URL",
      "DPIIT Number",
      "Industry Vertical",
      "Priority", 
      "Pipeline Stage", 
      "Value", 
      "Assigned To"
    ];
    const rows = listToExport.map(l => [
      l.title || "",
      l.companyName || "",
      l.contactPerson || "",
      l.email || "",
      l.phone || "",
      l.altPhone || "",
      l.website || "",
      l.linkedinUrl || "",
      l.dpiitNumber || "",
      l.industryVertical || "",
      l.priority || "",
      l.pipelineStage || "",
      l.value || 0,
      l.assignedUser ? `${l.assignedUser.firstName} ${l.assignedUser.lastName}` : "Unassigned"
    ]);

    const csvContent = [headers.join(","), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `leads_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("CSV export downloaded successfully!");
  };

  const getLeadsByStage = (stageId: string) => {
    return leads.filter(lead => lead.pipelineStage === stageId)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  };

  const moveStage = async (leadId: string, newStage: string) => {
    try {
      const response = await api.patch(`/leads/${leadId}/stage`, { 
        pipelineStage: newStage,
        sortOrder: 0 // Default to top when manually triggered via menu
      });
      if (response.success) {
        setLeads(prev => prev.map(l => l.id === leadId ? { ...l, pipelineStage: newStage, sortOrder: 0 } : l));
        toast.success(`Opportunity moved to ${newStage}`);
      }
    } catch (error) {
      toast.error("Failed to update opportunity stage");
    }
  };

  const deleteLead = (leadOrId: any) => {
    const lead = typeof leadOrId === 'object' ? leadOrId : leads.find(l => l.id === leadOrId) || { id: leadOrId, title: 'this opportunity' };
    setLeadToDelete(lead);
  };

  const executeDeleteLead = async () => {
    if (!leadToDelete) return;
    setDeleteLoading(true);
    try {
      const response = await api.delete(`/leads/${leadToDelete.id}`);
      if (response.success) {
        setLeads(prev => prev.filter(l => l.id !== leadToDelete.id));
        toast.success("Opportunity deleted");
        setLeadToDelete(null);
      } else {
        toast.error(response.message || "Failed to delete opportunity");
      }
    } catch (error) {
      toast.error("Failed to delete opportunity");
    } finally {
      setDeleteLoading(false);
    }
  };

  // DND Handlers
  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const lead = leads.find((l) => l.id === active.id);
    setActiveLead(lead);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    if (activeId === overId) return;

    const isActiveInLeads = leads.some((l) => l.id === activeId);
    const isOverInLeads = leads.some((l) => l.id === overId);
    const isOverAColumn = STAGES.some((s) => s.id === overId);

    if (!isActiveInLeads) return;

    // Dragging over another card
    if (isOverInLeads) {
      setLeads((prev) => {
        const activeIndex = prev.findIndex((l) => l.id === activeId);
        const overIndex = prev.findIndex((l) => l.id === overId);
        const activeItem = prev[activeIndex];
        const overItem = prev[overIndex];

        if (activeItem.pipelineStage !== overItem.pipelineStage) {
          const newLeads = [...prev];
          newLeads[activeIndex] = { ...activeItem, pipelineStage: overItem.pipelineStage };
          return arrayMove(newLeads, activeIndex, overIndex);
        }

        return arrayMove(prev, activeIndex, overIndex);
      });
    }

    // Dragging over a column (empty area)
    if (isOverAColumn) {
      setLeads((prev) => {
        const activeIndex = prev.findIndex((l) => l.id === activeId);
        const activeItem = prev[activeIndex];
        const newLeads = [...prev];
        newLeads[activeIndex] = { ...activeItem, pipelineStage: overId as string };
        return newLeads;
      });
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveLead(null);

    if (!over) return;

    const leadId = active.id as string;
    const lead = leads.find(l => l.id === leadId);
    if (!lead) return;

    const newStage = lead.pipelineStage;
    
    // Calculate new order
    const stageItems = leads.filter(l => l.pipelineStage === newStage);
    const newOrder = stageItems.findIndex(l => l.id === leadId);

    try {
      // Optimistic set is already done in DragOver/DragEnd local state
      // Now persist to DB
      await api.patch(`/leads/${leadId}/stage`, {
        pipelineStage: newStage,
        sortOrder: newOrder
      });
      toast.success("Pipeline updated");
    } catch (error) {
      toast.error("Failed to sync pipeline");
      fetchLeads(); // Revert on failure
    }
  };

  if (loading && leads.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] gap-4">
        <Loader2 className="h-10 w-10 text-blue-600 animate-spin" />
        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest italic">Loading Pipeline...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100 italic">Opportunities Pipeline</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Manage and track your sales opportunities through the funnel.</p>
        </div>
        <div className="flex items-center gap-3">
          {can('lead.view') && (
            <Button onClick={() => handleExport(false)} variant="outline" className="dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200 font-bold h-10 px-4 rounded-lg shadow-sm gap-2">
              <Download className="h-4 w-4 text-slate-400" />
              <span>Export</span>
            </Button>
          )}
          {canCreateLead && (
            <Button 
              onClick={() => navigate('/sales/leads/new')}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-10 px-4 rounded-lg shadow-premium gap-2"
            >
              <Plus className="h-4 w-4" />
              <span>New Opportunity</span>
            </Button>
          )}
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-4 transition-all hover:translate-y-[-2px] hover:shadow-lg">
           <div className="h-12 w-12 rounded-2xl bg-blue-50 dark:bg-blue-600/10 flex items-center justify-center border border-blue-100 dark:border-blue-600/20">
             <Target className="h-6 w-6 text-blue-600 dark:text-blue-400" />
           </div>
           <div>
             <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest leading-none mb-1.5">Open Pipeline</p>
             <p className="text-xl font-bold text-slate-800 dark:text-slate-100 leading-none">{leads.length} Opportunities</p>
           </div>
        </Card>
        <Card className="p-4 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-4 transition-all hover:translate-y-[-2px] hover:shadow-lg">
           <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-600/10 flex items-center justify-center border border-emerald-100 dark:border-emerald-600/20">
             <TrendingUp className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
           </div>
           <div>
             <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest leading-none mb-1.5">Won This View</p>
             <p className="text-xl font-bold text-slate-800 dark:text-slate-100 leading-none">
                ${leads.filter(l => l.pipelineStage === 'Won').reduce((sum, l) => sum + (l.value || 0), 0).toLocaleString()}
             </p>
           </div>
        </Card>
        <Card className="p-4 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-4 transition-all hover:translate-y-[-2px] hover:shadow-lg">
           <div className="h-12 w-12 rounded-2xl bg-indigo-50 dark:bg-indigo-600/10 flex items-center justify-center border border-indigo-100 dark:border-indigo-600/20">
             <CreditCard className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
           </div>
           <div>
             <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest leading-none mb-1.5">Visible Value</p>
             <p className="text-xl font-bold text-slate-800 dark:text-slate-100 leading-none">
                ${leads.reduce((sum, l) => sum + (l.value || 0), 0).toLocaleString()}
             </p>
           </div>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 group w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
          <Input 
            placeholder="Search opportunities by title or company..." 
            className="pl-10 h-11 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl shadow-soft" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex bg-slate-100 dark:bg-slate-800/50 p-1 rounded-xl w-full md:w-auto">
          <Button 
            variant="ghost" 
            size="sm" 
            className={cn("flex-1 md:flex-none h-9 px-4 rounded-lg font-bold text-xs gap-2 transition-all", viewMode === "kanban" ? "bg-white dark:bg-slate-800 shadow-sm" : "text-slate-400")}
            onClick={() => setViewMode("kanban")}
          >
            <LayoutGrid className="h-4 w-4" />
            Kanban
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className={cn("flex-1 md:flex-none h-9 px-4 rounded-lg font-bold text-xs gap-2 transition-all", viewMode === "list" ? "bg-white dark:bg-slate-800 shadow-sm" : "text-slate-400")}
            onClick={() => setViewMode("list")}
          >
            <List className="h-4 w-4" />
            List
          </Button>
        </div>
        {viewMode === "list" && (
          <ColumnVisibilityDropdown 
            columns={LEAD_COLUMNS}
            visibleColumns={visibleColumns}
            onChange={setVisibleColumns}
            persistenceKey="sales_leads_column_visibility"
          />
        )}
        <Button variant="outline" className="h-11 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 dark:text-slate-300 rounded-xl px-4 gap-2 font-bold w-full md:w-auto">
          <Filter className="h-4 w-4 text-slate-400" />
          Filters
        </Button>
      </div>

      {/* Kanban Board */}
      {viewMode === "kanban" ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 overflow-x-auto h-[calc(100vh-340px)] min-h-[500px] lead-kanban-scroll pb-4">
            {STAGES.map(stage => (
              <KanbanColumn 
                key={stage.id} 
                stage={stage} 
                leads={getLeadsByStage(stage.id)} 
                navigate={navigate}
                moveStage={moveStage}
                deleteLead={deleteLead}
                onViewOpportunity={handleViewOpportunity}
              />
            ))}
          </div>
          <DragOverlay>
            {activeLead ? (
              <LeadCard 
                lead={activeLead} 
                className="opacity-90 shadow-2xl scale-105 border-blue-500 border-2" 
                isDragging 
                onViewOpportunity={handleViewOpportunity}
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <Card className="overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-soft dark:shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-sm">
                <tr className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700/50">
                  <th className="px-6 py-4 w-12 text-center">
                    <HeaderCheckbox 
                      checked={paginatedLeads.length > 0 && paginatedLeads.every(l => selectedLeadIds.includes(l.id))}
                      indeterminate={paginatedLeads.some(l => selectedLeadIds.includes(l.id)) && !paginatedLeads.every(l => selectedLeadIds.includes(l.id))}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  {visibleColumns.name && <th className="px-6 py-4">Name</th>}
                  {visibleColumns.company && <th className="px-6 py-4">Company</th>}
                  {visibleColumns.dpiitNumber && <th className="px-6 py-4">DPIIT Number</th>}
                  {visibleColumns.industryVertical && <th className="px-6 py-4">Industry Vertical</th>}
                  {visibleColumns.phone && <th className="px-6 py-4">Phone</th>}
                  {visibleColumns.altPhone && <th className="px-6 py-4">Alternate Contact Number</th>}
                  {visibleColumns.website && <th className="px-6 py-4">Website</th>}
                  {visibleColumns.companyUrl && <th className="px-6 py-4">Company URL</th>}
                  {visibleColumns.city && <th className="px-6 py-4">City</th>}
                  {visibleColumns.state && <th className="px-6 py-4">State</th>}
                  {visibleColumns.zipcode && <th className="px-6 py-4">Zip / Postal Code</th>}
                  {visibleColumns.linkedinUrl && <th className="px-6 py-4">LinkedIn URL</th>}
                  {visibleColumns.email && <th className="px-6 py-4">Email</th>}
                  {visibleColumns.owner && <th className="px-6 py-4">Assigned To</th>}
                  {visibleColumns.status && <th className="px-6 py-4">Status</th>}
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                {paginatedLeads.map((lead, rowIdx) => {
                  const isSelected = selectedLeadIds.includes(lead.id);
                  return (
                    <tr 
                      key={lead.id} 
                      className={cn(
                        "transition-colors group",
                        isSelected
                          ? "bg-blue-50/60 dark:bg-blue-900/20"
                          : rowIdx % 2 === 0
                            ? "hover:bg-blue-50/40 dark:hover:bg-blue-900/10"
                            : "bg-slate-50/50 dark:bg-slate-800/20 hover:bg-blue-50/40 dark:hover:bg-blue-900/10"
                      )}
                    >
                      <td className="px-6 py-5 text-center w-12">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectLead(lead.id)}
                          className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 h-4 w-4 bg-white dark:bg-[#1b171a] cursor-pointer"
                        />
                      </td>
                      {visibleColumns.name && (
                        <td className="px-6 py-5 cursor-pointer" onClick={() => navigate(`/sales/leads/${lead.id}/edit`)}>
                          <div className="flex flex-col">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 transition-colors uppercase tracking-tight">{lead.contactPerson || "No Name"}</p>
                              {lead.notes && (
                                <button 
                                  type="button"
                                  title={`Notes Available: ${sanitizeTimelineText(lead.notes).slice(0, 100)}...`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleViewOpportunity(lead);
                                  }}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20 text-[10px] font-bold hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-colors shrink-0"
                                >
                                  <MessageSquare className="h-3 w-3 shrink-0" />
                                  <span>Notes</span>
                                </button>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400 font-medium">{lead.title}</span>
                          </div>
                        </td>
                      )}
                      {visibleColumns.company && (
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-1.5">
                            <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                            <span className="text-sm text-slate-600 dark:text-slate-300">{lead.companyName || "—"}</span>
                          </div>
                        </td>
                      )}
                      {visibleColumns.dpiitNumber && (
                        <td className="px-6 py-5">
                          <span className="text-xs font-mono text-slate-600 dark:text-slate-400">{lead.dpiitNumber || "—"}</span>
                        </td>
                      )}
                      {visibleColumns.industryVertical && (
                        <td className="px-6 py-5">
                          <span className="text-xs text-slate-600 dark:text-slate-400">{lead.industryVertical || "—"}</span>
                        </td>
                      )}
                      {visibleColumns.phone && (
                        <td className="px-6 py-5">
                          <span className="text-xs text-slate-600 dark:text-slate-400">{lead.phone || "—"}</span>
                        </td>
                      )}
                      {visibleColumns.altPhone && (
                        <td className="px-6 py-5">
                          <span className="text-xs text-slate-600 dark:text-slate-400">{lead.altPhone || "—"}</span>
                        </td>
                      )}
                      {visibleColumns.website && (
                        <td className="px-6 py-5">
                          {lead.website ? (
                            <a 
                              href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="text-xs text-blue-650 hover:text-blue-700 hover:underline inline-flex items-center gap-1 font-bold"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {lead.website}
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      )}
                      {visibleColumns.companyUrl && (
                        <td className="px-6 py-5">
                          {lead.companyUrl ? (
                            <a 
                              href={lead.companyUrl.startsWith('http') ? lead.companyUrl : `https://${lead.companyUrl}`} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="text-xs text-blue-650 hover:text-blue-700 hover:underline inline-flex items-center gap-1 font-bold"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {lead.companyUrl}
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      )}
                      {visibleColumns.city && (
                        <td className="px-6 py-5">
                          <span className="text-xs text-slate-600 dark:text-slate-400 font-semibold">{lead.city || "—"}</span>
                        </td>
                      )}
                      {visibleColumns.state && (
                        <td className="px-6 py-5">
                          <span className="text-xs text-slate-600 dark:text-slate-400 font-semibold">{lead.state || "—"}</span>
                        </td>
                      )}
                      {visibleColumns.zipcode && (
                        <td className="px-6 py-5">
                          <span className="text-xs text-slate-600 dark:text-slate-400 font-semibold">{lead.zipcode || "—"}</span>
                        </td>
                      )}
                      {visibleColumns.linkedinUrl && (
                        <td className="px-6 py-5">
                          {lead.linkedinUrl ? (
                            <a 
                              href={lead.linkedinUrl.startsWith('http') ? lead.linkedinUrl : `https://${lead.linkedinUrl}`} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="text-xs text-blue-650 hover:text-blue-700 hover:underline inline-flex items-center gap-1 font-bold"
                              onClick={(e) => e.stopPropagation()}
                            >
                              LinkedIn
                            </a>
                          ) : (
                            <span className="text-xs text-slate-300">—</span>
                          )}
                        </td>
                      )}
                      {visibleColumns.email && (
                        <td className="px-6 py-5">
                          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{lead.email || "—"}</span>
                        </td>
                      )}
                      {visibleColumns.owner && (
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                               <AvatarFallback className="text-[8px] bg-slate-100 dark:bg-slate-800 text-slate-600">
                                 {lead.assignedUser ? `${lead.assignedUser.firstName?.[0]}${lead.assignedUser.lastName?.[0]}` : "?"}
                               </AvatarFallback>
                            </Avatar>
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                              {lead.assignedUser ? `${lead.assignedUser.firstName} ${lead.assignedUser.lastName}` : resolveUserDisplay(lead.assignedUserId, users, "Unassigned")}
                            </span>
                          </div>
                        </td>
                      )}
                      {visibleColumns.status && (
                        <td className="px-6 py-5">
                          <Badge className={cn(
                            "text-[10px] font-bold uppercase px-2 h-5 tracking-tighter border-none",
                            lead.pipelineStage === "Won" ? "bg-emerald-50 text-emerald-600" : 
                            lead.pipelineStage === "Lost" ? "bg-red-50 text-red-600" :
                            "bg-blue-50 text-blue-600"
                          )}>
                            {lead.pipelineStage}
                          </Badge>
                        </td>
                      )}
                      <td className="px-6 py-5 text-right">
                         <div className="flex items-center justify-end gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                            {(can('lead.view') || canAccess(['lead.update', 'lead.manage'])) && (
                              <Button 
                                onClick={() => handleViewOpportunity(lead)}
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-slate-500 hover:text-blue-600 hover:bg-slate-50 dark:hover:bg-white/5"
                                title="View Opportunity"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            )}
                            {canAccess(['lead.update', 'lead.manage']) && (
                              <Button 
                                onClick={() => navigate(`/sales/leads/${lead.id}/edit`)}
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-blue-650 hover:bg-blue-50 dark:hover:bg-blue-600/10"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {canAccess(['lead.update', 'lead.manage']) && (
                              <Button 
                                onClick={() => deleteLead(lead.id)}
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-red-550 hover:text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                         </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <DataPagination
            page={page}
            totalPages={totalPages}
            totalRecords={totalRecords}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </Card>
      )}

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

            {(can('lead.update') || canAccess(['lead.update', 'lead.manage'])) && (
              <Button 
                onClick={() => setBulkStageOpen(true)}
                size="sm" 
                variant="ghost" 
                className="hover:bg-stone-800 text-stone-200 hover:text-white font-semibold text-xs h-9 px-3 gap-1.5 focus:bg-stone-800"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Change Status
              </Button>
            )}

            {can('lead.view') && (
              <Button 
                onClick={() => handleExport(true)}
                size="sm" 
                variant="ghost" 
                className="hover:bg-stone-800 text-stone-200 hover:text-white font-semibold text-xs h-9 px-3 gap-1.5 focus:bg-stone-800"
              >
                <Download className="h-3.5 w-3.5 text-amber-400" />
                Export
              </Button>
            )}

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
        <DialogContent className="sm:max-w-[425px] bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-800 dark:text-slate-100 italic">Bulk Assign Opportunity Agent</DialogTitle>
            <DialogDescription className="text-slate-500 dark:text-slate-400 text-sm">
              Assign {selectedLeadIds.length} selected opportunities to a Sales Agent.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="relative group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
              <Input 
                placeholder="Search agents by name or email..." 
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
                  <div className="h-7 w-7 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500 text-xs font-bold">
                    ?
                  </div>
                  <span className="text-xs font-bold">Unassign Agent</span>
                </div>
                {selectedAgentId === "unassigned" && <Check className="h-4 w-4 text-blue-600" />}
              </div>

              {filteredUsers.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">No agents found</div>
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
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className="text-[9px] bg-blue-605 text-white font-bold">
                            {user.firstName?.[0] || ""}{user.lastName?.[0] || ""}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold">{user.firstName} {user.lastName}</span>
                          <span className="text-[10px] text-slate-400 font-medium">{user.email}</span>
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
              className="rounded-xl border-slate-200 font-bold text-xs"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleBulkAssign}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-premium px-5"
            >
              Assign Agent
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Change Stage Modal */}
      <Dialog open={bulkStageOpen} onOpenChange={setBulkStageOpen}>
        <DialogContent className="sm:max-w-[425px] bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-800 dark:text-slate-100 italic">Bulk Change Opportunity Stage</DialogTitle>
            <DialogDescription className="text-slate-500 dark:text-slate-400 text-sm">
              Update the pipeline stage for {selectedLeadIds.length} selected opportunities.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-2 py-4">
            {STAGES.map((stage) => {
              const isStageSelected = selectedStage === stage.id;
              return (
                <div 
                  key={stage.id}
                  onClick={() => setSelectedStage(stage.id)}
                  className={cn(
                    "p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all",
                    isStageSelected 
                      ? "border-blue-500 bg-blue-50/40 dark:bg-blue-900/15 text-blue-600" 
                      : "border-slate-150 dark:border-slate-800 bg-slate-50/20 dark:bg-white/[0.01] hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={cn("h-2.5 w-2.5 rounded-full bg-gradient-to-r", stage.color)} />
                    <span className="text-sm font-bold">{stage.name}</span>
                  </div>
                  {isStageSelected && <Check className="h-4 w-4 text-blue-600 font-black" />}
                </div>
              );
            })}
          </div>

          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setBulkStageOpen(false);
                setSelectedStage("");
              }}
              className="rounded-xl border-slate-200 font-bold text-xs"
            >
              Cancel
            </Button>
            <Button 
              onClick={() => handleBulkStageChange(selectedStage)}
              disabled={!selectedStage}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-premium px-5"
            >
              Update Stage
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Opportunity Modal */}
      <Dialog open={viewOpportunityOpen} onOpenChange={setViewOpportunityOpen}>
        <DialogContent className="sm:max-w-[650px] bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <span className="p-1 px-2.5 rounded-lg bg-blue-50/50 dark:bg-blue-600/15 text-blue-600 text-xs font-mono uppercase font-black">
                Opportunity Details
              </span>
            </DialogTitle>
            <DialogDescription className="text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider">
              Complete, read-only system summary of the pipeline node
            </DialogDescription>
          </DialogHeader>

          {viewingLead && (
            <div className="space-y-6 py-2">
              {/* Profile Card Header Style */}
              <div className="p-4 bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-slate-800 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                    {viewingLead.title || "No Title"}
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold">{viewingLead.companyName || "No Company"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-blue-50 text-blue-600 border-none font-bold text-xs px-2.5 py-1">
                    {viewingLead.pipelineStage || "New"}
                  </Badge>
                  <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-none font-mono text-xs px-2.5 py-1">
                    Value: ${viewingLead.value?.toLocaleString() || "0"}
                  </Badge>
                </div>
              </div>

              {/* Data Grid Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3.5 border border-slate-100 dark:border-slate-800 p-4 rounded-xl">
                  <h4 className="text-[10px] uppercase font-black tracking-[0.15em] text-slate-400">
                    Contact Details
                  </h4>
                  <div className="space-y-2">
                    <div>
                      <span className="text-[10px] block font-bold text-slate-400">Contact Person</span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {viewingLead.contactPerson || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-bold text-slate-400">Email Address</span>
                      <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {viewingLead.email || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-bold text-slate-400">Phone Number</span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {viewingLead.phone || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-bold text-slate-400">Alternative Phone</span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {viewingLead.altPhone || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-bold text-slate-400">LinkedIn Profile</span>
                      <span>
                        {viewingLead.linkedinUrl ? (
                          <a 
                            href={viewingLead.linkedinUrl.startsWith('http') ? viewingLead.linkedinUrl : `https://${viewingLead.linkedinUrl}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 mt-0.5"
                          >
                            Visit Profile <Target className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3.5 border border-slate-100 dark:border-slate-800 p-4 rounded-xl">
                  <h4 className="text-[10px] uppercase font-black tracking-[0.15em] text-slate-400">
                    Core Metadata & Corporate Info
                  </h4>
                  <div className="space-y-2">
                    <div>
                      <span className="text-[10px] block font-bold text-slate-400">DPIIT Number</span>
                      <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {viewingLead.dpiitNumber || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-bold text-slate-400">Industry Vertical</span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {viewingLead.industryVertical || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-bold text-slate-400">Business Website</span>
                      <span>
                        {viewingLead.website ? (
                          <a 
                            href={viewingLead.website.startsWith('http') ? viewingLead.website : `https://${viewingLead.website}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 mt-0.5"
                          >
                            {viewingLead.website} <Globe className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-bold text-slate-400">Company URL</span>
                      <span>
                        {viewingLead.companyUrl ? (
                          <a 
                            href={viewingLead.companyUrl.startsWith('http') ? viewingLead.companyUrl : `https://${viewingLead.companyUrl}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 mt-0.5"
                          >
                            {viewingLead.companyUrl} <Globe className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-bold text-slate-400">Creation Date</span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {new Date(viewingLead.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Physical Location Details */}
              <div className="space-y-3.5 border border-slate-100 dark:border-slate-800 p-4 rounded-xl">
                <h4 className="text-[10px] uppercase font-black tracking-[0.15em] text-slate-400">
                  Physical business Location
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                  <div className="md:col-span-3">
                    <span className="text-[10px] block font-bold text-slate-400">Business Address</span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {viewingLead.address || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] block font-bold text-slate-400">City</span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {viewingLead.city || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] block font-bold text-slate-400">State</span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {viewingLead.state || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] block font-bold text-slate-400">Zip/Postal Code</span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 key-mono">
                      {viewingLead.zipcode || "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Assignment Block */}
              <div className="p-4 border border-slate-100 dark:border-slate-800 rounded-xl flex items-center gap-3">
                <Avatar className="h-9 w-9">
                  <AvatarFallback className="text-xs bg-slate-200 dark:bg-slate-800 text-slate-700">
                    {viewingLead.assignedUser ? `${viewingLead.assignedUser.firstName?.[0]}${viewingLead.assignedUser.lastName?.[0]}` : "?"}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <span className="text-[10px] block font-bold text-slate-400">System Sales Advisor</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {viewingLead.assignedUser ? `${viewingLead.assignedUser.firstName} ${viewingLead.assignedUser.lastName}` : resolveUserDisplay(viewingLead.assignedUserId, users, "Unassigned")}
                  </span>
                </div>
              </div>

              {/* Notes & Activities Handover Details */}
              {viewingLead.notes && sanitizeTimelineText(viewingLead.notes) && (
                <div className="space-y-2.5 border border-slate-100 dark:border-slate-800 p-4 rounded-xl">
                  <h4 className="text-[10px] uppercase font-black tracking-[0.15em] text-slate-400">
                    Internal Handover Notes / Audit Timeline
                  </h4>
                  <pre className="text-xs font-medium leading-relaxed font-sans text-slate-600 dark:text-slate-300 bg-slate-50/50 dark:bg-white/[0.01] p-3 rounded-lg border border-slate-100 dark:border-slate-800 whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {sanitizeTimelineText(viewingLead.notes)}
                  </pre>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <Button onClick={() => setViewOpportunityOpen(false)} className="rounded-xl px-6 font-bold text-xs bg-blue-600 hover:bg-blue-700 text-white">
              Close Detail Panel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Confirm Dialog */}
      <ConfirmDialog
        open={isBulkDeleteOpen}
        onOpenChange={setIsBulkDeleteOpen}
        title="Delete Selected Opportunities"
        description={`Are you sure you want to permanently delete the ${selectedLeadIds.length} selected opportunities?`}
        confirmText={`Delete ${selectedLeadIds.length} Opportunities`}
        variant="destructive"
        onConfirm={executeBulkDelete}
        loading={deleteLoading}
      />

      {/* Single Opportunity Delete Dialog */}
      <ConfirmDialog
        open={!!leadToDelete}
        onOpenChange={(open) => !open && setLeadToDelete(null)}
        title="Delete Opportunity"
        description={`Are you sure you want to delete opportunity "${leadToDelete?.title}"? This action cannot be undone.`}
        confirmText="Delete Opportunity"
        variant="destructive"
        onConfirm={executeDeleteLead}
        loading={deleteLoading}
      />
    </div>
  );
}

// Sub-components for Kanban
function KanbanColumn({ stage, leads, navigate, moveStage, deleteLead, onViewOpportunity }: any) {
  const { setNodeRef } = useSortable({
    id: stage.id,
    data: {
      type: "Column",
      stage,
    },
  });

  return (
    <div ref={setNodeRef} className="flex-1 min-w-[300px] flex flex-col h-full">
      <div className={cn(
        "p-3 rounded-t-2xl border-x border-t border-slate-100 dark:border-slate-800 bg-gradient-to-r flex items-center justify-between",
        stage.color,
        "text-white shadow-md relative z-10"
      )}>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider">{stage.name}</span>
          <Badge className="bg-white/20 text-white border-none h-5 px-1.5 text-[10px] font-mono">{leads.length}</Badge>
        </div>
        <MoreHorizontal className="h-4 w-4 opacity-70" />
      </div>
      <div className="flex-1 bg-slate-50/50 dark:bg-slate-800/50 rounded-b-2xl border-x border-b border-slate-100 dark:border-slate-800 p-3 space-y-3 overflow-y-auto custom-scrollbar shadow-inner min-h-[150px]">
        <SortableContext items={leads.map((l: any) => l.id)} strategy={verticalListSortingStrategy}>
          {leads.map((lead: any) => (
            <SortableLeadCard 
              key={lead.id} 
              lead={lead} 
              navigate={navigate} 
              moveStage={moveStage} 
              deleteLead={deleteLead} 
              onViewOpportunity={onViewOpportunity}
            />
          ))}
        </SortableContext>
        <Button 
          onClick={() => navigate('/sales/leads/new')}
          variant="ghost" 
          className="w-full border-2 border-dashed border-slate-100 dark:border-slate-800 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-white/5 h-10 text-xs font-bold gap-2 rounded-xl"
        >
          <Plus className="h-4 w-4" />
          New
        </Button>
      </div>
    </div>
  );
}

function SortableLeadCard({ lead, navigate, moveStage, deleteLead, onViewOpportunity }: any) {
  const {
    setNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: lead.id,
    data: {
      type: "Lead",
      lead,
    },
  });

  const style = {
    transition,
    transform: CSS.Transform.toString(transform),
  };

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="opacity-30 p-3 border-2 border-dashed border-blue-400 bg-slate-50 rounded-xl h-[140px]"
      />
    );
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <LeadCard 
        lead={lead} 
        navigate={navigate} 
        moveStage={moveStage} 
        deleteLead={deleteLead} 
        onViewOpportunity={onViewOpportunity}
      />
    </div>
  );
}

function LeadCard({ lead, navigate, moveStage, deleteLead, className, isDragging, onViewOpportunity }: any) {
  const { can, canAccess } = usePermission();
  return (
    <Card className={cn(
      "p-3 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:shadow-md transition-all group border-l-4 border-l-transparent hover:border-l-blue-500",
      isDragging ? "cursor-grabbing" : "cursor-grab",
      className
    )}>
      <div className="flex items-start justify-between mb-3">
          <div className="flex flex-col gap-0.5">
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 transition-colors">{lead.title}</h4>
            <div className="flex items-center gap-1">
                <p className="text-[10px] text-slate-400 font-medium">{lead.companyName}</p>
            </div>
          </div>
          <div onPointerDown={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg">
                  <MoreVertical className="h-4 w-4 text-slate-400" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl overflow-hidden shadow-premium p-1.5 border-slate-100">
                {(can('lead.view') || canAccess(['lead.update', 'lead.manage'])) && (
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="text-[10px] font-black uppercase text-slate-400 px-2 py-1.5 tracking-widest">Management</DropdownMenuLabel>
                    {can('lead.view') && (
                      <DropdownMenuItem onClick={() => onViewOpportunity?.(lead)} className="rounded-lg text-xs font-bold gap-2 py-2.5 cursor-pointer">
                        <Eye className="h-4 w-4 text-slate-500" /> View Opportunity
                      </DropdownMenuItem>
                    )}
                    {canAccess(['lead.update', 'lead.manage']) && (
                      <DropdownMenuItem onClick={() => navigate(`/sales/leads/${lead.id}/edit`)} className="rounded-lg text-xs font-bold gap-2 py-2.5 cursor-pointer">
                        <Edit2 className="h-3.5 w-3.5 text-blue-500" /> Edit Details
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuGroup>
                )}
                
                {canAccess(['lead.update', 'lead.manage']) && (
                  <>
                    <DropdownMenuSeparator className="bg-slate-50 mx-1 my-1.5" />
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="text-[10px] font-black uppercase text-slate-400 px-2 py-1.5 tracking-widest">Pipeline Actions</DropdownMenuLabel>
                      
                      {STAGES.map(stage => (
                        <DropdownMenuItem 
                          key={stage.id}
                          onClick={() => moveStage(lead.id, stage.id)}
                          className={cn(
                            "rounded-lg text-xs font-bold gap-2 py-2.5",
                            lead.pipelineStage === stage.id ? "bg-slate-50 text-blue-600" : ""
                          )}
                        >
                          <ArrowRight className={cn("h-3.5 w-3.5", lead.pipelineStage === stage.id ? "text-blue-600" : "text-slate-300")} />
                          Move to {stage.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuGroup>
                  </>
                )}

                {can('lead.delete') && (
                  <>
                    <DropdownMenuSeparator className="bg-slate-50 mx-1 my-1.5" />
                    <DropdownMenuItem onClick={() => deleteLead(lead.id)} className="rounded-lg text-xs font-bold gap-2 text-red-500 hover:text-red-600 hover:bg-red-50 py-2.5 focus:bg-red-50 focus:text-red-600">
                      <Trash2 className="h-3.5 w-3.5" /> Delete Permanently
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        <Badge variant="outline" className={cn(
          "text-[9px] font-bold uppercase py-0 px-1.5 h-4 tracking-tighter border-none",
          lead.priority === "Urgent" ? "bg-red-50 text-red-600" :
          lead.priority === "High" ? "bg-orange-50 text-orange-600" :
          "bg-blue-50 text-blue-600"
        )}>
          {lead.priority}
        </Badge>
        <Badge variant="secondary" className="text-[9px] font-bold bg-slate-100 text-slate-500 dark:bg-slate-800/50 h-4 py-0 px-1.5 uppercase">{lead.source}</Badge>
        <Badge className="bg-blue-600 text-white text-[9px] h-4 py-0 px-1.5 border-none font-bold font-mono tracking-tighter">
          ${(lead.value || 0).toLocaleString()}
        </Badge>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-50 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <Avatar className="h-4 w-4 border border-white dark:border-slate-700">
            <AvatarFallback className="text-[8px] bg-blue-600 text-white">
              {lead.assignedUser ? `${lead.assignedUser.firstName?.[0]}${lead.assignedUser.lastName?.[0]}` : "?"}
            </AvatarFallback>
          </Avatar>
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
            {lead.assignedUser ? `${lead.assignedUser.firstName} ${lead.assignedUser.lastName}` : resolveUserDisplay(lead.assignedUserId, [], "Unassigned")}
          </span>
        </div>
        <div className="flex items-center gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
           {lead.pipelineStage !== "Won" && lead.pipelineStage !== "Lost" ? (
             canAccess(['lead.update', 'lead.manage']) ? (
               <>
                 <Button size="icon" variant="ghost" className="h-5 w-5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-md" onClick={() => moveStage(lead.id, "Won")}>
                   <CheckCircle2 className="h-3 w-3" />
                 </Button>
                 <Button size="icon" variant="ghost" className="h-5 w-5 bg-red-50 text-red-600 hover:bg-red-100 rounded-md" onClick={() => moveStage(lead.id, "Lost")}>
                   <XCircle className="h-3 w-3" />
                 </Button>
               </>
             ) : null
           ) : (
             <Badge variant="outline" className={cn(
               "text-[9px] font-bold uppercase h-4 px-1 border-none",
               lead.pipelineStage === "Won" ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
             )}>
               {lead.pipelineStage}
             </Badge>
           )}
        </div>
      </div>
    </Card>
  );
}
