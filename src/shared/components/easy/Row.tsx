"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";
import StatePill from "./StatePill";
import type { PillKind } from "@/shared/constants/stateWords";

/** The list card: surface, radius 14, card shadow; rows are separated by a hairline. */
export function Rows({
  children,
  className,
  flat = false,
}: {
  children: ReactNode;
  className?: string;
  /** No card of its own (inside a Fold, which is the card). */
  flat?: boolean;
}) {
  return (
    <div
      data-easy="rows"
      className={cn(
        "overflow-hidden [&>*+*]:border-t [&>*+*]:border-border",
        !flat && "rounded-card bg-surface shadow-[var(--shadow-1)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export interface RowProps {
  /** A Material Symbols name, drawn in a 34 px tile. */
  icon?: string;
  /** A provider logo or any 34 px node, instead of icon. */
  logo?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  pill?: { kind: PillKind; label: ReactNode };
  /** At most one button at the end of the row. */
  action?: { label: ReactNode; onClick: () => void; busy?: boolean; disabled?: boolean };
  href?: string;
  onClick?: () => void;
  /** Title in the mono face (names of combos and models). */
  mono?: boolean;
  className?: string;
}

function plain(node: ReactNode): string | undefined {
  return typeof node === "string" ? node : undefined;
}

/** One row: icon or logo, title and sub (one line each, ellipsis), a state word and/or ONE button, or a chevron. */
export default function Row({
  icon,
  logo,
  title,
  sub,
  pill,
  action,
  href,
  onClick,
  mono,
  className,
}: RowProps) {
  const pressable = Boolean(href || onClick);
  const inner = (
    <>
      {logo ? (
        <span className="flex size-[34px] shrink-0 items-center justify-center">{logo}</span>
      ) : icon ? (
        <span className="flex size-[34px] shrink-0 items-center justify-center rounded-control bg-surface-2 text-text-muted">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {icon}
          </span>
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-[13.5px] font-[550] text-text-main",
            mono && "font-mono"
          )}
          title={plain(title)}
        >
          {title}
        </span>
        {sub != null && sub !== "" && (
          <span className="block truncate text-[12.5px] text-text-muted" title={plain(sub)}>
            {sub}
          </span>
        )}
      </span>
      {pill && <StatePill kind={pill.kind}>{pill.label}</StatePill>}
      {pressable && !action && (
        <span
          className="material-symbols-outlined shrink-0 text-[18px] text-text-muted"
          aria-hidden="true"
        >
          chevron_right
        </span>
      )}
    </>
  );
  const mainClass = cn(
    "flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-start",
    pressable && "cursor-pointer transition-colors hover:bg-surface-2"
  );

  return (
    <div data-easy="row" className={cn("flex items-center", className)}>
      {href ? (
        <Link href={href} className={mainClass}>
          {inner}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={mainClass}>
          {inner}
        </button>
      ) : (
        <div className={mainClass}>{inner}</div>
      )}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.busy || action.disabled}
          aria-busy={action.busy || undefined}
          className="btn-lift me-4 inline-flex min-h-[var(--tap)] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-border-strong bg-surface px-3.5 text-xs font-semibold text-text-main hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {action.busy && (
            <span
              className="material-symbols-outlined animate-spin text-[16px]"
              aria-hidden="true"
            >
              progress_activity
            </span>
          )}
          {action.label}
        </button>
      )}
    </div>
  );
}
