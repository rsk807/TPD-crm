import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MapPin, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

export interface CreateLocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (location: { id: string; name: string; address?: string; status?: string }) => void;
}

const LOCATION_TYPES = [
  { value: "Head Office", label: "Head Office" },
  { value: "Branch Office", label: "Branch Office" },
  { value: "Remote", label: "Remote Workspace" },
  { value: "Client Site", label: "Client Site" },
];

export function CreateLocationDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateLocationDialogProps) {
  const [name, setName] = useState("");
  const [locationType, setLocationType] = useState("Branch Office");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Location name is required");
      return;
    }

    setSubmitting(true);
    try {
      const fullAddress = address.trim() 
        ? `${locationType} - ${address.trim()}` 
        : `${locationType}`;

      const res = await api.post("/locations", {
        name: trimmedName,
        address: fullAddress,
        status: "Active",
        isActive: true,
      });

      if (res.success && res.data) {
        toast.success(`Location "${trimmedName}" created successfully`);
        onCreated?.(res.data);
        handleClose();
      } else {
        toast.error(res.error || res.message || "Failed to create location");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "An error occurred while creating location");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setName("");
    setLocationType("Branch Office");
    setAddress("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        overlayClassName="z-[200] bg-black/50 backdrop-blur-xs"
        className="z-[210] sm:max-w-[480px] p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-200 dark:border-indigo-900/50">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Add Location
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                Add a new sitting location or office branch.
              </DialogDescription>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Location Name *
              </Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Hyderabad Branch, Cyber Hub, Pune Office"
                className="h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/10"
                autoFocus
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Location Type
              </Label>
              <Select value={locationType} onValueChange={setLocationType}>
                <SelectTrigger className="h-11 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                  <SelectValue placeholder="Select Location Type" />
                </SelectTrigger>
                <SelectContent>
                  {LOCATION_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Address / Floor / Details (Optional)
              </Label>
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. 5th Floor, Tower B, HITEC City"
                className="h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/10"
              />
            </div>
          </div>

          <DialogFooter className="flex flex-row items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 -mx-6 -mb-6 px-6 pb-6 bg-transparent">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={submitting}
              className="h-10 px-5 rounded-xl font-semibold border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || !name.trim()}
              className="h-10 px-6 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20"
            >
              {submitting ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating...</span>
                </div>
              ) : (
                "Create Location"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
