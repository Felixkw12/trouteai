"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

/** A closed fold: the rare things are one press away, never on the first screen. Its children
    are drawn only while it is open (unless keepMounted). */
export default function Fold({
  title,
  count,
  children,
  flush = false,
  keepMounted = false,
  className,
}: {
  title: ReactNode;
  count?: number;
  children: ReactNode;
  /** The children bring their own padding (rows). */
  flush?: boolean;
  /** Draw the children while the fold is closed too (a closed fold hides them), so their data is loaded already. */
  keepMounted?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      data-easy="fold"
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
      className={cn("group mt-[18px] rounded-card bg-surface shadow-[var(--shadow-1)]", className)}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-card px-4 text-[15px] font-[650] text-text-main marker:content-none [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 py-2 leading-snug">{title}</span>
        {count != null && (
          <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-surface-2 px-1.5 text-[11px] font-bold text-text-muted">
            {count}
          </span>
        )}
        <span
          aria-hidden="true"
          className="material-symbols-outlined text-[18px] text-text-muted transition-transform duration-150 group-open:rotate-180"
        >
          expand_more
        </span>
      </summary>
      {(open || keepMounted) && (
        <div className={cn(flush ? "border-t border-border" : "px-4 pb-4 pt-1")}>{children}</div>
      )}
    </details>
  );
}
