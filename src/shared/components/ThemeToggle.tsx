"use client";

import { useTranslations } from "next-intl";
import { useTheme } from "@/shared/hooks/useTheme";
import { cn } from "@/shared/utils/cn";

export default function ThemeToggle({
  className,
  variant = "default",
}: {
  className?: any;
  variant?: string;
}) {
  const { setTheme, isDark } = useTheme();
  const t = useTranslations("header");
  const toggleLabel = isDark ? t("switchToLightMode") : t("switchToDarkMode");

  const variants = {
    default: cn(
      "easy-iconbtn",
      "transition-colors"
    ),
    card: cn(
      "easy-iconbtn border border-border bg-surface",
      "transition-colors"
    ),
  };

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={cn(variants[variant], className)}
      aria-label={toggleLabel}
      title={toggleLabel}
    >
      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
        {isDark ? "light_mode" : "dark_mode"}
      </span>
    </button>
  );
}
