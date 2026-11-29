"use client";

import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";
import Toggle from "@/shared/components/Toggle";

/** One setting that is on or off: the name and one plain line on the left, the switch at the end.
    The whole row is the press area, so it is at least 44 px high on a phone. */
export default function SwitchRow({
  title,
  sub,
  checked,
  onChange,
  disabled,
  className,
}: {
  title: ReactNode;
  sub?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const label = typeof title === "string" ? title : undefined;
  return (
    <div data-easy="row" className={cn("flex min-h-14 items-center gap-3 px-4 py-2.5", className)}>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-[550] text-text-main">{title}</span>
        {sub != null && sub !== "" && (
          <span className="mt-0.5 block text-[12.5px] leading-snug text-text-muted">{sub}</span>
        )}
      </span>
      <Toggle checked={checked} onChange={onChange} disabled={disabled} ariaLabel={label} />
    </div>
  );
}

/** One setting with a control that is not a switch (a field, a choice): name and line above, the
    control below, full width, so nothing is squeezed on a phone. */
export function FieldBlock({
  title,
  sub,
  children,
  className,
}: {
  title: ReactNode;
  sub?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div data-easy="row" className={cn("px-4 py-3", className)}>
      <span className="block text-[13.5px] font-[550] text-text-main">{title}</span>
      {sub != null && sub !== "" && (
        <span className="mt-0.5 block text-[12.5px] leading-snug text-text-muted">{sub}</span>
      )}
      <div className="mt-2.5">{children}</div>
    </div>
  );
}
