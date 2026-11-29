import {
  ALL_PAGE_SECTIONS,
  SIDEBAR_SECTIONS,
  getSectionItems,
  type SidebarItemDefinition,
} from "@/shared/constants/sidebarVisibility";

/** Every page of the menu, in order: the wide sidebar lists all of them, in open groups. */
export const MENU_ITEMS: readonly SidebarItemDefinition[] = SIDEBAR_SECTIONS.flatMap(getSectionItems);

/** The five tabs of the phone bar; the sixth tab, More, lists every other page. */
export const BAR_IDS: readonly string[] = ["home", "providers", "combos", "api-manager", "analytics"];
export const BAR_ITEMS: readonly SidebarItemDefinition[] = BAR_IDS.map(
  (id) => MENU_ITEMS.find((item) => item.id === id) as SidebarItemDefinition
);

/** The address of the More page. */
export const MORE_HREF = "/dashboard/more";

/** True while the More tab should be lit: the More page, or any page the bar has no tab for. */
export function isMoreActive(pathname: string | null | undefined): boolean {
  if (pathname === MORE_HREF) return true;
  const page = resolvePage(pathname);
  if (page.rootId) return !BAR_IDS.includes(page.rootId);
  return pathname === "/dashboard/settings" || Boolean(pathname?.startsWith("/dashboard/settings/"));
}

const MENU_IDS = new Set<string>(MENU_ITEMS.map((item) => item.id));
const PAGES: readonly SidebarItemDefinition[] = ALL_PAGE_SECTIONS.flatMap(getSectionItems);
const BY_ID = new Map<string, SidebarItemDefinition>(PAGES.map((item) => [item.id, item]));
const BY_HREF = new Map<string, SidebarItemDefinition>(
  PAGES.filter((item) => !item.external).map((item) => [item.href, item])
);

export type PageModel = {
  /** The page found for this address (or the page above it, for a page that is not listed). */
  item?: SidebarItemDefinition;
  /** True when the address is exactly the page's own. */
  exact: boolean;
  /** The menu item this page belongs to (itself, or the one its parents lead to). */
  rootId?: string;
  /** Where the back arrow of the head leads; none on a page of the menu and none on a tab page. */
  back?: string;
  /** For a tab page: its host, whose title the head shows. */
  host?: SidebarItemDefinition;
};

export function pageById(id: string): SidebarItemDefinition | undefined {
  return BY_ID.get(id);
}

function clean(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

export function resolvePage(rawPath: string | null | undefined): PageModel {
  if (!rawPath) return { exact: false };
  const pathname = clean(rawPath);
  let item = BY_HREF.get(pathname);
  let exact = Boolean(item);
  if (!item) {
    let bestLength = 0;
    for (const [href, candidate] of BY_HREF) {
      if (pathname.startsWith(`${href}/`) && href.length > bestLength) {
        item = candidate;
        bestLength = href.length;
      }
    }
  }
  if (!item) return { exact: false };

  let rootId: string | undefined = item.id;
  for (let guard = 0; rootId && !MENU_IDS.has(rootId) && guard < 6; guard += 1) {
    rootId = BY_ID.get(rootId)?.parent;
  }
  if (rootId && !MENU_IDS.has(rootId)) rootId = undefined;

  // A tab page has no back arrow and the title of its host; a row, button or link page leads back to its host.
  const host = item.tab && rootId ? BY_ID.get(rootId) : undefined;
  let back: string | undefined;
  if (!exact) back = item.href;
  else if (!MENU_IDS.has(item.id) && item.parent && !item.tab) back = BY_ID.get(item.parent)?.href;
  return { item, exact, rootId, back, host };
}

export function isMenuActive(itemId: string, pathname: string | null | undefined): boolean {
  return resolvePage(pathname).rootId === itemId;
}
