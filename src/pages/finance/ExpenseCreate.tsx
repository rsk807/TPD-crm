import React, { useState, useEffect } from "react";
import {
  ArrowLeft,
  Save,
  Upload,
  FileText,
  DollarSign,
  Calendar as CalendarIcon,
  Tag,
  CreditCard,
  FileCheck,
  Trash2,
  Building2
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

type FinanceCategory = {
  id: string;
  name: string;
  color?: string;
  type?: string;
};

type Vendor = {
  id: string;
  name: string;
};

const PAYMENT_METHODS = [
  "Credit Card",
  "Bank Transfer",
  "Cash",
  "PayPal",
  "Debit Card",
  "Corporate Card",
  "Direct Debit"
];

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "JPY", "CAD", "AUD"];

export default function ExpenseCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;

  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [receiptBase64, setReceiptBase64] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    description: "",
    amount: 0,
    currency: "USD",
    expenseDate: new Date().toISOString().split('T')[0],
    categoryId: "",
    merchant: "",
    paymentMethod: "Credit Card",
    reference: "",
    status: "draft",
  });

  // Load Categories and Vendors from backend
  useEffect(() => {
    const loadDependencies = async () => {
      try {
        const [catsRes, vendorsRes] = await Promise.all([
          api.get("/categories"),
          api.get("/vendors")
        ]);

        if (catsRes.success && catsRes.data) {
          const cats = Array.isArray(catsRes.data) ? catsRes.data : [];
          setCategories(cats);
          if (cats.length > 0 && !formData.categoryId) {
            setFormData(prev => ({ ...prev, categoryId: cats[0].id }));
          }
        }

        if (vendorsRes.success && vendorsRes.data) {
          const vList = Array.isArray(vendorsRes.data) ? vendorsRes.data : (vendorsRes.data.items || []);
          setVendors(vList);
        }

        if (isEditing && id) {
          const expRes = await api.get(`/expenses/${id}`);
          if (expRes.success && expRes.data) {
            const exp = expRes.data;
            setFormData({
              description: exp.description || "",
              amount: exp.amount || 0,
              currency: exp.currency || "USD",
              expenseDate: exp.date ? new Date(exp.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
              categoryId: exp.categoryId || "",
              merchant: exp.merchant || "",
              paymentMethod: exp.paymentMethod || "Credit Card",
              reference: exp.reference || "",
              status: exp.status || "draft",
            });
            if (exp.receiptUrl) {
              setReceiptBase64(exp.receiptUrl);
            }
          }
        }
      } catch {
        toast.error("Failed to load expense form dependencies");
      }
    };

    loadDependencies();
  }, [id, isEditing]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = new Set(["image/png", "image/jpeg", "image/webp", "application/pdf"]);
    if (file.type && !allowedTypes.has(file.type)) {
      toast.error("Only PNG, JPEG, WebP images or PDF receipts are allowed");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Receipt file exceeds the 5 MB limit");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setReceiptBase64(reader.result as string);
      toast.success("Receipt uploaded successfully");
    };
    reader.readAsDataURL(file);
  };

  const removeReceipt = () => {
    setReceiptBase64(null);
    toast.info("Receipt removed");
  };

  const handleSave = async () => {
    if (!formData.description || !formData.amount || !formData.expenseDate || !formData.categoryId) {
      toast.error("Please fill in all required fields marked with *");
      return;
    }

    setLoading(true);

    try {
      const payload = {
        description: formData.description,
        amount: Number(formData.amount),
        date: formData.expenseDate,
        categoryId: formData.categoryId,
        merchant: formData.merchant || undefined,
        paymentMethod: formData.paymentMethod,
        reference: formData.reference || undefined,
        status: formData.status.toLowerCase(),
        receiptUrl: receiptBase64 || undefined,
      };

      if (isEditing) {
        const res = await api.put(`/expenses/${id}`, payload);
        if (res.success) {
          toast.success("Expense updated in PostgreSQL database");
          navigate("/finance/expenses");
        } else {
          toast.error(res.message || "Failed to update expense");
        }
      } else {
        const res = await api.post("/expenses", payload);
        if (res.success) {
          toast.success("Expense created in PostgreSQL database");
          navigate("/finance/expenses");
        } else {
          toast.error(res.message || "Failed to create expense");
        }
      }
    } catch (e: any) {
      toast.error(e?.message || "Failed to save expense");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500 pb-20 font-jakarta italic">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => navigate("/finance/expenses")}
            className="rounded-xl hover:bg-slate-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold italic tracking-tight">{isEditing ? "Edit Expense" : "Add New Expense"}</h1>
            <p className="text-slate-500 text-sm italic">Fill in the details for the PostgreSQL financial record.</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            onClick={() => navigate("/finance/expenses")}
            className="rounded-xl h-11 px-6 font-bold italic border-slate-200"
          >
            Cancel
          </Button>
          <Button 
            onClick={handleSave}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-11 px-8 font-bold italic shadow-premium gap-2"
          >
            <Save className="h-4 w-4" />
            {isEditing ? "Update Expense" : "Save Expense"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Form Fields */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-soft overflow-hidden">
            <CardContent className="p-6 space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                    <FileText className="h-3 w-3" />
                    Description*
                  </Label>
                  <Textarea 
                    placeholder="Briefly describe what this expense is for..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="min-h-[100px] rounded-xl border-slate-200 italic focus:ring-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                      <DollarSign className="h-3 w-3" />
                      Amount*
                    </Label>
                    <div className="flex gap-2">
                      <Select 
                        value={formData.currency} 
                        onValueChange={(val) => setFormData({ ...formData, currency: val })}
                      >
                        <SelectTrigger className="w-24 rounded-xl border-slate-200 font-bold">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl font-bold">
                          {CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Input 
                        type="number"
                        placeholder="0.00"
                        value={formData.amount || ""}
                        onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
                        className="rounded-xl border-slate-200 font-mono font-bold italic"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                      <CalendarIcon className="h-3 w-3" />
                      Expense Date*
                    </Label>
                    <Input 
                      type="date"
                      value={formData.expenseDate}
                      onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
                      className="rounded-xl border-slate-200 italic shadow-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                      <Tag className="h-3 w-3" />
                      Category*
                    </Label>
                    <Select 
                      value={formData.categoryId} 
                      onValueChange={(val) => setFormData({ ...formData, categoryId: val })}
                    >
                      <SelectTrigger className="rounded-xl border-slate-200 italic">
                        <SelectValue placeholder="Select Category" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl italic">
                        {categories.map(c => (
                          <SelectItem key={c.id} value={c.id} className="flex items-center gap-2 italic">
                            {c.name}
                          </SelectItem>
                        ))}
                        {categories.length === 0 && <SelectItem value="none" disabled>No categories in database</SelectItem>}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                      <CreditCard className="h-3 w-3" />
                      Payment Method*
                    </Label>
                    <Select 
                      value={formData.paymentMethod} 
                      onValueChange={(val) => setFormData({ ...formData, paymentMethod: val })}
                    >
                      <SelectTrigger className="rounded-xl border-slate-200 italic">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl italic">
                        {PAYMENT_METHODS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                      <Building2 className="h-3 w-3" />
                      Merchant / Vendor
                    </Label>
                    <Input 
                      placeholder="e.g. AWS, Dell, Office Supplies"
                      value={formData.merchant}
                      onChange={(e) => setFormData({ ...formData, merchant: e.target.value })}
                      className="rounded-xl border-slate-200 italic text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                      <FileCheck className="h-3 w-3" />
                      Reference #
                    </Label>
                    <Input 
                      placeholder="e.g. INV-2026-001"
                      value={formData.reference}
                      onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                      className="rounded-xl border-slate-200 italic font-mono text-sm"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Controls */}
        <div className="space-y-6">
          {/* Status Select */}
          <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-soft">
            <CardContent className="p-5 space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest text-slate-500">Submission Status</Label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                  {["draft", "approved", "rejected"].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setFormData({ ...formData, status: s })}
                      className={cn(
                        "py-2 text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all",
                        formData.status === s 
                          ? s === "approved" ? "bg-emerald-500 text-white shadow-sm" : 
                            s === "rejected" ? "bg-rose-500 text-white shadow-sm" : 
                            "bg-slate-500 text-white shadow-sm"
                          : "text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-white/10"
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Receipt Upload */}
          <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-soft overflow-hidden">
            <div className="p-4 bg-slate-100/50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
               <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2 italic">
                 <Upload className="h-3.5 w-3.5" />
                 Receipt / attachment
               </h3>
            </div>
            <CardContent className="p-5">
               {receiptBase64 ? (
                 <div className="space-y-4 animate-in zoom-in-95 duration-300">
                    <div className="relative group aspect-square rounded-2xl overflow-hidden border border-slate-200 shadow-inner bg-slate-50">
                       <img src={receiptBase64} alt="Receipt" className="w-full h-full object-contain" />
                       <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <Button 
                            variant="destructive" 
                            size="icon" 
                            onClick={removeReceipt}
                            className="rounded-full h-10 w-10 shadow-lg"
                          >
                            <Trash2 className="h-5 w-5" />
                          </Button>
                       </div>
                    </div>
                    <p className="text-[10px] text-center text-slate-400 font-medium italic">Attachment uploaded</p>
                 </div>
               ) : (
                 <label className="flex flex-col items-center justify-center py-10 px-4 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl cursor-pointer hover:border-blue-400 hover:bg-blue-50/10 transition-all group">
                    <div className="h-12 w-12 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                       <Upload className="h-6 w-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1">Click to Upload</span>
                    <span className="text-[9px] text-slate-400 italic">PNG, JPG, PDF up to 5MB</span>
                    <input type="file" className="hidden" accept="image/*,application/pdf" onChange={handleFileChange} />
                 </label>
               )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
