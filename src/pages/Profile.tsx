/**
 * Profile Management & Identity Configuration Page
 * 
 * Provides self-service profile updates (Name, Photo, Phone, Designation, Timezone, Password)
 * for all authenticated users with instant global identity propagation across the entire CRM.
 */

import React, { useState, useRef, useEffect } from "react";
import { 
  User, 
  Mail, 
  Phone, 
  Briefcase, 
  Globe, 
  Shield, 
  Lock, 
  Camera, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  KeyRound, 
  Building2, 
  MapPin, 
  Calendar, 
  Loader2, 
  Eye, 
  EyeOff,
  Sparkles,
  Info
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/lib/AuthContext";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { formatSafeText, formatSafeDate } from "@/lib/formatters";
import { resolveUserAvatar, resolveUserInitials, formatUserFullName } from "@/lib/resolvers";

const TIMEZONES = [
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST +5:30)" },
  { value: "America/New_York", label: "America/New York (EST/EDT -5:00)" },
  { value: "America/Chicago", label: "America/Chicago (CST/CDT -6:00)" },
  { value: "America/Denver", label: "America/Denver (MST/MDT -7:00)" },
  { value: "America/Los_Angeles", label: "America/Los Angeles (PST/PDT -8:00)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST +0:00)" },
  { value: "Europe/Paris", label: "Europe/Paris (CET/CEST +1:00)" },
  { value: "Europe/Berlin", label: "Europe/Berlin (CET/CEST +1:00)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST +4:00)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT +8:00)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (JST +9:00)" },
  { value: "Australia/Sydney", label: "Australia/Sydney (AEST/AEDT +10:00)" },
];

const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

