/**
 * Centralized Entity Reference Resolution & Runtime Guardrail Utility
 * 
 * Ensures that database UUIDs, foreign keys, and internal IDs are NEVER displayed
 * to end-users in the CRM UI. Always resolves human-readable display names and
 * protects against null, undefined, NaN, [object Object], and orphan foreign keys.
 */

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: any): boolean {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Checks if a string or object is an invalid/leaked display artifact
 */
export function isInvalidDisplay(val: any): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === "number" && isNaN(val)) return true;
  if (typeof val === "object") return true;
  const str = String(val).trim();
  if (!str) return true;
  if (str === "undefined" || str === "null" || str === "NaN" || str === "[object Object]") return true;
  if (str.toLowerCase() === "none" || str.toLowerCase() === "unassigned") return true;
  if (isUuid(str)) return true;
  return false;
}

export function cleanDisplayString(val: any, fallback = "—"): string {
  if (isInvalidDisplay(val)) return fallback;
  return String(val).trim();
}

/**
 * Global entity registry for instant runtime label lookup
 */
const globalEntityRegistry = new Map<string, string>();
const globalUserAvatarRegistry = new Map<string, string>();

export function registerGlobalEntity(id: string, label: string): void {
  if (id && label && !isInvalidDisplay(label)) {
    globalEntityRegistry.set(id.trim(), label.trim());
  }
}

export function registerUserAvatar(id: string, avatarUrl: string): void {
  if (id && avatarUrl && typeof avatarUrl === 'string') {
    globalUserAvatarRegistry.set(id.trim(), avatarUrl.trim());
  }
}

export function registerGlobalEntities(items: any[], type?: 'user' | 'role' | 'department' | 'customer' | 'contact'): void {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    if (!item || !item.id) continue;
    let label: string;
    if (type === 'user' || item.firstName || item.lastName || item.email) {
      label = formatUserFullName(item);
      if (item.avatar) {
        registerUserAvatar(item.id, item.avatar);
      }
    } else if (type === 'role' || item.permissions) {
      label = item.name || 'Role';
    } else if (type === 'department') {
      label = item.name || 'Department';
    } else if (type === 'customer' || item.companyName || item.contactPerson) {
      label = item.name || item.companyName || item.contactPerson || 'Customer';
    } else if (type === 'contact') {
      label = `${item.firstName || ''} ${item.lastName || ''}`.trim() || item.email || 'Contact';
    } else {
      label = item.name || item.title || item.label || '';
    }
    if (label && !isInvalidDisplay(label)) {
      globalEntityRegistry.set(item.id.trim(), label);
    }
  }
}

export function resolveGlobalEntity(id: string | null | undefined): string | null {
  if (!id) return null;
  const cleanId = String(id).trim();
  return globalEntityRegistry.get(cleanId) || null;
}

/**
 * User Display Resolver
 */
export function formatUserFullName(user: any): string {
  if (!user) return "";
  if (typeof user === "string") {
    if (isUuid(user)) return "Former User";
    return isInvalidDisplay(user) ? "Former User" : user;
  }

  // Handle soft-deleted or orphan user objects
  if (user.deletedAt) return `${user.firstName || user.email || 'User'} (Inactive)`;

  const parts: string[] = [];
  if (user.firstName && !isInvalidDisplay(user.firstName)) parts.push(user.firstName.trim());
  if (user.lastName && !isInvalidDisplay(user.lastName)) parts.push(user.lastName.trim());
  const fullName = parts.join(" ");

  if (fullName) return fullName;
  if (user.fullName && !isInvalidDisplay(user.fullName)) return user.fullName.trim();
  if (user.name && !isInvalidDisplay(user.name)) return user.name.trim();
  if (user.email && !isInvalidDisplay(user.email)) return user.email.trim();
  if (user.employeeCode && !isInvalidDisplay(user.employeeCode)) return `Employee (${user.employeeCode})`;
  
  return "Former User";
}

