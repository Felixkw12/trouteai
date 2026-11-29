"use client";

import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

const TONES = {
  neutral: "text-text-main",
  ok: "text-success",
  warn: "text-warning",
  err: "text-error",
} as const;

/** A row of number tiles: two across on a phone, four on a wide screen. */
export function StatGrid({
  children,
  className,
  wideCols = 4,
}: {
  children: ReactNode;
  className?: string;
  wideCols?: 2 | 3 | 4 | 6;
}) {
  const cols = { 2: "wide:grid-cols-2", 3: "wide:grid-cols-3", 4: "wide:grid-cols-4", 6: "wide:grid-cols-6" }[wideCols];
  return (
    <div data-easy="stats" className={cn("grid grid-cols-2 gap-2.5", cols, className)}>
      {children}
    </div>
  );
}

/** One number with its name above and at most one plain line under it. The name and the line wrap; nothing is cut. */
export function Stat({
  label,
  value,
  sub,
  tone = "neutral",
  icon,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: keyof typeof TONES;
  icon?: string;
  className?: string;
}) {
  return (
    <div
      data-easy="stat"
      className={cn("min-w-0 rounded-card bg-surface px-3.5 py-3 shadow-[var(--shadow-1)]", className)}
    >
      <p className="flex items-center gap-1.5 text-xs font-medium text-text-muted">
        {icon && (
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            {icon}
          </span>
        )}
        <span className="min-w-0">{label}</span>
      </p>
      <p className={cn("mt-0.5 break-words text-[22px] font-semibold leading-tight tracking-tight tabular-nums", TONES[tone])}>
        {value}
      </p>
      {sub != null && sub !== "" && <p className="mt-0.5 text-xs leading-snug text-text-muted">{sub}</p>}
    </div>
  );
}

/** The Refresh of a page: one button, a press area of at least 44 px, and the time of the last update beside it. */
export function RefreshBar({
  onRefresh,
  busy,
  label,
  updated,
  className,
}: {
  onRefresh: () => void;
  busy?: boolean;
  label: ReactNode;
  updated?: ReactNode;
  className?: string;
}) {
  return (
    <div data-easy="refresh" className={cn("flex items-center justify-end gap-3", className)}>
      {updated != null && <span className="text-xs text-text-muted">{updated}</span>}
      <button
        type="button"
        onClick={onRefresh}
        disabled={busy}
        aria-busy={busy || undefined}
        className="btn-lift inline-flex min-h-[var(--tap)] cursor-pointer items-center justify-center gap-1.5 rounded-control border border-border-strong bg-surface px-3.5 text-xs font-semibold text-text-main hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className={cn("material-symbols-outlined text-[16px]", busy && "animate-spin")} aria-hidden="true">
          refresh
        </span>
        {label}
      </button>
    </div>
  );
}
