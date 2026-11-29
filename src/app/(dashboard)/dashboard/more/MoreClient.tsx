"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { APP_CONFIG } from "@/shared/constants/appConfig";
import {
  HIDDEN_SIDEBAR_ITEMS_SETTING_KEY,
  SIDEBAR_SECTIONS,
  ALL_PAGE_SECTIONS,
  getSectionItems,
  normalizeHiddenSidebarItems,
} from "@/shared/constants/sidebarVisibility";
import { Row, Rows, GroupHead } from "@/shared/components/easy";
import { BAR_IDS, pageById } from "@/shared/components/layouts/pageModel";
import { PAGE_TABS } from "@/shared/constants/pageTabs";
import { usePageHead } from "@/shared/components/layouts/PageHeadContext";
import RestartButton from "@/shared/components/layouts/RestartButton";

/** The More page of the phone: every page that has no tab on the bar, in the groups of the wide menu. */
export default function MoreClient() {
  const t = useTranslations("sidebar");
  const te = useTranslations("easyShell");
  const tt = useTranslations("easy");
  const th = useTranslations("header");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  usePageHead({ title: te("moreTitle"), intro: te("moreIntro") });

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/settings", { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        setHidden(new Set(normalizeHiddenSidebarItems(data?.[HIDDEN_SIDEBAR_ITEMS_SETTING_KEY])));
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  const needle = query.trim().toLowerCase();
  // Without a search: the menu items the bar has no tab for. With a search: every page and every tab,
  // by its name and by the names of older versions.
  const groups = SIDEBAR_SECTIONS.map((section) => ({
    section,
    items: getSectionItems(section)
      .filter((item) => !BAR_IDS.includes(item.id) && !hidden.has(item.id))
      .map((item) => ({ item, label: t(item.i18nKey), sub: undefined as string | undefined })),
  })).filter((group) => group.items.length > 0);

  const tabOf = (pageId: string) =>
    Object.values(PAGE_TABS)
      .flat()
      .find((tab) => tab.pageId === pageId);
  const found = needle
    ? ALL_PAGE_SECTIONS.flatMap(getSectionItems).flatMap((item) => {
        const label = t(item.i18nKey);
        const tab = tabOf(item.id);
        const tabLabel = tab ? tt(tab.labelKey) : "";
        const own = `${label} ${tabLabel} ${(item.aliases ?? []).join(" ")}`;
        if (!own.toLowerCase().includes(needle)) return [];
        const host = item.parent ? pageById(item.parent) : undefined;
        return [
          {
            key: item.id,
            icon: item.icon,
            label: tabLabel || label,
            href: item.href,
            sub: host ? t(host.i18nKey) : undefined,
          },
        ];
      })
    : [];
  // Tabs that are views of a page (no page of their own): found by their name too.
  const foundTabs = needle
    ? Object.entries(PAGE_TABS).flatMap(([hostId, tabs]) =>
        tabs
          .filter((tab) => !tab.pageId && tt(tab.labelKey).toLowerCase().includes(needle))
          .map((tab) => ({
            key: `${hostId}:${tab.id}`,
            icon: tab.icon,
            label: tt(tab.labelKey),
            href: tab.href,
            sub: t(pageById(hostId)?.i18nKey ?? hostId),
          }))
      )
    : [];
  const results = [...found, ...foundTabs];

  const signOut = async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        router.push("/login");
        router.refresh();
      }
    } catch {
      // the page stays; the button can be pressed again
    }
  };

  return (
    <div>
      <label className="relative mb-1 block">
        <span className="sr-only">{te("moreSearch")}</span>
        <span
          className="material-symbols-outlined pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[20px] text-text-muted"
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={te("moreSearch")}
          className="w-full rounded-control border border-border-strong bg-surface ps-10 pe-3 text-sm text-text-main"
        />
      </label>

      {needle ? (
        results.length > 0 ? (
          <Rows className="mt-3">
            {results.map((row) => (
              <Row key={row.key} icon={row.icon} title={row.label} sub={row.sub} href={row.href} />
            ))}
          </Rows>
        ) : (
          <p className="mt-6 text-center text-sm text-text-muted">{te("moreNothingFound")}</p>
        )
      ) : (
        groups.map(({ section, items }) => (
          <section key={section.id} data-easy="more-group">
            {section.showTitle !== false && <GroupHead title={t(section.titleKey)} />}
            <Rows className={section.showTitle === false ? "mt-3" : undefined}>
              {items.map(({ item, label }) => (
                <Row key={item.id} icon={item.icon} title={label} href={item.href} />
              ))}
            </Rows>
          </section>
        ))
      )}

      <GroupHead title={APP_CONFIG.name} />
      <Rows>
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <span className="min-w-0 flex-1 text-xs tabular-nums text-text-muted">
            {APP_CONFIG.name} {APP_CONFIG.version}
          </span>
          <RestartButton variant="row" />
          <button
            type="button"
            onClick={signOut}
            className="btn-lift inline-flex min-h-[var(--tap)] cursor-pointer items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-text-main hover:bg-surface-2"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            {th("logout")}
          </button>
        </div>
      </Rows>
    </div>
  );
}
