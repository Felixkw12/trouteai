"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Toggle from "@/shared/components/Toggle";
import {
  HIDDEN_SIDEBAR_ITEMS_SETTING_KEY,
  SIDEBAR_ITEM_ORDER_KEY,
  SIDEBAR_CHOICE_MADE_KEY,
  SIDEBAR_SETTINGS_UPDATED_EVENT,
  SIDEBAR_SECTIONS,
  applyItemOrder,
  getSectionItems,
  normalizeHiddenSidebarItems,
  type HideableSidebarItemId,
  type SidebarItemDefinition,
  type SidebarItemOrder,
  type SidebarSectionId,
} from "@/shared/constants/sidebarVisibility";

// The Menu page: the order and the visibility of the ten items of the menu. Nothing else is
// configured here (no presets): the tabs of each item are part of its page.
// Settings is protected: the Menu page is reached through it.
const PROTECTED_ITEM_IDS = new Set<string>(["settings"]);

export default function SidebarTab() {
  const tSidebar = useTranslations("sidebar");
  const te = useTranslations("easy");
  const [loading, setLoading] = useState(true);
  const [hidden, setHidden] = useState<HideableSidebarItemId[]>([]);
  const [itemOrder, setItemOrder] = useState<SidebarItemOrder>({});
  const isDispatchingRef = useRef(false);

  const label = useCallback(
    (key: string, fallback: string) =>
      typeof tSidebar.has === "function" && tSidebar.has(key) ? tSidebar(key) : fallback,
    [tSidebar]
  );

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        setHidden(normalizeHiddenSidebarItems(data?.[HIDDEN_SIDEBAR_ITEMS_SETTING_KEY]));
        setItemOrder(
          data?.[SIDEBAR_ITEM_ORDER_KEY] && typeof data[SIDEBAR_ITEM_ORDER_KEY] === "object"
            ? data[SIDEBAR_ITEM_ORDER_KEY]
            : {}
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Stay in step when the menu is changed from elsewhere while this page is open.
  useEffect(() => {
    const onUpdated = (event: Event) => {
      if (isDispatchingRef.current) return;
      const detail = (event as CustomEvent<Record<string, unknown>>).detail || {};
      if (HIDDEN_SIDEBAR_ITEMS_SETTING_KEY in detail) {
        setHidden(normalizeHiddenSidebarItems(detail[HIDDEN_SIDEBAR_ITEMS_SETTING_KEY]));
      }
    };
    window.addEventListener(SIDEBAR_SETTINGS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(SIDEBAR_SETTINGS_UPDATED_EVENT, onUpdated);
  }, []);

  const patch = async (updates: Record<string, unknown>) => {
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        // A saved choice is marked, so the minimal list of older versions is told apart from it.
        body: JSON.stringify({ ...updates, [SIDEBAR_CHOICE_MADE_KEY]: true }),
      });
      if (res.ok) {
        isDispatchingRef.current = true;
        try {
          window.dispatchEvent(new CustomEvent(SIDEBAR_SETTINGS_UPDATED_EVENT, { detail: updates }));
        } finally {
          isDispatchingRef.current = false;
        }
      } else {
        console.error("Failed to update the menu:", res.statusText);
      }
    } catch (err) {
      console.error("Error updating the menu:", err);
    }
  };

  const toggle = (id: HideableSidebarItemId) => {
    if (PROTECTED_ITEM_IDS.has(id)) return;
    const next = hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id];
    setHidden(next);
    patch({ [HIDDEN_SIDEBAR_ITEMS_SETTING_KEY]: next });
  };

  const move = (sectionId: SidebarSectionId, ids: string[], from: number, to: number) => {
    if (to < 0 || to >= ids.length) return;
    const order = [...ids];
    [order[from], order[to]] = [order[to], order[from]];
    const next = { ...itemOrder, [sectionId]: order };
    setItemOrder(next);
    patch({ [SIDEBAR_ITEM_ORDER_KEY]: next });
  };

  const reset = () => {
    setHidden([]);
    setItemOrder({});
    patch({ [HIDDEN_SIDEBAR_ITEMS_SETTING_KEY]: [], [SIDEBAR_ITEM_ORDER_KEY]: {} });
  };

  if (loading) return <div className="py-8 text-center text-sm text-text-muted">…</div>;

  const hiddenSet = new Set<string>(hidden);
  const button =
    "inline-flex size-11 items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-text-main disabled:opacity-30 sm:size-9";

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <p className="text-sm text-text-muted">{te("menuIntro")}</p>
      {SIDEBAR_SECTIONS.map((section) => {
        const items = applyItemOrder(section.children, itemOrder[section.id] ?? []).flatMap((child) =>
          getSectionItems({ children: [child] })
        ) as SidebarItemDefinition[];
        const ids = items.map((item) => item.id as string);
        return (
          <section key={section.id} className="flex flex-col gap-2">
            {section.showTitle !== false && (
              <h2 className="px-1 text-[11px] font-medium uppercase tracking-wider text-text-muted">
                {label(section.titleKey, section.titleFallback)}
              </h2>
            )}
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
              {items.map((item, index) => {
                const id = item.id as HideableSidebarItemId;
                const locked = PROTECTED_ITEM_IDS.has(id);
                const name = label(item.i18nKey, item.id);
                return (
                  <li key={id} className="flex min-h-14 items-center gap-2 ps-4 pe-2">
                    <span className="material-symbols-outlined text-[20px] text-text-muted" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-text-main">{name}</span>
                    {ids.length > 1 && (
                      <>
                        <button
                          type="button"
                          className={button}
                          disabled={index === 0}
                          onClick={() => move(section.id, ids, index, index - 1)}
                          aria-label={`${te("moveUp")}: ${name}`}
                        >
                          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                            arrow_upward
                          </span>
                        </button>
                        <button
                          type="button"
                          className={button}
                          disabled={index === ids.length - 1}
                          onClick={() => move(section.id, ids, index, index + 1)}
                          aria-label={`${te("moveDown")}: ${name}`}
                        >
                          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                            arrow_downward
                          </span>
                        </button>
                      </>
                    )}
                    {locked ? (
                      <span
                        className="material-symbols-outlined px-2 text-[18px] text-text-muted/70"
                        title={tSidebar("cannotHide")}
                        aria-label={tSidebar("alwaysVisible")}
                      >
                        lock
                      </span>
                    ) : (
                      <Toggle checked={!hiddenSet.has(id)} onChange={() => toggle(id)} />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <button
        type="button"
        onClick={reset}
        className="btn-lift inline-flex min-h-[var(--tap)] cursor-pointer items-center justify-center self-start rounded-control border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-text-main hover:bg-surface-2"
      >
        {te("menuReset")}
      </button>
    </div>
  );
}
