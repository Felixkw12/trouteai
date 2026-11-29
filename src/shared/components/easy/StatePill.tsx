"use client";

import { cn } from "@/shared/utils/cn";
import type { PillKind } from "@/shared/constants/stateWords";

const KINDS: Record<PillKind, string> = {
  ok: "bg-success-soft text-success-text",
  warn: "bg-warning-soft text-warning-text",
  err: "bg-error-soft text-error-text",
  off: "bg-[color-mix(in_srgb,var(--color-text-muted)_12%,transparent)] text-text-muted",
  acc: "bg-primary-soft text-primary-text",
};

/** One state word with a dot. The word comes from stateWords.ts (translated by the caller). */
export default function StatePill({
  kind,
  children,
  className,
}: {
  kind: PillKind;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      data-easy="pill"
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-[11px] py-[3px] text-xs font-semibold",
        KINDS[kind],
        className
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}
