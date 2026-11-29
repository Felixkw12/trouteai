"use client";

import { cn } from "@/shared/utils/cn";

interface CheckboxProps extends React.ComponentProps<"input"> {
  label?: React.ReactNode;
}

/**
 * Checkbox — token-driven native checkbox (brand accent + keyboard focus ring).
 * Replaces the ad-hoc `<input type="checkbox" style={{ accentColor: "#6366f1" }}>`
 * pattern scattered across the dashboard. Optional `label` wraps it in a clickable row.
 */
export default function Checkbox({ label, className, id, ...props }: CheckboxProps) {
  const box = (
    <input
      type="checkbox"
      id={id}
      className={cn(
        "size-[18px] shrink-0 cursor-pointer rounded-[5px] accent-[var(--color-primary)]",
        "focus-visible:outline-none",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
  // The wrapping label is the press area (44 px on touch), also without a text.
  if (!label)
    return (
      <label className="inline-flex cursor-pointer items-center justify-center [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px]">
        {box}
      </label>
    );
  return (
    <label
      htmlFor={id}
      className="inline-flex items-center gap-2 cursor-pointer text-sm text-text-main"
    >
      {box}
      <span>{label}</span>
    </label>
  );
}
