import { toast as sonnerToast, type ExternalToast } from 'sonner';

/**
 * Intelligent Toast Deduplication & Throttling System
 *
 * Prevents repetitive notifications (e.g. "Failed to fetch departments", "Failed to fetch customers")
 * from spamming the UI across page changes, re-renders, or concurrent API failures.
 */

const recentToasts = new Map<string, number>();
const DEDUPE_WINDOW_MS = 6000; // Identical toast suppressed within 6 seconds
const FETCH_ERROR_THROTTLE_MS = 3000; // Network/fetch error throttle window

let lastFetchErrorTime = 0;

function getMessageKey(message: unknown): string {
  if (typeof message === 'string') return message.trim().toLowerCase();
  if (typeof message === 'number') return String(message);
  if (typeof message === 'object' && message !== null) {
    if ('message' in message && (message as { message?: unknown }).message) {
      return String((message as { message?: unknown }).message).trim().toLowerCase();
    }
    try {
      return JSON.stringify(message).toLowerCase();
    } catch {
      return String(message);
    }
  }
  return String(message || '');
}

function shouldShowToast(message: unknown, type: string, data?: ExternalToast): { allow: boolean; id: string } {
  const key = getMessageKey(message);
  const now = Date.now();
  const fullKey = `${type}:${key}`;
  const customId = data?.id ? String(data.id) : fullKey;

  // Check if this exact message was shown recently
  const lastShown = recentToasts.get(fullKey);
  if (lastShown && now - lastShown < DEDUPE_WINDOW_MS) {
    return { allow: false, id: customId };
  }

  // Network / Fetch error grouping throttle
  const isFetchError = key.includes('failed to fetch') || key.includes('network error') || key.includes('networkrequestfailed');
  if (isFetchError) {
    if (now - lastFetchErrorTime < FETCH_ERROR_THROTTLE_MS) {
      // Already showed a fetch error recently; update the existing toast slot rather than popping another card
      recentToasts.set(fullKey, now);
      return { allow: false, id: 'global:fetch-error' };
    }
    lastFetchErrorTime = now;
  }

  recentToasts.set(fullKey, now);

  // Clean up older entries periodically
  if (recentToasts.size > 150) {
    for (const [k, time] of recentToasts.entries()) {
      if (now - time > 15000) recentToasts.delete(k);
    }
  }

  return { allow: true, id: customId };
}

// Store original Sonner functions
const origError = sonnerToast.error;
const origWarning = sonnerToast.warning;
const origInfo = sonnerToast.info;
const origSuccess = sonnerToast.success;
const origMessage = sonnerToast.message;

type ToastMessage = Parameters<typeof origError>[0];

// Patch sonnerToast singleton in-place so all existing imports throughout the app automatically benefit
sonnerToast.error = (message: ToastMessage, data?: ExternalToast) => {
  const { allow, id } = shouldShowToast(message, 'error', data);
  if (!allow) return id;
  return origError(message, { id, ...data });
};

sonnerToast.warning = (message: ToastMessage, data?: ExternalToast) => {
  const { allow, id } = shouldShowToast(message, 'warning', data);
  if (!allow) return id;
  return origWarning(message, { id, ...data });
};

sonnerToast.info = (message: ToastMessage, data?: ExternalToast) => {
  const { allow, id } = shouldShowToast(message, 'info', data);
  if (!allow) return id;
  return origInfo(message, { id, ...data });
};

sonnerToast.success = (message: ToastMessage, data?: ExternalToast) => {
  const { allow, id } = shouldShowToast(message, 'success', data);
  if (!allow) return id;
  return origSuccess(message, { id, ...data });
};

sonnerToast.message = (message: ToastMessage, data?: ExternalToast) => {
  const { allow, id } = shouldShowToast(message, 'message', data);
  if (!allow) return id;
  return origMessage(message, { id, ...data });
};

export const toast = sonnerToast;
