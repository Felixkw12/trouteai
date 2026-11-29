/** The ten items of the menu, in order. Only these can be hidden or ordered on the Menu page. */
export const HIDEABLE_SIDEBAR_ITEM_IDS = [
  "home",
  "providers",
  "combos",
  "api-manager",
  "analytics",
  "logs",
  "quota",
  "costs",
  "health",
  "settings",
] as const;

/** Every other page: a tab, a row, a button or a link on the first screen of the page of its host. */
export const SIDEBAR_PAGE_ITEM_IDS = [
  "endpoints",
  "combos-live",
  "combos-playground",
  "playground",
  "analytics-combo-health",
  "cache",
  "provider-stats",
  "logs-proxy",
  "logs-console",
  "logs-timeline",
  "activity",
  "audit",
  "analytics-utilization",
  "costs-quota-share",
  "costs-pricing",
  "costs-budget",
  "runtime",
  "proxy",
  "settings-general",
  "settings-appearance",
  "settings-ai",
  "settings-routing",
  "settings-resilience",
  "settings-advanced",
  "settings-security",
  "settings-feature-flags",
  "settings-cache",
  "settings-sidebar",
] as const;

export type HideableSidebarItemId = (typeof HIDEABLE_SIDEBAR_ITEM_IDS)[number];

export type SidebarPageItemId = (typeof SIDEBAR_PAGE_ITEM_IDS)[number];

export type SidebarItemId = HideableSidebarItemId | SidebarPageItemId;

export type SidebarSectionId = "home" | "setup" | "watch" | "settings" | "pages";

export interface SidebarItemDefinition {
  id: SidebarItemId;
  href: string;
  i18nKey: string;
  subtitleKey?: string;
  /** Literal label shown when `i18nKey` has no translation (avoids per-locale edits). */
  labelFallback?: string;
  /** Literal subtitle shown when `subtitleKey` is absent/untranslated. */
  subtitleFallback?: string;
  icon: string;
  exact?: boolean;
  external?: boolean;
  /** A page that has no menu item of its own: the item it belongs to (back arrow, active mark). */
  parent?: SidebarItemId;
  /** The page is a tab in the tab bar of its parent's page: no back arrow, the parent's title. */
  tab?: boolean;
  /** The page answers and is found by quick search but has no menu item (the settings list). */
  offMenu?: boolean;
  /** Other names of the page (the words of older versions) that quick search also finds. */
  aliases?: readonly string[];
}

export interface SidebarItemGroup {
  type: "group";
  id: string;
  titleKey: string;
  titleFallback: string;
  items: readonly SidebarItemDefinition[];
}

export type SidebarSectionChild = SidebarItemDefinition | SidebarItemGroup;

export interface SidebarSectionDefinition {
  id: SidebarSectionId;
  titleKey: string;
  titleFallback: string;
  children: readonly SidebarSectionChild[];
  showTitle?: boolean;
  /** The heading is a link to this address (a plain label otherwise). */
  headingHref?: string;
  visibility?: "always" | "debug";
  defaultPinned?: boolean;
}

export type SidebarItemOrder = Partial<Record<SidebarSectionId, string[]>>;