export function resolveUserDisplay(
  id: string | null | undefined,
  users: any[] = [],
  fallback = "Unassigned"
): string {
  if (!id || id === "none" || id === "unassigned" || id === "all") return fallback;

  // Check local users list first
  if (Array.isArray(users)) {
    const user = users.find(u => u && (u.id === id || u.userId === id));
    if (user) {
      const formatted = formatUserFullName(user);
      registerGlobalEntity(id, formatted);
      return formatted;
    }
  }

  // Check global registry
  const globallyResolved = resolveGlobalEntity(id);
  if (globallyResolved && !isInvalidDisplay(globallyResolved)) return globallyResolved;

  // If id is a raw UUID and unresolvable (orphan user reference), return clean fallback
  if (isUuid(id)) {
    return fallback === "Unassigned" ? "Former User" : fallback;
  }

  return cleanDisplayString(id, fallback);
}

/**
 * Universal User Avatar Resolver
 * Returns user profile picture or fallback
 */
export function resolveUserAvatar(
  id: string | null | undefined,
  users: any[] = [],
  fallback = ""
): string {
  if (!id || id === "none" || id === "unassigned" || id === "all") return fallback;
  const cleanId = String(id).trim();

  // 1. Check local users array
  if (Array.isArray(users)) {
    const user = users.find(u => u && (u.id === cleanId || u.userId === cleanId));
    if (user?.avatar) {
      registerUserAvatar(cleanId, user.avatar);
      return user.avatar;
    }
  }

  // 2. Check global avatar registry
  const avatar = globalUserAvatarRegistry.get(cleanId);
  if (avatar) return avatar;

  return fallback;
}

/**
 * Universal User Initials Resolver
 * Returns clean 2-letter uppercase initials
 */
export function resolveUserInitials(
  id: string | null | undefined,
  users: any[] = [],
  fallback = "U"
): string {
  if (!id || id === "none" || id === "unassigned") return fallback;
  const cleanId = String(id).trim();

  if (Array.isArray(users)) {
    const user = users.find(u => u && (u.id === cleanId || u.userId === cleanId));
    if (user) {
      const first = (user.firstName || user.name || user.email || "")[0] || "";
      const last = (user.lastName || "")[0] || "";
      const initials = (first + last).toUpperCase();
      if (initials) return initials;
    }
  }

  const name = resolveUserDisplay(cleanId, users, "");
  if (name && name !== "Former User" && name !== "Unassigned" && !isUuid(name)) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    if (parts.length === 1 && parts[0][0]) {
      return parts[0][0].toUpperCase();
    }
  }

  return fallback;
}

/**
 * Cache invalidation helper
 */
export function invalidateUserIdentityCache(userId?: string): void {
  if (userId) {
    const cleanId = userId.trim();
    globalEntityRegistry.delete(cleanId);
    globalUserAvatarRegistry.delete(cleanId);
  } else {
    globalEntityRegistry.clear();
    globalUserAvatarRegistry.clear();
  }
}

// Global browser window event listener for real-time propagation
if (typeof window !== "undefined") {
  window.addEventListener("profile-updated", (event: any) => {
    const updated = event.detail;
    if (updated && updated.id) {
      const formatted = formatUserFullName(updated);
      if (formatted && !isInvalidDisplay(formatted)) {
        registerGlobalEntity(updated.id, formatted);
      }
      if (updated.avatar !== undefined) {
        if (updated.avatar) {
          registerUserAvatar(updated.id, updated.avatar);
        } else {
          globalUserAvatarRegistry.delete(updated.id);
        }
      }
    }
  });
}

/**
 * Role Display Resolver
 */
export function resolveRoleDisplay(
  id: string | null | undefined,
  roles: any[] = [],
  fallback = "No Role"
): string {
  if (!id || id === "none" || id === "unassigned" || id === "all") return fallback;

  if (Array.isArray(roles)) {
    const role = roles.find(r => r && (r.id === id || r.name === id));
    if (role) {
      const name = role.name || role.title || fallback;
      registerGlobalEntity(id, name);
      return name;
    }
  }

  const globallyResolved = resolveGlobalEntity(id);
  if (globallyResolved && !isInvalidDisplay(globallyResolved)) return globallyResolved;

  if (isUuid(id)) {
    return fallback;
  }

  return cleanDisplayString(id, fallback);
}

