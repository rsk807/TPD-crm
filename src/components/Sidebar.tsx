import React from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { 
  ChevronRight, 
  LogOut, 
  PanelLeftClose, 
  PanelLeftOpen 
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getNavItemClasses,
  NAV_ICON,
  NAV_INDICATOR,
  NAV_LINE,
  NAV_LINE_ACTIVE,
  NAV_SECTION_HEADER,
  NAV_SECTION_HEADER_ACTIVE,
} from "@/lib/navStyles";
import { SIDEBAR_MENU } from "@/constants";
import { useLayoutStore } from "@/store/useLayoutStore";
import { 
  Accordion, 
  AccordionContent, 
  AccordionItem, 
  AccordionTrigger 
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Tooltip, 
  TooltipContent, 
  TooltipProvider, 
  TooltipTrigger 
} from "@/components/ui/tooltip";

import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/AuthContext";
import { resolveUserAvatar, resolveUserInitials, formatUserFullName } from "@/lib/resolvers";

export function Sidebar() {
  const navigate = useNavigate();
  const { sidebarCollapsed, toggleSidebar, mobileSidebarOpen, setMobileSidebarOpen } = useLayoutStore();
  const location = useLocation();
  const { t } = useTranslation();
  const { user, isAdmin, canAccess, logout } = useAuth();

  const hasMenuPermission = React.useCallback((item: { requiredPermission?: string; requiredPermissions?: string[] }) => {
    if (!user) return false;
    if (isAdmin) return true;

    if (item.requiredPermission) {
      return canAccess(item.requiredPermission);
    }
    if (item.requiredPermissions && Array.isArray(item.requiredPermissions)) {
      return canAccess(item.requiredPermissions);
    }
    return true; // Default public if no permission specified
  }, [user, isAdmin, canAccess]);

  const filteredMenu = React.useMemo(() => {
    if (!user) return SIDEBAR_MENU;
    if (isAdmin) return SIDEBAR_MENU;

    return SIDEBAR_MENU.map(section => {
      if (section.items) {
        const filteredItems = section.items.map(item => {
          if (item.subItems) {
            const filteredSubItems = item.subItems.filter(sub => hasMenuPermission(sub));
            return { ...item, subItems: filteredSubItems };
          }
          return item;
        }).filter(item => hasMenuPermission(item));

        return { ...section, items: filteredItems };
      }
      return section;
    }).filter(section => {
      if (section.items) {
        // Module visibility rule: A parent module should render ONLY IF at least one child menu item is visible.
        return section.items.length > 0;
      }
      return hasMenuPermission(section);
    });
  }, [user, isAdmin, hasMenuPermission]);

  // Find which section should be open initially based on current path
  const [expandedSections, setExpandedSections] = React.useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("sidebar_expanded_section");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore invalid storage
    }

    return [SIDEBAR_MENU.find(section => 
      section.items?.some(item => 
        location.pathname.startsWith(item.path) || 
        item.subItems?.some(itemSub => location.pathname === itemSub.path)
      )
    )?.title || ""];
  });

  const [expandedSubmenus, setExpandedSubmenus] = React.useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("sidebar_expanded_submenus");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore invalid storage
    }

    const subs: string[] = [];
    SIDEBAR_MENU.forEach(section => {
      section.items?.forEach(item => {
        if (item.subItems && location.pathname.startsWith(item.path)) {
          subs.push(item.path);
        }
      });
    });
    return subs;
  });

  // Persist state changes
  React.useEffect(() => {
    localStorage.setItem("sidebar_expanded_section", JSON.stringify(expandedSections));
  }, [expandedSections]);

  React.useEffect(() => {
    localStorage.setItem("sidebar_expanded_submenus", JSON.stringify(expandedSubmenus));
  }, [expandedSubmenus]);

  const toggleSubmenu = (path: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setExpandedSubmenus(prev => 
      prev.includes(path) 
        ? prev.filter(p => p !== path) 
        : [...prev, path]
    );
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div 
        className={cn(
          "fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 md:hidden transition-opacity duration-300",
          mobileSidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={() => setMobileSidebarOpen(false)}
        aria-hidden="true"
      />

      <motion.aside
        initial={false}
        className={cn(
          "fixed left-0 top-0 h-screen z-50 bg-white border-r border-slate-200 flex flex-col transition-all duration-300 ease-in-out overflow-hidden shadow-2xl md:shadow-none dark:bg-sidebar dark:border-border",
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
          sidebarCollapsed ? "md:w-20 w-64" : "w-64"
        )}
      >
      {/* Sidebar Header */}
      <div className={cn(
        "h-16 flex items-center border-b border-slate-100 shrink-0 dark:border-border",
        sidebarCollapsed ? "justify-center px-0 flex-col py-4 h-auto" : "justify-between px-6"
      )}>
        <div className={cn(
          "flex items-center gap-3",
          sidebarCollapsed && "flex-col gap-2 mb-4"
        )}>
          <img 
            src="/logo.png" 
            alt="TPD_CRM" 
            className="w-10 h-10 object-contain rounded-lg shadow-sm bg-blue-50 p-1 dark:bg-slate-800/50"
            onError={(e) => {
              // Fallback if image doesn't exist
              const target = e.target as HTMLImageElement;
              target.style.display = 'none';
              const parent = target.parentElement;
              if (parent && !parent.querySelector('.fallback-logo')) {
                const fallback = document.createElement('div');
                fallback.className = 'fallback-logo h-10 w-10 rounded-lg bg-blue-600 flex items-center justify-center';
                const span = document.createElement('span');
                span.className = 'text-white font-bold';
                span.textContent = 'T';
                fallback.appendChild(span);
                parent.prepend(fallback);
              }
            }}
          />
          {!sidebarCollapsed && (
            <motion.span
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100"
            >
              TPD_CRM
            </motion.span>
          )}
        </div>
        
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          className={cn(
            cn("hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg h-8 w-8", NAV_INDICATOR),
            sidebarCollapsed ? "mt-2" : ""
          )}
        >
          {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </Button>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto sidebar-scroll py-4">
        <div className="flex flex-col">
          <TooltipProvider delay={0}>
            {filteredMenu.map((section, idx) => {
              const isSectionActive = section.items?.some(item => 
                location.pathname.startsWith(item.path) || 
                item.subItems?.some(sub => location.pathname === sub.path)
              );
              
              // If sidebar is collapsed and it has items, render sub-items as flattened icons
              if (sidebarCollapsed && section.items) {
                return (
                  <div key={idx} className="flex flex-col gap-1 mb-4">
                    {/* Section Label Icon */}
                    <div className="w-full">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div
                            className={cn(
                              "flex items-center justify-center py-2 transition-colors duration-200",
                              isSectionActive ? NAV_SECTION_HEADER_ACTIVE : NAV_SECTION_HEADER
                            )}
                          >
                            <section.icon className={cn("h-4 w-4", NAV_ICON)} />
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="font-bold uppercase tracking-wider text-[10px]">
                          {section.title}
                        </TooltipContent>
                      </Tooltip>
                    </div>

                    {section.items.map((item, itemIdx) => (
                      <React.Fragment key={`${idx}-${itemIdx}`}>
                        <div className="w-full">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <NavLink
                                to={item.path}
                                className={({ isActive }) =>
                                  getNavItemClasses(
                                    isActive || !!(item.subItems && location.pathname.startsWith(item.path)),
                                    "justify-center py-3 mx-2"
                                  )
                                }
                              >
                                {item.icon && <item.icon className={cn("h-5 w-5", NAV_ICON)} />}
                              </NavLink>
                            </TooltipTrigger>
                            <TooltipContent side="right" className="font-medium">
                              {item.title}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                        
                        {/* Sub-items as icons when collapsed */}
                        {item.subItems?.map((sub, subIdx) => (
                          <div key={`${idx}-${itemIdx}-sub-${subIdx}`} className="w-full">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <NavLink
                                  to={sub.path}
                                  className={({ isActive }) =>
                                    getNavItemClasses(isActive, "justify-center py-2.5 mx-3")
                                  }
                                >
                                  {sub.icon && <sub.icon className={cn("h-4 w-4", NAV_ICON)} />}
                                </NavLink>
                              </TooltipTrigger>
                              <TooltipContent side="right" className="font-medium">
                                {sub.title}
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        ))}
                      </React.Fragment>
                    ))}
                  </div>
                );
              }

              if (!section.items) {
                return (
                  <div key={idx} className="w-full">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <NavLink
                          to={section.path!}
                          className={({ isActive }) =>
                            getNavItemClasses(
                              isActive,
                              cn("py-3 mx-2", sidebarCollapsed ? "justify-center px-0" : "px-4 justify-start")
                            )
                          }
                        >
                          <section.icon className={cn("h-5 w-5", NAV_ICON)} />
                          {!sidebarCollapsed && <span className="text-sm">{section.title}</span>}
                        </NavLink>
                      </TooltipTrigger>
                      {sidebarCollapsed && (
                        <TooltipContent side="right">
                          {section.title}
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </div>
                );
              }

              return (
                <Accordion
                  key={idx}
                  type="multiple"
                  value={expandedSections}
                  onValueChange={setExpandedSections}
                  className="w-full"
                >
                  <AccordionItem value={section.title} className="border-none">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <AccordionTrigger
                          hideChevron={sidebarCollapsed}
                          className={cn(
                            "flex items-center py-3 transition-colors duration-200 group hover:no-underline hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg mx-2",
                            // chevron + any nested icon inherits the trigger's color
                            "[&_svg]:text-current **:data-[slot=accordion-trigger-icon]:text-current",
                            isSectionActive ? cn(NAV_SECTION_HEADER_ACTIVE, "font-bold") : NAV_SECTION_HEADER,
                            sidebarCollapsed ? "justify-center px-0" : "justify-between px-4"
                          )}
                        >
                          <div className={cn("flex items-center gap-3", !sidebarCollapsed && "flex-1")}>
                            <section.icon className={cn("h-5 w-5", NAV_ICON)} />
                            {!sidebarCollapsed && (
                              <span className="text-xs font-bold uppercase tracking-widest">
                                {section.title}
                              </span>
                            )}
                          </div>
                        </AccordionTrigger>
                      </TooltipTrigger>
                      {sidebarCollapsed && (
                        <TooltipContent side="right" className="p-0 border-none bg-transparent shadow-none">
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl py-2 min-w-[200px]">
                            <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-700 mb-1">
                              <span className={cn("text-xs font-bold uppercase tracking-wider", NAV_SECTION_HEADER)}>{section.title}</span>
                            </div>
                            {section.items.map((item, itemIdx) => (
                              <React.Fragment key={itemIdx}>
                                <NavLink
                                  to={item.path}
                                  className={({ isActive }) =>
                                    getNavItemClasses(isActive, "px-4 py-2.5 text-sm mx-2")
                                  }
                                >
                                  {item.icon && <item.icon className={cn("h-4 w-4", NAV_ICON)} />}
                                  {item.title}
                                </NavLink>
                                {item.subItems?.map((sub, sIdx) => (
                                  <NavLink
                                    key={`sub-${sIdx}`}
                                    to={sub.path}
                                    className={({ isActive }) =>
                                      getNavItemClasses(isActive, "pl-10 pr-4 py-2 text-xs mx-2")
                                    }
                                  >
                                    {sub.icon && <sub.icon className={cn("h-3.5 w-3.5", NAV_ICON)} />}
                                    {sub.title}
                                  </NavLink>
                                ))}
                              </React.Fragment>
                            ))}
                          </div>
                        </TooltipContent>
                      )}
                    </Tooltip>
                    
                    {!sidebarCollapsed && (
                      <AccordionContent className="pb-1 bg-slate-50 dark:bg-slate-900/40">
                        <div className="flex flex-col relative">
                          {/* Vertical Connector Line */}
                          <div className={cn("absolute left-[27px] top-0 bottom-4 w-px", NAV_LINE)} />
                          
                          {section.items.map((item, itemIdx) => {
                            const isSubmenuExpanded = expandedSubmenus.includes(item.path);
                            const isItemActive = location.pathname.startsWith(item.path);

                            return (
                              <div key={itemIdx} className="flex flex-col relative group">
                                <NavLink
                                  to={item.path}
                                  onClick={(e) => {
                                    if (item.subItems) {
                                      toggleSubmenu(item.path, e);
                                    }
                                  }}
                                  className={({ isActive }) =>
                                    getNavItemClasses(
                                      isActive || !!(item.subItems && isItemActive),
                                      "pl-12 pr-4 py-2 text-sm relative mx-2"
                                    )
                                  }
                                >
                                  {/* Horizontal connector dot/line */}
                                  <div className={cn(
                                    "absolute left-[15px] top-1/2 -translate-y-1/2 w-3 h-px",
                                    isItemActive ? NAV_LINE_ACTIVE : NAV_LINE
                                  )} />

                                  {item.icon && <item.icon className={cn("h-4 w-4", NAV_ICON)} />}
                                  <span>{item.title}</span>

                                  {item.subItems && (
                                    <ChevronRight className={cn(
                                      "ml-auto h-3.5 w-3.5 text-current transition-transform duration-300 ease-in-out",
                                      isSubmenuExpanded && "rotate-90"
                                    )} />
                                  )}
                                </NavLink>
                                
                                {/* Third level nesting for subItems */}
                                {item.subItems && (
                                  <AnimatePresence initial={false}>
                                    {isSubmenuExpanded && (
                                      <motion.div 
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
                                        className="overflow-hidden flex flex-col pl-14 relative"
                                      >
                                        {/* Sub-item vertical line */}
                                        <div className={cn("absolute left-[27px] top-0 bottom-2 w-px", NAV_LINE)} />
                                        
                                        {item.subItems.map((sub, subIdx) => (
                                          <NavLink
                                            key={subIdx}
                                            to={sub.path}
                                            className={({ isActive }) =>
                                              getNavItemClasses(isActive, "pl-6 pr-4 py-1.5 text-[13px] relative mx-2 mt-0.5")
                                            }
                                          >
                                            {sub.icon && (
                                              <sub.icon className={cn("h-3.5 w-3.5 z-10", NAV_ICON)} />
                                            )}
                                            {sub.title}
                                          </NavLink>
                                        ))}
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </AccordionContent>
                    )}
                  </AccordionItem>
                </Accordion>
              );
            })}
          </TooltipProvider>
        </div>
      </div>

      <div className="border-t border-slate-100 shrink-0 dark:border-border">
        <div 
          onClick={() => navigate('/profile')}
          className={cn(
            "flex items-center gap-3 p-4 transition-all cursor-pointer rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 m-2 group",
            sidebarCollapsed ? "flex-col justify-center px-1" : "px-3 py-3"
          )}
          title="View & Edit Profile"
        >
          <Avatar className="h-10 w-10 border border-slate-200 shadow-sm shrink-0 dark:border-border transition-transform group-hover:scale-105">
            <AvatarImage src={user?.avatar || resolveUserAvatar(user?.id, [user])} alt={formatUserFullName(user)} />
            <AvatarFallback className="bg-blue-600 text-white font-bold text-sm uppercase">
              {resolveUserInitials(user?.id, [user])}
            </AvatarFallback>
          </Avatar>
          {!sidebarCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-slate-800 uppercase tracking-tight dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                {formatUserFullName(user)}
              </p>
              <p className="text-[10px] text-slate-500 truncate font-medium dark:text-slate-400">
                {user?.email || ''}
              </p>
            </div>
          )}
        </div>
        
        <div className={cn("pb-6", sidebarCollapsed ? "px-2" : "px-6")}>
          <Button 
            variant="ghost" 
            onClick={logout}
            className={cn(
              "w-full text-slate-500 hover:bg-red-50 hover:text-red-600 transition-all duration-200 h-9 rounded-lg dark:text-slate-400 dark:hover:bg-red-900/20 dark:hover:text-red-400",
              sidebarCollapsed ? "px-0 justify-center" : "justify-start px-3"
            )}
          >
            <LogOut className={cn("h-4 w-4", !sidebarCollapsed && "mr-3")} />
            {!sidebarCollapsed && <span className="text-sm font-medium">{t("sign_out")}</span>}
          </Button>
        </div>
      </div>
    </motion.aside>
    </>
  );
}
