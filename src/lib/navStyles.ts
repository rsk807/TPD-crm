import { cn } from "@/lib/utils";

/**
 * Single source of truth for sidebar navigation colors.
 * Nothing in the sidebar may define its own active/inactive/hover colors.
 */

export const NAV_ACTIVE =
  "bg-blue-50 border-blue-200 text-blue-700 shadow-sm " +
  "dark:bg-blue-500/15 dark:border-blue-500/30 dark:text-blue-100";

export const NAV_INACTIVE =
  "border-transparent text-slate-600 hover:bg-slate-100 " +
  "dark:text-slate-300 dark:hover:bg-slate-800";

/** Section headers (accordion triggers, tooltip group labels). */
export const NAV_SECTION_HEADER = "text-slate-500 dark:text-slate-400";

/** Section header when one of its routes is active. */
export const NAV_SECTION_HEADER_ACTIVE = "text-blue-700 dark:text-blue-100";

/** Chevron / expanded-group indicator. */
export const NAV_INDICATOR = "text-slate-500 dark:text-slate-300";

/** Connector lines and other structural hairlines. */
export const NAV_LINE = "bg-slate-200 dark:bg-slate-700";
export const NAV_LINE_ACTIVE = "bg-blue-500 dark:bg-blue-400";

/** Icons always inherit the label color — never hardcode icon colors. */
export const NAV_ICON = "shrink-0 text-current";

export function getNavItemClasses(active: boolean, extra?: string) {
  return cn(
    "flex items-center gap-3 transition-colors duration-200 border rounded-lg",
    active ? NAV_ACTIVE : NAV_INACTIVE,
    active && "font-semibold",
    extra
  );
}