/**
 * Department Display Resolver
 */
export function resolveDepartmentDisplay(
  id: string | null | undefined,
  departments: any[] = [],
  fallback = "General / No Department"
): string {
  if (!id || id === "none" || id === "unassigned" || id === "all") return fallback;

  if (Array.isArray(departments)) {
    const dept = departments.find(d => d && (d.id === id || d.name === id));
    if (dept) {
      const name = dept.name || fallback;
      registerGlobalEntity(id, name);
      return name;
    }
  }

  const globallyResolved = resolveGlobalEntity(id);
  if (globallyResolved && !isInvalidDisplay(globallyResolved)) return globallyResolved;

  if (isUuid(id)) {
    return fallback;
  }

  return cleanDisplayString(id, fallback);
}

/**
 * Customer Display Resolver
 */
export function resolveCustomerDisplay(
  id: string | null | undefined,
  customers: any[] = [],
  fallback = "No Customer"
): string {
  if (!id || id === "none" || id === "unassigned" || id === "all" || id === "walkin") return fallback;

  if (Array.isArray(customers)) {
    const customer = customers.find(c => c && c.id === id);
    if (customer) {
      const name = customer.name || customer.companyName || customer.contactPerson || fallback;
      registerGlobalEntity(id, name);
      return name;
    }
  }

  const globallyResolved = resolveGlobalEntity(id);
  if (globallyResolved && !isInvalidDisplay(globallyResolved)) return globallyResolved;

  if (isUuid(id)) {
    return fallback;
  }

  return cleanDisplayString(id, fallback);
}

/**
 * Contact Display Resolver
 */
export function resolveContactDisplay(
  id: string | null | undefined,
  contacts: any[] = [],
  fallback = "No Contact"
): string {
  if (!id || id === "none" || id === "unassigned" || id === "all") return fallback;

  if (Array.isArray(contacts)) {
    const contact = contacts.find(c => c && c.id === id);
    if (contact) {
      const name = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || contact.email || fallback;
      registerGlobalEntity(id, name);
      return name;
    }
  }

  const globallyResolved = resolveGlobalEntity(id);
  if (globallyResolved && !isInvalidDisplay(globallyResolved)) return globallyResolved;

  if (isUuid(id)) {
    return fallback;
  }

  return cleanDisplayString(id, fallback);
}

/**
 * Generic Entity Resolver
 */
export function resolveEntityDisplay<T extends Record<string, any>>(
  id: string | null | undefined,
  items: T[] = [],
  labelField: keyof T | ((item: T) => string) = "name",
  fallback = "—"
): string {
  if (!id || id === "none" || id === "unassigned" || id === "all") return fallback;

  if (Array.isArray(items)) {
    const found = items.find(item => item && item.id === id);
    if (found) {
      if (typeof labelField === "function") {
        return labelField(found);
      }
      return cleanDisplayString(found[labelField], fallback);
    }
  }

  const globallyResolved = resolveGlobalEntity(id);
  if (globallyResolved && !isInvalidDisplay(globallyResolved)) return globallyResolved;

  if (isUuid(id)) {
    return fallback;
  }

  return cleanDisplayString(id, fallback);
}

/**
 * Sanitizes legacy/raw note text, completely stripping garbage strings:
 * - ==== ... ==== headers
 * - ----- delimiters
 * - "undefined", "null", "NaN", "[object Object]"
 */
