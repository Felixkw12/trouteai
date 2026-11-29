"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useTheme } from "@/shared/hooks/useTheme";
import {
  HIDDEN_SIDEBAR_ITEMS_SETTING_KEY,
  normalizeHiddenSidebarItems,
} from "@/shared/constants/sidebarVisibility";

type Row = { href: string; labelKey: string; icon: string; valueKey?: string };

// One page, three open groups, every row with its value where the value is cheap to know. No box to open.
const EVERYDAY_ROWS: readonly Row[] = [
  { href: "/dashboard/settings/security", labelKey: "passwordAndAccess", icon: "shield", valueKey: "password" },
  { href: "/dashboard/settings/appearance", labelKey: "appearance", icon: "palette", valueKey: "theme" },
  { href: "/dashboard/settings/general", labelKey: "yourData", icon: "database" },
];

const REQUEST_ROWS: readonly Row[] = [
  { href: "/dashboard/settings/routing", labelKey: "routing", icon: "route" },
  { href: "/dashboard/settings/resilience", labelKey: "whenProviderFails", icon: "health_and_safety", valueKey: "retries" },
  { href: "/dashboard/system/proxy", labelKey: "proxy", icon: "lan" },
  { href: "/dashboard/settings/ai", labelKey: "ai", icon: "auto_awesome" },
  { href: "/dashboard/settings/cache", labelKey: "cacheSettings", icon: "memory" },
];

const EXPERT_ROWS: readonly Row[] = [
  { href: "/dashboard/settings/advanced", labelKey: "expert", icon: "engineering" },
  { href: "/dashboard/settings/feature-flags", labelKey: "featureFlags", icon: "flag" },
  { href: "/dashboard/settings/sidebar", labelKey: "menu", icon: "view_sidebar", valueKey: "menu" },
];

type Stored = Record<string, unknown> | null;

export default function SettingsListClient() {
  const t = useTranslations("easy");
  const { isDark } = useTheme();
  const [stored, setStored] = useState<Stored>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/settings", { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setStored(data))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  const value = (key?: string): string | null => {
    if (key === "theme") return isDark ? t("valueDark") : t("valueLight");
    if (!stored) return null;
    if (key === "password") return stored.requireLogin === false ? t("valuePasswordOff") : t("valuePasswordOn");
    if (key === "retries" && typeof stored.requestRetry === "number") {
      return t("valueRetries", { n: stored.requestRetry });
    }
    if (key === "menu") {
      const hidden = normalizeHiddenSidebarItems(stored[HIDDEN_SIDEBAR_ITEMS_SETTING_KEY]).length;
      return hidden > 0 ? t("valueHidden", { n: hidden }) : t("valueAllShown");
    }
    return null;
  };

  const renderRow = (row: Row) => {
    const current = value(row.valueKey);
    return (
      <li key={row.href}>
        <Link
          href={row.href}
          prefetch={false}
          data-easy="settings-row"
          className="flex min-h-12 items-center gap-3 px-4 text-sm text-text-main transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        >
          <span className="material-symbols-outlined text-[20px] text-text-muted" aria-hidden="true">
            {row.icon}
          </span>
          <span className="min-w-0 flex-1 truncate">{t(row.labelKey)}</span>
          {current && <span className="max-w-[40%] shrink-0 truncate text-[13px] text-text-muted">{current}</span>}
          <span
            className="material-symbols-outlined text-[20px] text-text-muted rtl:rotate-180"
            aria-hidden="true"
          >
            chevron_right
          </span>
        </Link>
      </li>
    );
  };

  const renderGroup = (titleKey: string, rows: readonly Row[]) => (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-[11px] font-medium uppercase tracking-wider text-text-muted">
        {t(titleKey)}
      </h2>
      <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
        {rows.map(renderRow)}
      </ul>
    </section>
  );

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      {renderGroup("everyday", EVERYDAY_ROWS)}
      {renderGroup("howRequestsGoOut", REQUEST_ROWS)}
      {renderGroup("expertGroup", EXPERT_ROWS)}
    </div>
  );
}
