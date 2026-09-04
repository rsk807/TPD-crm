import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
  Plus, 
  Search as SearchIcon, 
  Edit2, 
  Trash2, 
  Filter,
  Download,
  MoreVertical,
  Check,
  X,
  Palette,
  Calendar,
  Layers,
  RefreshCw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger, 
  DropdownMenuSeparator 
} from "@/components/ui/dropdown-menu";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

type FinanceCategory = {
  id: string;
  name: string;
  description?: string;
  type?: string;
  isActive?: boolean;
  active?: boolean;
  color?: string;
  createdAt: string;
};

export default function FinanceCategoriesPage() {
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<FinanceCategory | null>(null);
  const [loading, setLoading] = useState(true);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    type: "expense",
    isActive: true,
  });

  const loadCategories = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/categories");
      if (res.success && res.data) {
        setCategories(Array.isArray(res.data) ? res.data : []);
      }
    } catch (err) {
      toast.error("Failed to load categories from database");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Filter logic
  const filteredCategories = useMemo(() => {
    return categories.filter(c => 
      (c.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.description || "").toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [categories, searchQuery]);

  // Actions
  const handleAdd = () => {
    setEditingCategory(null);
    setFormData({ name: "", description: "", type: "expense", isActive: true });
    setIsModalOpen(true);
  };

  const handleEdit = (category: FinanceCategory) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      description: category.description || "",
      type: category.type || "expense",
      isActive: category.isActive !== undefined ? category.isActive : true,
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast.error("Category name is required");
      return;
    }

    try {
      if (editingCategory) {
        const res = await api.put(`/categories/${editingCategory.id}`, formData);
        if (res.success) {
          toast.success("Category updated in database");
          setIsModalOpen(false);
          loadCategories();
        } else {
          toast.error(res.message || "Failed to update category");
        }
      } else {
        const res = await api.post("/categories", formData);
        if (res.success) {
          toast.success("Category created in database");
          setIsModalOpen(false);
          loadCategories();
        } else {
          toast.error(res.message || "Failed to create category");
        }
      }
    } catch (e: any) {
      toast.error("Failed to save category");
    }
  };

  const [categoryToDelete, setCategoryToDelete] = useState<FinanceCategory | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const executeDelete = async () => {
    if (!categoryToDelete) return;
    setDeleteLoading(true);
    try {
      const res = await api.delete(`/categories/${categoryToDelete.id}`);
      if (res.success) {
        toast.success("Category deleted");
        setCategoryToDelete(null);
        loadCategories();
      } else {
        toast.error(res.message || "Failed to delete category");
      }
    } catch (e) {
      toast.error("Failed to delete category");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleToggleStatus = async (cat: FinanceCategory) => {
    const newStatus = !(cat.isActive !== false);
    try {
      const res = await api.put(`/categories/${cat.id}`, {
        name: cat.name,
        description: cat.description,
        type: cat.type,
        isActive: newStatus
      });
      if (res.success) {
        toast.success(`Category ${newStatus ? 'activated' : 'deactivated'}`);
        loadCategories();
      }
    } catch (e) {
      toast.error("Failed to update category status");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 font-jakarta italic pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <Layers className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100 italic">Expense Categories</h1>
            <p className="text-sm text-slate-500 font-medium italic">Configure taxonomy and classifications for expenses in PostgreSQL.</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            onClick={loadCategories}
            className="rounded-xl border-slate-200 gap-2 font-bold italic"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh
          </Button>

          <Button 
            onClick={handleAdd}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-11 px-6 rounded-xl shadow-premium gap-2 tracking-wide italic"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <Card className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft">
        <div className="p-4 flex items-center gap-4">
          <div className="relative flex-1 group">
            <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
            <Input 
              placeholder="Search categories by name or description..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 h-12 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-2xl shadow-soft font-medium italic focus-visible:ring-blue-600/20" 
            />
          </div>
        </div>
      </Card>

      {/* Categories Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400">
            Loading categories from database...
          </div>
        ) : filteredCategories.length > 0 ? (
          filteredCategories.map((c) => {
            const isActive = c.isActive !== false;
            return (
              <Card key={c.id} className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-soft hover:shadow-md transition-shadow overflow-hidden group">
                <div className="p-6 space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 font-bold text-lg">
                        {c.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100">{c.name}</h3>
                        <Badge variant="outline" className="text-[10px] uppercase font-bold text-slate-400 border-slate-200 mt-0.5">
                          {c.type || "Expense"}
                        </Badge>
                      </div>
                    </div>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 rounded-lg">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-xl italic font-bold">
                        <DropdownMenuItem onClick={() => handleEdit(c)} className="gap-2">
                          <Edit2 className="h-4 w-4 text-blue-600" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleToggleStatus(c)} className="gap-2">
                          <Switch checked={isActive} className="scale-75 pointer-events-none" />
                          {isActive ? "Deactivate" : "Activate"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setCategoryToDelete(c)} className="gap-2 text-rose-600">
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <p className="text-xs text-slate-500 line-clamp-2 min-h-[32px]">
                    {c.description || "No description provided."}
                  </p>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className={cn("font-bold", isActive ? "text-emerald-600" : "text-slate-400")}>
                      {isActive ? "Active" : "Inactive"}
                    </span>
                    <span className="text-slate-400 font-mono text-[10px]">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </Card>
            );
          })
        ) : (
          <div className="col-span-full py-16 text-center text-slate-400">
            No expense categories found. Click "Add Category" to create one.
          </div>
        )}
      </div>

      {/* Add / Edit Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="rounded-2xl font-jakarta italic">
          <DialogHeader>
            <DialogTitle>{editingCategory ? "Edit Category" : "Add New Category"}</DialogTitle>
            <DialogDescription>
              Specify category classification details stored in PostgreSQL.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-widest text-slate-500">Category Name*</Label>
              <Input 
                placeholder="e.g. Infrastructure, Software Licenses, Travel" 
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="rounded-xl border-slate-200"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-widest text-slate-500">Description</Label>
              <Textarea 
                placeholder="Brief description of this expense type..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="rounded-xl border-slate-200 min-h-[80px]"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <Label className="text-xs font-bold uppercase tracking-widest text-slate-500">Active Status</Label>
              <Switch 
                checked={formData.isActive} 
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)} className="rounded-xl">
              Cancel
            </Button>
            <Button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl">
              Save Category
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={!!categoryToDelete}
        onOpenChange={(open) => !open && setCategoryToDelete(null)}
        title="Delete Expense Category"
        description={`Are you sure you want to permanently delete category "${categoryToDelete?.name}" from PostgreSQL?`}
        confirmText="Delete Category"
        variant="destructive"
        onConfirm={executeDelete}
        loading={deleteLoading}
      />
    </div>
  );
}