export function sanitizeTimelineText(text: string | null | undefined): string {
  if (!text) return "";
  let str = String(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  str = str.replace(/\[object Object\]/g, "");
  str = str.replace(/\b(undefined|null|NaN)\b/g, "");
  str = str.replace(/^[=-]{3,}.*$/gm, "");
  str = str.replace(/={3,}/g, "");
  str = str.replace(/-{3,}/g, "");
  return str.split("\n").map(l => l.trim()).filter(Boolean).join("\n").trim();
}

export interface StructuredActivityItem {
  id: string;
  type: string;
  title: string;
  iconType: 'import' | 'assign' | 'followup' | 'qualify' | 'convert' | 'note' | 'general';
  actorName: string;
  targetName?: string;
  date: string;
  notes?: string;
  metadata?: Record<string, any>;
}

export function formatStructuredActivity(
  act: any,
  users: any[] = []
): StructuredActivityItem {
  const type = String(act.type || 'GENERAL').toUpperCase();
  const rawActor = act.actor || act.user || act.actorId || act.userId || 'System';
  const actorName = resolveUserDisplay(rawActor, users, typeof rawActor === 'string' && !isUuid(rawActor) ? rawActor : 'System');
  const date = act.createdAt ? new Date(act.createdAt).toLocaleString() : new Date().toLocaleString();

  let title = act.description || act.message || 'Activity Recorded';
  let iconType: StructuredActivityItem['iconType'] = 'general';
  let targetName: string | undefined;
  let notes: string | undefined;

  if (type === 'LEAD_IMPORTED' || type === 'IMPORT') {
    title = 'Lead Imported';
    iconType = 'import';
    const fileName = act.metadata?.fileName || 'Import Wizard';
    notes = `Source: ${fileName}`;
  } else if (type === 'LEAD_ASSIGNED' || type === 'ASSIGN') {
    title = 'Lead Assigned';
    iconType = 'assign';
    if (act.metadata?.assignedTo || act.assignedUserId || act.metadata?.newAssignee) {
      targetName = resolveUserDisplay(act.metadata?.assignedTo || act.assignedUserId || act.metadata?.newAssignee, users, 'Sales Advisor');
    }
  } else if (type === 'LEAD_REASSIGNED' || type === 'REASSIGN') {
    title = 'Lead Reassigned';
    iconType = 'assign';
    if (act.metadata?.assignedTo || act.assignedUserId || act.metadata?.newAssignee) {
      targetName = resolveUserDisplay(act.metadata?.assignedTo || act.assignedUserId || act.metadata?.newAssignee, users, 'Sales Advisor');
    }
  } else if (type === 'FOLLOW_UP' || type === 'FOLLOWUP') {
    title = 'Follow Up';
    iconType = 'followup';
    notes = sanitizeTimelineText(act.message || act.description || act.notes);
  } else if (type === 'LEAD_QUALIFIED' || type === 'QUALIFY') {
    title = 'Lead Qualified';
    iconType = 'qualify';
    notes = 'Lead qualified into active opportunity';
  } else if (type === 'LEAD_CONVERTED' || type === 'CONVERT') {
    title = 'Lead Converted';
    iconType = 'convert';
    notes = 'Customer and Opportunity records linked';
  } else if (type === 'NOTE_ADDED' || type === 'NOTE') {
    title = 'Note Added';
    iconType = 'note';
    notes = sanitizeTimelineText(act.message || act.description || act.text);
  } else {
    notes = sanitizeTimelineText(act.message || act.description);
  }

  title = sanitizeTimelineText(title) || 'Lead Activity';

  return {
    id: String(act.id || Math.random().toString(36).substr(2, 9)),
    type,
    title,
    iconType,
    actorName: isInvalidDisplay(actorName) ? 'System' : actorName,
    targetName: isInvalidDisplay(targetName) ? undefined : targetName,
    date,
    notes: notes ? sanitizeTimelineText(notes) : undefined,
    metadata: act.metadata
  };
}

/**
 * Returns a deduplicated array of active, non-deleted users for assignment dropdowns and selectors.
 * Filters out inactive, deleted, or duplicate entries and enforces uniqueness by user.id.
 */
export function getActiveUsers<T extends { id?: string; isActive?: boolean; status?: string; deletedAt?: any }>(users: T[] = []): T[] {
  if (!Array.isArray(users)) return [];
  const map = new Map<string, T>();
  for (const u of users) {
    if (!u || !u.id) continue;
    if (u.isActive === false) continue;
    if (u.status && String(u.status).toLowerCase() === 'inactive') continue;
    if (u.deletedAt) continue;
    if (!map.has(u.id)) {
      map.set(u.id, u);
    }
  }
  return Array.from(map.values());
}
