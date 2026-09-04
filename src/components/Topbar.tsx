import React from "react";
import { Search, Menu } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "./topbar/LanguageSwitcher";
import { ThemeToggle } from "./topbar/ThemeToggle";
import { NotificationDropdown } from "./topbar/NotificationDropdown";
import { UserMenu } from "./topbar/UserMenu";
import { useLayoutStore } from "@/store/useLayoutStore";

export function Topbar() {
  const { t } = useTranslation();
  const { toggleMobileSidebar } = useLayoutStore();

  return (
    <header className="h-16 flex items-center justify-between px-4 sm:px-6 md:px-8 bg-white border-b border-slate-200/80 sticky top-0 z-40 dark:bg-slate-900/95 dark:backdrop-blur-md dark:border-slate-800 transition-colors duration-300">
      {/* Mobile Menu Toggle + Search Bar */}
      <div className="flex flex-1 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleMobileSidebar}
          className="md:hidden h-9 w-9 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
          aria-label="Toggle Navigation Menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="relative w-48 sm:w-72 group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
          <Input 
            placeholder={t("search")} 
            className="block w-full pl-9 pr-12 sm:pr-20 py-2 h-9 border border-slate-200/90 rounded-xl text-xs sm:text-sm bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all dark:bg-slate-800/80 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-1">
            <kbd className="pointer-events-none h-5 select-none items-center gap-1 rounded border border-slate-200 bg-white px-1.5 font-mono text-[10px] font-medium text-slate-400 opacity-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400">
              <span className="text-xs">⌘</span>K
            </kbd>
          </div>
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-1 sm:gap-2">
        <LanguageSwitcher />
        
        <ThemeToggle />

        <NotificationDropdown />

        <div className="w-px h-6 bg-slate-200/80 mx-1 sm:mx-2 dark:bg-slate-800" />

        <UserMenu />
      </div>
    </header>
  );
}
