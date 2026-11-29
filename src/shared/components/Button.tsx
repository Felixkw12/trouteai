"use client";

import { cn } from "@/shared/utils/cn";

const variants = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover btn-lift-primary",
  accent: "bg-primary text-on-primary hover:bg-primary-hover btn-lift-primary",
  secondary: "bg-surface border border-border-strong text-text-main hover:bg-surface-2",
  outline: "bg-transparent border border-border-strong text-text-main hover:bg-surface-2",
  ghost: "bg-transparent text-text-muted hover:bg-surface-2 hover:text-text-main",
  warning: "bg-amber-700 text-white hover:bg-amber-800",
  danger: "bg-error text-white hover:brightness-90 btn-lift-danger",
};

export type ButtonVariant = keyof typeof variants;

const sizes = {
  sm: "min-h-8 px-3 text-xs gap-1.5 rounded-control",
  md: "min-h-[var(--tap)] px-4 text-[13px] gap-1.5 rounded-control",
  lg: "min-h-11 px-5 text-[13px] gap-2 rounded-control",
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children?: React.ReactNode;
  variant?: ButtonVariant;
  size?: keyof typeof sizes;
  icon?: string;
  iconRight?: string;
  loading?: boolean;
  fullWidth?: boolean;
  className?: string;
}

export default function Button({
  children,
  variant = "primary",
  size = "md",
  icon,
  iconRight,
  disabled = false,
  loading = false,
  fullWidth = false,
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center justify-center font-semibold btn-lift cursor-pointer",
        "focus-visible:outline-none",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        fullWidth && "w-full",
        className
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <span
          className="material-symbols-outlined animate-spin text-[16px] pointer-events-none"
          aria-hidden="true"
        >
          progress_activity
        </span>
      ) : icon ? (
        <span
          className="material-symbols-outlined text-[16px] pointer-events-none"
          aria-hidden="true"
        >
          {icon}
        </span>
      ) : null}
      {children}
      {iconRight && !loading && (
        <span
          className="material-symbols-outlined text-[16px] pointer-events-none"
          aria-hidden="true"
        >
          {iconRight}
        </span>
      )}
    </button>
  );
}
