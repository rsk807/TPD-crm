import React, { ErrorInfo, ReactNode } from "react";
import { formatSafeText, formatSafeDate, formatSafeCurrency, formatSafeEnum } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";

interface SafeTextProps {
  value: any;
  fallback?: string;
  className?: string;
}

export function SafeText({ value, fallback = "—", className }: SafeTextProps) {
  const formatted = formatSafeText(value, fallback);
  return <span className={className}>{formatted}</span>;
}

interface SafeDateProps {
  date: any;
  includeTime?: boolean;
  format?: "short" | "medium" | "long";
  fallback?: string;
  className?: string;
}

export function SafeDate({ date, includeTime = false, format = "medium", fallback = "—", className }: SafeDateProps) {
  const formatted = formatSafeDate(date, { includeTime, format }, fallback);
  return <span className={className}>{formatted}</span>;
}

interface SafeCurrencyProps {
  amount: any;
  currency?: string;
  fallback?: string;
  className?: string;
}

export function SafeCurrency({ amount, currency = "USD", fallback = "$0.00", className }: SafeCurrencyProps) {
  const formatted = formatSafeCurrency(amount, currency, fallback);
  return <span className={className}>{formatted}</span>;
}

interface SafeBadgeProps {
  status: any;
  variantMap?: Record<string, "default" | "secondary" | "destructive" | "outline">;
  className?: string;
  fallback?: string;
}

export function SafeBadge({ status, variantMap = {}, className, fallback = "Standard" }: SafeBadgeProps) {
  const label = formatSafeEnum(status, fallback);
  const key = String(status || "").toLowerCase().replace(/[\s_-]+/g, "");
  
  let variant: "default" | "secondary" | "destructive" | "outline" = "outline";
  if (variantMap[key]) {
    variant = variantMap[key];
  } else if (["active", "won", "paid", "approved", "completed", "open", "in stock"].includes(key)) {
    variant = "default";
  } else if (["inactive", "lost", "rejected", "cancelled", "overdue", "closed"].includes(key)) {
    variant = "destructive";
  } else if (["pending", "draft", "negotiation", "in progress"].includes(key)) {
    variant = "secondary";
  }

  return (
    <Badge variant={variant} className={className}>
      {label}
    </Badge>
  );
}

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

export interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[CRM Runtime Guardrail] Error Boundary Caught Exception:", error, errorInfo);
  }

  render() {
    if ((this as any).state?.hasError) {
      if ((this as any).props?.fallback) return (this as any).props.fallback;
      return (
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/50 dark:border-rose-900/40 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 text-xs flex flex-col gap-1">
          <p className="font-bold">Unable to display this content component.</p>
          <p className="text-[11px] text-rose-500">Component recovered gracefully.</p>
        </div>
      );
    }
    return (this as any).props?.children;
  }
}
