import React from "react";
import { Outlet, Navigate } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { useLayoutStore } from "@/store/useLayoutStore";
import { cn } from "@/lib/utils";
import { motion } from "motion/react";
import { useAuth } from "@/lib/AuthContext";

export function AppLayout() {
  const { sidebarCollapsed } = useLayoutStore();
  const { user } = useAuth();
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans dark:bg-background transition-colors duration-300 overflow-x-hidden">
      <Sidebar />
      
      <motion.main
        initial={false}
        animate={{ 
          marginLeft: isMobile ? "0px" : (sidebarCollapsed ? "80px" : "256px") 
        }}
        className="flex-1 flex flex-col min-w-0 bg-slate-50 transition-all duration-300 ease-in-out dark:bg-background"
      >
        <Topbar />
        
        <div className="p-3 sm:p-4 md:p-6 lg:p-8 flex-1 overflow-y-auto">
          <div className="max-w-[1600px] mx-auto w-full space-y-6">
            <Outlet />
          </div>
        </div>
      </motion.main>
    </div>
  );
}
