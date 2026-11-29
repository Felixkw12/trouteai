"use client";

import { cn } from "@/shared/utils/cn";

interface SegmentedOption {
  value: string;
  label: string;
  icon?: string;
}

interface SegmentedControlProps {
  options?: SegmentedOption[];
  value?: string;
  onChange?: (value: string) => void;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
}

export default function SegmentedControl({
  options = [],
  value,
  onChange,
  size = "md",
  className,
  "aria-label": ariaLabel,
}: SegmentedControlProps) {
  const sizes = {
    sm: "min-h-8 px-3 text-xs",
    md: "min-h-[34px] px-3.5 text-[13px]",
    lg: "min-h-[var(--tap)] px-4 text-[13px]",
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex max-w-full items-center gap-0.5 p-0.5 rounded-control overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        "bg-bg-alt border border-border",
        className
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          role="tab"
          aria-selected={value === option.value}
          tabIndex={value === option.value ? 0 : -1}
          onClick={() => onChange(option.value)}
          className={cn(
            "shrink-0 rounded-lg font-semibold whitespace-nowrap",
            "transition-colors duration-150 focus-visible:outline-none",
            sizes[size],
            value === option.value
              ? "bg-surface text-text-main shadow-soft"
              : "text-text-muted hover:text-text-main",
            option.icon && "flex items-center"
          )}
        >
          {option.icon && (
            <span className="material-symbols-outlined text-[16px] me-1.5" aria-hidden="true">
              {option.icon}
            </span>
          )}
          {option.label}
        </button>
      ))}
    </div>
  );
}