export function ProfilePage() {
  const { user, updateUser, refreshUser, isAdmin } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check if current user possesses Admin or Super Admin privileges
  const canManagePassword = isAdmin || Boolean(user?.isSuperAdmin) || 
    (user?.roles || []).some((r: any) => ['super admin', 'admin'].includes((typeof r === 'string' ? r : r?.name || '').toLowerCase())) ||
    ['super admin', 'admin'].includes((user?.role || '').toLowerCase());

  // Profile Form State
  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [lastName, setLastName] = useState(user?.lastName || "");
  const [mobile, setMobile] = useState(user?.mobile || "");
  const [designation, setDesignation] = useState(user?.designation || "");
  const [timezone, setTimezone] = useState(user?.timezone || "UTC");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatar || null);

  // Security / Password State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  // UI Loading States
  const [savingProfile, setSavingProfile] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Synchronize state when user changes
  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || "");
      setLastName(user.lastName || "");
      setMobile(user.mobile || "");
      setDesignation(user.designation || "");
      setTimezone(user.timezone || "UTC");
      setAvatarPreview(user.avatar || null);
    }
  }, [user]);

  // Handle Avatar File Upload with strict validations
  const handleAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input value so same file can be re-selected if needed
    e.target.value = "";

    // 1. Validate File Format
    const fileType = file.type.toLowerCase();
    const fileName = file.name.toLowerCase();

    if (fileType.includes("svg") || fileName.endsWith(".svg")) {
      toast.error("SVG vector files are not permitted for avatar security. Please upload a JPG, PNG, or WebP image.");
      return;
    }

    if (fileType.includes("gif") || fileName.endsWith(".gif")) {
      toast.error("Animated GIF files are not supported. Please upload a JPG, PNG, or WebP image.");
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(fileType) && !fileName.match(/\.(jpg|jpeg|png|webp)$/i)) {
      toast.error(`Invalid file format (${file.type || "unknown"}). Allowed formats: JPG, JPEG, PNG, WEBP.`);
      return;
    }

    // 2. Validate File Size (<= 5MB)
    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      toast.error(`File is too large (${sizeMb} MB). Maximum allowed size is 5.00 MB.`);
      return;
    }

    // 3. Read File as Data URL and Upload
    try {
      setUploadingAvatar(true);
      const reader = new FileReader();

      reader.onload = async (event) => {
        const base64Data = event.target?.result as string;
        if (!base64Data) {
          toast.error("Failed to read image file.");
          setUploadingAvatar(false);
          return;
        }

        // Optimistic UI preview
        setAvatarPreview(base64Data);

        // Upload to Backend
        const res = await api.post("/auth/upload-avatar", { avatar: base64Data });
        if (res.success) {
          updateUser({ avatar: base64Data });
          toast.success("Profile photo updated successfully!");
        } else {
          setAvatarPreview(user?.avatar || null);
          toast.error(res.message || "Failed to update profile picture.");
        }
        setUploadingAvatar(false);
      };

      reader.onerror = () => {
        toast.error("Error reading image file.");
        setUploadingAvatar(false);
      };

      reader.readAsDataURL(file);
    } catch (err: any) {
      toast.error(err.message || "Avatar upload failed.");
      setUploadingAvatar(false);
    }
  };

  // Remove Avatar
  const handleRemoveAvatar = async () => {
    try {
      setUploadingAvatar(true);
      const res = await api.put("/auth/profile", { avatar: null });
      if (res.success) {
        setAvatarPreview(null);
        updateUser({ avatar: null });
        toast.success("Profile photo removed.");
      } else {
        toast.error(res.message || "Failed to remove avatar.");
      }
    } catch (err: any) {
      toast.error("Failed to remove avatar.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Handle Profile Details Save
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      toast.error("First name is required.");
      return;
    }

    try {
      setSavingProfile(true);
      const payload = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        mobile: mobile.trim(),
        designation: designation.trim(),
        timezone,
      };

      const res = await api.put("/auth/profile", payload);
      if (res.success && res.data) {
        // Update auth context state and broadcast 'profile-updated'
        updateUser(res.data);
        toast.success("Profile details saved successfully!");
      } else {
        toast.error(res.message || "Failed to save profile changes.");
      }
    } catch (err: any) {
      toast.error(err.message || "An unexpected error occurred while saving profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  // Handle Password Change
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error("Please enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match. Please verify.");
      return;
    }

    try {
      setUpdatingPassword(true);
      const res = await api.put("/auth/change-password", {
        currentPassword,
        newPassword,
      });

      if (res.success) {
        toast.success("Password updated successfully! Your account is secured.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        toast.error(res.message || "Failed to change password. Verify your current password.");
      }
    } catch (err: any) {
      toast.error(err.message || "Password update failed.");
    } finally {
      setUpdatingPassword(false);
    }
  };

  const currentInitials = user ? resolveUserInitials(user.id, [user]) : "U";
  const userFullName = user ? formatUserFullName({ firstName, lastName, email: user.email }) : "User";

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20 animate-in fade-in slide-in-from-bottom-3 duration-500">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              Account Profile
            </h1>
            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800 uppercase font-bold text-[10px] tracking-wider px-2.5 py-0.5">
              {user?.role || "Active User"}
            </Badge>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Manage your personal profile, credentials, and self-service account preferences.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Identity Snapshot & Avatar Card */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden rounded-2xl bg-white dark:bg-slate-900">
            <div className="h-28 bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500 relative" />
            <CardContent className="px-6 pb-6 pt-0 relative">
              <div className="flex flex-col items-center text-center -mt-14 mb-4">
                {/* Avatar with Upload Hover Trigger */}
                <div className="relative group">
                  <Avatar className="h-28 w-28 border-4 border-white dark:border-slate-900 shadow-xl ring-2 ring-slate-100 dark:ring-slate-800 transition-transform group-hover:scale-105">
                    <AvatarImage src={avatarPreview || ""} alt={userFullName} className="object-cover" />
                    <AvatarFallback className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white text-3xl font-extrabold uppercase">
                      {currentInitials}
                    </AvatarFallback>
                  </Avatar>

                  {/* Upload Overlay Button */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="absolute inset-0 rounded-full bg-black/40 text-white opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity duration-200 cursor-pointer backdrop-blur-[2px]"
                    title="Click to upload profile photo"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <>
                        <Camera className="h-6 w-6 mb-1" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">Change</span>
                      </>
                    )}
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleAvatarSelect}
                  />
                </div>

                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-4 leading-tight">
                  {userFullName}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                  {user?.email}
                </p>

                {designation && (
                  <Badge variant="secondary" className="mt-2 text-xs font-semibold px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    <Briefcase className="h-3 w-3 mr-1.5 text-slate-500" />
                    {designation}
                  </Badge>
                )}
              </div>

              <Separator className="my-4 dark:bg-slate-800" />

              {/* Avatar Action Buttons */}
              <div className="flex gap-2 justify-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="rounded-xl text-xs font-semibold h-9 px-3 border-slate-200 dark:border-slate-700"
                >
                  <Camera className="h-3.5 w-3.5 mr-1.5 text-blue-600" />
                  {avatarPreview ? "Replace Photo" : "Upload Photo"}
                </Button>
                {avatarPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveAvatar}
                    disabled={uploadingAvatar}
                    className="rounded-xl text-xs font-semibold h-9 px-3 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                    Remove
                  </Button>
                )}
              </div>

              <p className="text-[11px] text-slate-400 text-center mt-3 leading-relaxed">
                Allowed formats: JPG, PNG, WebP.<br />Maximum file size: 5 MB.
              </p>
            </CardContent>
          </Card>

          {/* Read-Only System Identity Card */}
          <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm rounded-2xl bg-white dark:bg-slate-900">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-800 dark:text-slate-200">
                <Shield className="h-4 w-4 text-indigo-600" />
                Organizational Context
              </CardTitle>
              <CardDescription className="text-xs">
                System-assigned enterprise properties
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 font-medium">Employee Code</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {user?.employeeCode || "—"}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 font-medium">Assigned Roles</span>
                <div className="flex flex-wrap gap-1 justify-end max-w-[180px]">
                  {(user?.roles || [user?.role]).map((r: any, i: number) => (
                    <Badge key={i} variant="outline" className="text-[10px] uppercase font-bold tracking-tight bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700">
                      {typeof r === 'string' ? r : r?.name || 'User'}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 font-medium">Department</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {user?.department?.name || "General"}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 font-medium">Account Created</span>
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  {formatSafeDate(user?.createdAt)}
                </span>
              </div>

              <div className="p-3 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 rounded-xl mt-3 flex items-start gap-2.5">
                <Info className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-tight">
                  Roles, permissions, and department memberships are governed by System Administrators.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Profile Edit & Security Forms */}
        <div className="lg:col-span-8 space-y-6">
          {/* Card 1: Personal Details */}
          <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm rounded-2xl bg-white dark:bg-slate-900">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg font-bold flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
                <User className="h-5 w-5 text-blue-600" />
                Personal Information
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 dark:text-slate-400">
                Update your display name and contact details. Identity changes propagate instantly across all CRM records.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="firstName" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      First Name <span className="text-rose-500">*</span>
                    </Label>
                    <Input
                      id="firstName"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="e.g. Sushant"
                      required
                      className="h-10 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="lastName" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Last Name
                    </Label>
                    <Input
                      id="lastName"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="e.g. Kumar"
                      className="h-10 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                      <span>Email Address</span>
                      <span className="text-[10px] text-slate-400 font-normal">System Locked</span>
                    </Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        id="email"
                        value={user?.email || ""}
                        disabled
                        className="h-10 pl-9 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-500 cursor-not-allowed font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="mobile" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Phone / Mobile Number
                    </Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        id="mobile"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="+1 (555) 000-0000"
                        className="h-10 pl-9 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="designation" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Job Title / Designation
                    </Label>
                    <div className="relative">
                      <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        id="designation"
                        value={designation}
                        onChange={(e) => setDesignation(e.target.value)}
                        placeholder="e.g. Senior Enterprise Account Executive"
                        className="h-10 pl-9 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="timezone" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Timezone Preference
                    </Label>
                    <Select value={timezone} onValueChange={setTimezone}>
                      <SelectTrigger id="timezone" className="h-10 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50">
                        <div className="flex items-center gap-2 truncate">
                          <Globe className="h-4 w-4 text-slate-400 shrink-0" />
                          <SelectValue placeholder="Select timezone" />
                        </div>
                      </SelectTrigger>
                      <SelectContent className="max-h-60 rounded-xl">
                        {TIMEZONES.map((tz) => (
                          <SelectItem key={tz.value} value={tz.value} className="text-xs">
                            {tz.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    disabled={savingProfile}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl h-10 px-6 shadow-md shadow-blue-600/10 transition-colors"
                  >
                    {savingProfile ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Saving Profile...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                        Save Profile Changes
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Card 2: Security & Password Update */}
          <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm rounded-2xl bg-white dark:bg-slate-900">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-bold flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
                  {canManagePassword ? (
                    <KeyRound className="h-5 w-5 text-amber-600" />
                  ) : (
                    <Lock className="h-5 w-5 text-slate-400" />
                  )}
                  Security & Password
                </CardTitle>
                {!canManagePassword && (
                  <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-tight bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700">
                    <Lock className="h-3 w-3 mr-1 text-slate-400" />
                    Restricted
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs text-slate-500 dark:text-slate-400">
                {canManagePassword
                  ? "Update your account password. Requires verification of your current password for security."
                  : "Password management is restricted to System Administrators."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {canManagePassword ? (
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="currentPassword" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Current Password <span className="text-rose-500">*</span>
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        id="currentPassword"
                        type={showCurrentPassword ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                        required
                        className="h-10 pl-9 pr-10 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="newPassword" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        New Password <span className="text-rose-500">*</span>
                      </Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          id="newPassword"
                          type={showNewPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min 6 characters"
                          required
                          className="h-10 pl-9 pr-10 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="confirmPassword" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Confirm New Password <span className="text-rose-500">*</span>
                      </Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          id="confirmPassword"
                          type={showNewPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter new password"
                          required
                          className="h-10 pl-9 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      disabled={updatingPassword || !currentPassword || !newPassword}
                      variant="outline"
                      className="border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold rounded-xl h-10 px-6 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      {updatingPassword ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Updating Password...
                        </>
                      ) : (
                        <>
                          <KeyRound className="h-4 w-4 mr-2 text-amber-600" />
                          Update Password
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="currentPasswordDisabled" className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                      <span>Current Password</span>
                      <span className="text-[10px] text-slate-400 font-normal">Locked</span>
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        id="currentPasswordDisabled"
                        type="password"
                        value="••••••••••••"
                        disabled
                        className="h-10 pl-9 pr-10 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-500 cursor-not-allowed font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="newPasswordDisabled" className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                        <span>New Password</span>
                        <span className="text-[10px] text-slate-400 font-normal">Locked</span>
                      </Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          id="newPasswordDisabled"
                          type="password"
                          value="••••••••••••"
                          disabled
                          className="h-10 pl-9 pr-10 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-500 cursor-not-allowed font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="confirmPasswordDisabled" className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                        <span>Confirm New Password</span>
                        <span className="text-[10px] text-slate-400 font-normal">Locked</span>
                      </Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          id="confirmPasswordDisabled"
                          type="password"
                          value="••••••••••••"
                          disabled
                          className="h-10 pl-9 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-500 cursor-not-allowed font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 rounded-xl mt-3 flex items-start gap-2.5">
                    <Info className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-tight">
                      Password management is restricted to System Administrators. Please contact your system administrator or submit a password reset request to change your credentials.
                    </p>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button
                      type="button"
                      disabled
                      variant="outline"
                      className="border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed font-bold rounded-xl h-10 px-6 bg-slate-50 dark:bg-slate-800/40"
                    >
                      <Lock className="h-4 w-4 mr-2 text-slate-400" />
                      Update Password (Restricted)
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;
