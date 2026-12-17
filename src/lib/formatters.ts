/**
 * Enterprise Runtime UI Guardrails & Universal Display Formatters
 * 
 * Guarantees zero rendering of:
 * - null
 * - undefined
 * - NaN
 * - [object Object]
 * - Raw UUIDs
 * - Invalid dates ("Invalid Date", "1970-01-01")
 * - Empty labels
 */

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRawUuid(value: unknown): boolean {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function isInvalidValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === "number" && isNaN(val)) return true;
  if (typeof val === "object" && !(val instanceof Date)) {
    // If it's a plain object without custom toString or empty
    return true;
  }
  const str = String(val).trim();
  if (!str) return true;
  if (str === "undefined" || str === "null" || str === "NaN" || str === "[object Object]") return true;
  return false;
}

/**
 * Universal safe string formatter
 */
export function formatSafeText(val: unknown, fallback = "—"): string {
  if (isInvalidValue(val)) return fallback;
  if (isRawUuid(val)) return fallback;
  
  let str = String(val).replace(/\[object Object\]/g, "");
  str = str.replace(/\b(undefined|null|NaN)\b/g, "");
  str = str.replace(/[=\-_]{3,}/g, " ");
  const cleaned = str.trim();
  return cleaned || fallback;
}

/**
 * Universal safe date & time formatter
 */
export function formatSafeDate(
  dateVal: unknown,
  options: { includeTime?: boolean; format?: "short" | "medium" | "long" } = {},
  fallback = "—"
): string {
  if (!dateVal || isInvalidValue(dateVal)) return fallback;
  try {
    if (typeof dateVal !== "string" && typeof dateVal !== "number" && !(dateVal instanceof Date)) {
      return fallback;
    }
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return fallback;
    // Guard against 1970 UNIX epoch zero dates
    if (d.getFullYear() < 2000 && d.getFullYear() >= 1970) return fallback;

    if (options.includeTime) {
      return d.toLocaleString("en-US", {
        day: "numeric",
        month: options.format === "short" ? "numeric" : "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    }

    return d.toLocaleDateString("en-US", {
      day: "numeric",
      month: options.format === "short" ? "numeric" : options.format === "long" ? "long" : "short",
      year: "numeric"
    });
  } catch {
    return fallback;
  }
}

/**
 * Universal safe currency formatter
 */
export function formatSafeCurrency(
  amount: unknown,
  currency = "USD",
  fallback = "$0.00"
): string {
  if (amount === null || amount === undefined || isNaN(Number(amount))) return fallback;
  const num = Number(amount);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num);
  } catch {
    return `$${num.toFixed(2)}`;
  }
}

/**
 * Universal safe numeric formatter
 */
export function formatSafeNumber(
  val: unknown,
  decimals = 0,
  fallback = "0"
): string {
  if (val === null || val === undefined || isNaN(Number(val))) return fallback;
  const num = Number(val);
  try {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(num);
  } catch {
    return num.toFixed(decimals);
  }
}

/**
 * Formats enum / uppercase identifiers into human-readable Title Case
 */
export function formatSafeEnum(val: unknown, fallback = "—"): string {
  if (isInvalidValue(val)) return fallback;
  const str = String(val).trim();
  return str
    .replace(/[_-]/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/\b\w/g, c => c.toUpperCase())
    .trim() || fallback;
}
