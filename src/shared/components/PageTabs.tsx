"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { PAGE_TABS, isPageTabHost, type PageTabDefinition } from "@/shared/constants/pageTabs";
import { pageById, resolvePage } from "@/shared/components/layouts/pageModel";

function pathOf(href: string): string {
  return href.split("?")[0];
}

/** The tab that is lit: the one whose address (and `?tab=` value) is the page's own. */
export function activeTabId(
  tabs: readonly PageTabDefinition[],
  pathname: string,
  tabParam: string | null
): string | undefined {
  const here = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const byQuery = tabs.find((tab) => tab.query && pathOf(tab.href) === here);
  if (byQuery && (tabParam === byQuery.query || (byQuery.query === "route-trace" && tabParam === "route-explain"))) {
    return byQuery.id;
  }
  return tabs.find((tab) => !tab.query && pathOf(tab.href) === here)?.id;
}

/**
 * The one tab bar of the gateway: every tab of a host page by name, in one row. On a phone the row scrolls
 * sideways inside itself and the page never does. Draws nothing on a page that has no tabs. It is placed
 * by the shell above every page, so each tab page shows the same bar.
 */
export default function PageTabs() {
  const barRef = useRef<HTMLElement>(null);
  const [fade, setFade] = useState({ start: false, end: false });
  const measure = useCallback(() => {
    const el = barRef.current;
    if (!el) return;
    const start = el.scrollLeft > 4;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setFade((f) => (f.start === start && f.end === end ? f : { start, end }));
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  });
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The lit tab is always in view: a tab past the visible edge is brought to the middle on arrival.
  useEffect(() => {
    const bar = barRef.current;
    const lit = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!bar || !lit) return;
    const left =
      bar.scrollLeft +
      (lit.getBoundingClientRect().left - bar.getBoundingClientRect().left) -
      (bar.clientWidth - lit.offsetWidth) / 2;
    bar.scrollTo({ left: Math.max(0, left) });
    measure();
  }, [pathname, searchParams, measure]);
  const t = useTranslations("easy");
  const ts = useTranslations("sidebar");
  const page = resolvePage(pathname);
  const hostId = page.exact ? page.rootId : undefined;
  if (!page.item || !isPageTabHost(hostId)) return null;
  const tabs = PAGE_TABS[hostId];
  if (!tabs.some((tab) => pathOf(tab.href) === page.item?.href)) return null;
  const active = activeTabId(tabs, pathname ?? "", searchParams.get("tab"));
  return (
    <nav
      ref={barRef}
      onScroll={measure}
      data-easy="tabs"
      data-fade={fade.start && fade.end ? "both" : fade.start ? "start" : fade.end ? "end" : undefined}
      aria-label={ts(pageById(hostId)?.i18nKey ?? hostId)}
      className="mb-4 flex w-full max-w-full gap-1 overflow-x-auto overscroll-x-contain border-b border-border"
    >
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            prefetch={false}
            data-easy="pagetab"
            aria-current={selected ? "page" : undefined}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {tab.icon}
            </span>
            {t(tab.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}
