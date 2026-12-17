import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { 
  CheckCircle2, 
  Quote,
  Eye,
  EyeOff
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/AuthContext";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Password reset request state
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [isResetSubmitting, setIsResetSubmitting] = useState(false);

  // Prevent vertical scrollbar on login page
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    if (user) {
      navigate("/dashboard");
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const success = await login({ email, password });
      if (success) {
        toast.success("Welcome back!");
        navigate("/dashboard");
      } else {
        toast.error("Invalid email or password");
      }
    } catch {
      toast.error("An error occurred during login");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) {
      toast.error("Please enter your email address");
      return;
    }
    setIsResetSubmitting(true);

    try {
      const response = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resetEmail }),
      });
      const res = await response.json().catch(() => ({}));

      if (response.ok && res.success) {
        toast.success(res.message || "Password reset request submitted");
        setResetDialogOpen(false);
        setResetEmail("");
      } else {
        toast.error(res.message || res.error || "Failed to submit reset request");
      }
    } catch {
      toast.error("Network error while requesting password reset");
    } finally {
      setIsResetSubmitting(false);
    }
  };

  return (
    <div className="h-screen min-h-[100dvh] max-h-screen w-full grid lg:grid-cols-2 bg-slate-50 dark:bg-slate-950 overflow-hidden box-border">
      {/* Left Pane - Premium Enterprise Hero & Capabilities */}
      <div className="hidden lg:flex flex-col bg-slate-950 text-white p-6 lg:p-8 xl:p-9 justify-between relative overflow-hidden h-full max-h-screen border-r border-slate-800/60 box-border">
        {/* Abstract Enterprise Ambient Lighting & Pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none opacity-80" />
        <div className="absolute top-0 right-0 w-[450px] h-[450px] bg-gradient-to-bl from-blue-600/25 via-indigo-600/15 to-transparent rounded-full blur-[110px] -translate-y-1/3 translate-x-1/3 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-gradient-to-tr from-sky-600/20 via-blue-600/10 to-transparent rounded-full blur-[90px] translate-y-1/3 -translate-x-1/3 pointer-events-none" />

        <div className="relative z-10 flex flex-col justify-between">
          {/* Official TPD Circular Logo & Brand Header */}
          <div className="flex items-center gap-2.5 mb-4 lg:mb-5">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full blur-sm opacity-60 group-hover:opacity-100 transition duration-300 pointer-events-none" />
              <div className="relative h-10 w-10 rounded-full bg-slate-900/90 p-1 border border-white/20 backdrop-blur-md flex items-center justify-center overflow-hidden shadow-lg shadow-blue-500/20">
                <img 
                  src="/logo.png" 
                  alt="TPD Logo" 
                  className="w-full h-full object-contain rounded-full"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                    const parent = target.parentElement;
                    if (parent && !parent.querySelector('.fallback-logo')) {
                      const fallback = document.createElement('div');
                      fallback.className = 'fallback-logo h-full w-full rounded-full bg-blue-600 flex items-center justify-center text-white font-black text-sm';
                      fallback.innerText = 'T';
                      parent.appendChild(fallback);
                    }
                  }}
                />
              </div>
            </div>
            <span className="text-lg font-bold tracking-tight text-white flex items-center gap-1">
              TPD<span className="text-blue-400 font-extrabold">_CRM</span>
            </span>
          </div>
          
          {/* Hero Content */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="space-y-2.5 max-w-lg"
          >
            <h1 className="text-2xl lg:text-3xl xl:text-[2.25rem] font-bold leading-[1.14] tracking-tight text-white">
              Manage your business with{" "}
              <span className="bg-gradient-to-r from-blue-400 via-sky-400 to-indigo-400 bg-clip-text text-transparent">
                precision.
              </span>
            </h1>
            <p className="text-slate-400 text-xs lg:text-[0.875rem] leading-normal">
              The ultimate SaaS CRM + ERP hybrid for modern enterprises. Scalable, secure, and engineered for high-performance teams.
            </p>
            
            {/* Feature List */}
            <ul className="space-y-2 pt-1">
              {[
                "Advanced Sales Pipeline & Kanban",
                "Automated Financial Workflows",
                "Real-time Inventory Tracking",
                "AI-Powered Insights & Analytics"
              ].map((feature, idx) => (
                <li 
                  key={idx} 
                  className="group flex items-center gap-2.5 text-slate-300 text-xs lg:text-[13px] font-medium tracking-wide transition-transform duration-200 hover:translate-x-0.5"
                >
                  <div className="h-5 w-5 rounded-md bg-blue-500/15 border border-blue-400/25 flex items-center justify-center shrink-0 shadow-sm shadow-blue-500/20 group-hover:bg-blue-500/25 transition-colors">
                    <CheckCircle2 className="h-3 w-3 text-blue-400" />
                  </div>
                  <span className="group-hover:text-white transition-colors">{feature}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        {/* Testimonial Card */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25 }}
          className="relative z-10 bg-slate-900/60 backdrop-blur-xl border border-white/[0.08] p-3.5 sm:p-4 rounded-xl shadow-xl shadow-black/30 mt-3 h-auto min-h-fit overflow-visible before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-blue-500/30 before:to-transparent"
        >
          <Quote className="h-4 w-4 text-blue-400 mb-1.5 opacity-70" />
          <p className="text-[11.5px] sm:text-xs italic text-slate-200 mb-2.5 font-light leading-relaxed break-words">
            "TPD_CRM transformed how we handle our sales cycle. The pipeline visibility and automated invoicing saved our team 20+ hours a week."
          </p>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 ring-1 ring-white/20 flex items-center justify-center font-bold text-[10px] text-white shadow-sm shrink-0">
              JD
            </div>
            <div>
              <p className="font-semibold text-[11px] text-white leading-tight">John Doe</p>
              <p className="text-[10px] text-slate-400 font-medium leading-tight">CEO, TechFlow Solutions</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Right Pane - Enterprise Login Card */}
      <div className="flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-slate-50 dark:bg-slate-950 h-full max-h-screen overflow-y-auto lg:overflow-hidden box-border">
        <motion.div
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          className="w-full max-w-[390px] p-6 sm:p-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.08),0_1px_3px_rgba(0,0,0,0.04)] rounded-2xl my-auto relative overflow-hidden"
        >
          {/* Top Brand Accent Line */}
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600" />

          {/* Welcome Text */}
          <div className="text-center mb-5 pt-0.5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Welcome Back</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Access your secure enterprise dashboard</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="email" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Email Address</Label>
                <Input 
                  id="email" 
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com" 
                  required
                  className="h-10 bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 transition-all duration-150"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between items-center">
                   <Label htmlFor="password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Password</Label>
                   <Button 
                    type="button"
                    variant="link" 
                    onClick={() => {
                      setResetEmail(email);
                      setResetDialogOpen(true);
                    }}
                    className="p-0 h-auto text-[10.5px] text-blue-600 dark:text-blue-400 font-bold tracking-tight hover:text-blue-700 dark:hover:text-blue-300"
                  >
                    Forgot Password?
                  </Button>
                </div>
                <div className="relative flex items-center">
                  <Input 
                    id="password" 
                    type={showPassword ? "text" : "password"} 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••" 
                    required
                    className="h-10 bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl pl-3 pr-10 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 transition-all duration-150"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-0.5">
                <Checkbox id="remember" className="rounded-md border-slate-300 dark:border-slate-600 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600" />
                <label htmlFor="remember" className="text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer select-none">Remember this session</label>
              </div>

              <Button 
                type="submit"
                disabled={isSubmitting}
                className="w-full h-10 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-md shadow-blue-600/25 hover:shadow-blue-600/35 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150 mt-1"
              >
                {isSubmitting ? "Authenticating..." : "Sign In to Dashboard"}
              </Button>
            </div>
          </form>

          {/* Footer Notice */}
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
            <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-relaxed italic">
              Access restricted to authorized personnel only. All activities are monitored and logged for security compliance.
            </p>
          </div>
        </motion.div>
      </div>

      {/* Password Reset Request Dialog */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 dark:text-slate-100">Request Password Reset</DialogTitle>
            <DialogDescription className="text-sm text-slate-500 dark:text-slate-400">
              Enter your registered email address. Administrators will be notified to review and approve your request.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRequestPasswordReset} className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="reset-email" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Your Email Address</Label>
              <Input
                id="reset-email"
                type="email"
                placeholder="name@company.com"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                required
                className="h-10 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetDialogOpen(false)}
                className="rounded-xl border-slate-200 dark:border-slate-700"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isResetSubmitting}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow-md shadow-blue-600/20"
              >
                {isResetSubmitting ? "Submitting..." : "Send Request"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
