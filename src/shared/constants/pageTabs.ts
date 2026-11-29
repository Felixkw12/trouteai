import type { SidebarItemId } from "./sidebarVisibility/types";

/**
 * The tab bars of the pages of the menu. A host page shows every one of its tabs by name on its first
 * screen; each tab is a page with its own address (`pageId` is its page, the host's own id for the first
 * tab) or a view of the host page chosen by `?tab=` (`query`). `labelKey` is a word of the `easy` group.
 */
export interface PageTabDefinition {
  id: string;
  href: string;
  labelKey: string;
  icon: string;
  /** The page of the tab, when it has its own address (a menu item or a page of the list). */
  pageId?: SidebarItemId;
  /** The value of `?tab=` that lights this tab on the host page. */
  query?: string;
}

export type PageTabHostId = "analytics" | "logs" | "quota" | "costs" | "health";

export const PAGE_TABS: Record<PageTabHostId, readonly PageTabDefinition[]> = {
  analytics: [
    { id: "overview", pageId: "analytics", href: "/dashboard/analytics", labelKey: "overview", icon: "analytics" },
    { id: "speed", pageId: "provider-stats", href: "/dashboard/provider-stats", labelKey: "tabSpeed", icon: "speed" },
    { id: "combo-health", pageId: "analytics-combo-health", href: "/dashboard/analytics/combo-health", labelKey: "comboHealth", icon: "monitor_heart" },
    { id: "cache", pageId: "cache", href: "/dashboard/cache", labelKey: "cache", icon: "cached" },
    { id: "route-trace", href: "/dashboard/analytics?tab=route-trace", query: "route-trace", labelKey: "routeTrace", icon: "alt_route" },
  ],
  logs: [
    { id: "requests", pageId: "logs", href: "/dashboard/logs", labelKey: "requests", icon: "description" },
    { id: "proxy-log", pageId: "logs-proxy", href: "/dashboard/logs/proxy", labelKey: "proxyLog", icon: "lan" },
    { id: "server-log", pageId: "logs-console", href: "/dashboard/logs/console", labelKey: "serverLog", icon: "terminal" },
    { id: "timeline", pageId: "logs-timeline", href: "/dashboard/logs/timeline", labelKey: "timeline", icon: "view_timeline" },
    { id: "activity", pageId: "activity", href: "/dashboard/activity", labelKey: "tabActivity", icon: "timeline" },
    { id: "audit", pageId: "audit", href: "/dashboard/audit", labelKey: "auditLog", icon: "policy" },
  ],
  quota: [
    { id: "limits", pageId: "quota", href: "/dashboard/quota", labelKey: "tabLimitsNow", icon: "tune" },
    { id: "used", pageId: "analytics-utilization", href: "/dashboard/analytics/utilization", labelKey: "tabUsedOverTime", icon: "bar_chart" },
    { id: "sharing", pageId: "costs-quota-share", href: "/dashboard/costs/quota-share", labelKey: "quotaSharing", icon: "pie_chart" },
  ],
  costs: [
    { id: "costs", pageId: "costs", href: "/dashboard/costs", labelKey: "costs", icon: "account_balance_wallet" },
    { id: "prices", pageId: "costs-pricing", href: "/dashboard/costs/pricing", labelKey: "prices", icon: "price_change" },
    { id: "budgets", pageId: "costs-budget", href: "/dashboard/costs/budget", labelKey: "tabBudgets", icon: "savings" },
  ],
  health: [
    { id: "health", pageId: "health", href: "/dashboard/health", labelKey: "tabHealth", icon: "health_and_safety" },
    { id: "runtime", pageId: "runtime", href: "/dashboard/runtime", labelKey: "tabRuntime", icon: "bolt" },
  ],
};

/** The three buttons at the top of the Combos page. */
export const COMBO_BUTTONS: readonly { id: string; pageId: SidebarItemId; href: string; labelKey: string; icon: string }[] = [
  { id: "live", pageId: "combos-live", href: "/dashboard/combos/live", labelKey: "liveView", icon: "account_tree" },
  { id: "try", pageId: "combos-playground", href: "/dashboard/combos/playground", labelKey: "tryRoute", icon: "alt_route" },
  { id: "playground", pageId: "playground", href: "/dashboard/playground", labelKey: "tabPlayground", icon: "science" },
];

export function isPageTabHost(id: string | undefined): id is PageTabHostId {
  return id !== undefined && Object.prototype.hasOwnProperty.call(PAGE_TABS, id);
}
