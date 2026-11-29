// The menu places: every one of the 36 pages of version 1.0.11 has exactly ONE visible door: a menu
// item, or a tab, a row, a button or a link on the first screen of the page of its host. It is at most
// two presses from the menu on a wide screen and three on a phone. Nothing counts items: it asks, for
// each page, where its door is. Also: a tab page has no back arrow and its host's title; nothing is
// hidden by a switch or a preset on a new install; a menu choice a person made is kept; old hidden lists
// are ignored; every old address still answers. In-process, no server.
//
//   DATA_DIR=$(mktemp -d) npx tsx --tsconfig tsconfig.json tests/checks/check-menu-places.mts
import fs from "node:fs";
import path from "node:path";

const visibility = await import("../../src/shared/constants/sidebarVisibility.ts");
const {
  SIDEBAR_SECTIONS,
  ALL_PAGE_SECTIONS,
  getSectionItems,
  isUntouchedMinimalMenu,
  normalizeHiddenSidebarItems,
} = visibility;
const { PAGE_TABS, COMBO_BUTTONS } = await import("../../src/shared/constants/pageTabs.ts");
const { BAR_IDS, MORE_HREF, resolvePage } = await import(
  "../../src/shared/components/layouts/pageModel.ts"
);

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const read = (file: string) => fs.readFileSync(file, "utf8");

type Item = ReturnType<typeof getSectionItems>[number];

// The 36 pages of version 1.0.11 (its menu items).
const PAGES = [
  "/home",
  "/dashboard/providers",
  "/dashboard/combos",
  "/dashboard/api-manager",
  "/dashboard/endpoint",
  "/dashboard/combos/live",
  "/dashboard/quota",
  "/dashboard/costs/quota-share",
  "/dashboard/system/proxy",
  "/dashboard/analytics",
  "/dashboard/analytics/combo-health",
  "/dashboard/analytics/utilization",
  "/dashboard/cache",
  "/dashboard/provider-stats",
  "/dashboard/costs",
  "/dashboard/costs/pricing",
  "/dashboard/costs/budget",
  "/dashboard/activity",
  "/dashboard/logs",
  "/dashboard/logs/proxy",
  "/dashboard/logs/console",
  "/dashboard/logs/timeline",
  "/dashboard/audit",
  "/dashboard/health",
  "/dashboard/runtime",
  "/dashboard/playground",
  "/dashboard/settings/general",
  "/dashboard/settings/appearance",
  "/dashboard/settings/security",
  "/dashboard/settings/ai",
  "/dashboard/settings/routing",
  "/dashboard/settings/resilience",
  "/dashboard/settings/advanced",
  "/dashboard/settings/feature-flags",
  "/dashboard/settings/cache",
  "/dashboard/settings/sidebar",
];
// Pages that came with the new menu and need a door too: Try a route and the Settings list.
const EXTRA = ["/dashboard/combos/playground", "/dashboard/settings"];
check("the list holds the 36 pages", new Set(PAGES).size === 36);

const appDir = path.resolve("src/app/(dashboard)");
const all = ALL_PAGE_SECTIONS.flatMap(getSectionItems) as Item[];
const byId = new Map(all.map((item) => [item.id as string, item]));
const byHref = new Map(all.map((item) => [item.href, item]));
check("no page is listed twice", new Set(all.map((item) => item.id)).size === all.length);

// ── The doors ────────────────────────────────────────────────────────────────────────────────
type Door = { kind: "menu" | "tab" | "row" | "button" | "link"; host?: string };
const doors = new Map<string, Door[]>();
const add = (href: string, door: Door) => doors.set(href, [...(doors.get(href) ?? []), door]);

for (const section of SIDEBAR_SECTIONS) {
  for (const item of getSectionItems(section)) add(item.href, { kind: "menu" });
}
for (const [host, tabs] of Object.entries(PAGE_TABS)) {
  for (const tab of tabs) {
    // The first tab of a host is the host's own page, which has its menu item already.
    if (tab.pageId && tab.pageId !== host) add(byId.get(tab.pageId)!.href, { kind: "tab", host });
  }
}
for (const button of COMBO_BUTTONS) add(byId.get(button.pageId)!.href, { kind: "button", host: "combos" });

const list = read("src/app/(dashboard)/dashboard/settings/SettingsListClient.tsx");
for (const m of list.matchAll(/href: "([^"]+)"/g)) add(m[1], { kind: "row", host: "settings" });
const home = read("src/app/(dashboard)/dashboard/home-start/ConnectAppCard.tsx");
const stepsAt = home.indexOf('href="/dashboard/endpoint"');
add("/dashboard/endpoint", { kind: "link", host: "home" });
check(
  "the Steps for each app link is on the Home card, before its fold",
  stepsAt > -1 && (home.indexOf("<details") === -1 || stepsAt < home.indexOf("<details"))
);

const barSet = new Set<string>(BAR_IDS);
const menuIds = new Set(
  SIDEBAR_SECTIONS.flatMap((section) => getSectionItems(section)).map((item) => item.id as string)
);
const wideDepth = (door: Door) => (door.kind === "menu" ? 1 : 2);
// More, then the row (a menu item the bar has no tab for), then the tab, row, button or link.
const phoneDepth = (door: Door) => (door.host && barSet.has(door.host) ? 1 : 2) + 1;

for (const href of [...PAGES, ...EXTRA]) {
  const own = doors.get(href) ?? [];
  const item = byHref.get(href);
  const hasPage = fs.existsSync(path.join(appDir, href.replace(/^\//, ""), "page.tsx"));
  const wide = own.length ? Math.max(...own.map(wideDepth)) : 99;
  const phone = own.length
    ? Math.max(...own.map((door) => (door.kind === "menu" ? (barSet.has(item?.id ?? "") ? 1 : 2) : phoneDepth(door))))
    : 99;
  check(
    `${href}: one door (${own.map((d) => d.kind + (d.host ? " of " + d.host : "")).join("") || "none"}), ${wide} presses wide, ${phone} on a phone`,
    own.length === 1 && hasPage && wide <= 2 && phone <= 3
  );
}
const strays = [...doors.keys()].filter((href) => ![...PAGES, ...EXTRA].includes(href));
check("no door leads to an address outside the list", strays.length === 0, strays.join(" "));

// What a door of each kind needs in the code.
const layout = read("src/shared/components/layouts/DashboardLayout.tsx");
check("the shell draws the one tab bar above every page", /<PageTabs\s*\/>/.test(layout));
const combosPage = read("src/app/(dashboard)/dashboard/combos/page.tsx");
check("the Combos page draws its three buttons", /COMBO_BUTTONS\.map/.test(combosPage) && COMBO_BUTTONS.length === 3);
check(
  "no door is in a closed fold",
  !/<details|<summary|<Fold/.test(list) &&
    !/<details/.test(read("src/shared/components/PageTabs.tsx")) &&
    !/<details/.test(read("src/shared/components/Sidebar.tsx")) &&
    !/<details/.test(read("src/app/(dashboard)/dashboard/more/MoreClient.tsx"))
);

// A tab page: no back arrow, its host's title; a row, button or link page: a back arrow to its host.
for (const item of all) {
  if (!item.parent) continue;
  const model = resolvePage(item.href);
  const host = byId.get(item.parent);
  if (item.tab) {
    check(
      `${item.href} is a tab: no back arrow, the title of ${item.parent}`,
      model.exact && model.back === undefined && model.host?.id === item.parent && menuIds.has(item.parent)
    );
    check(
      `${item.href} is in the tab bar of ${item.parent}`,
      Object.entries(PAGE_TABS).some(
        ([hostId, tabs]) => hostId === item.parent && tabs.some((tab) => tab.pageId === item.id)
      )
    );
  } else {
    check(`${item.href} leads back to ${item.parent}`, model.back === host?.href);
  }
}
check(
  "every tab bar belongs to a menu item and names only pages whose parent it is",
  Object.entries(PAGE_TABS).every(
    ([hostId, tabs]) =>
      menuIds.has(hostId) &&
      tabs.every((tab) => !tab.pageId || tab.pageId === hostId || byId.get(tab.pageId)?.parent === hostId)
  )
);
check(
  "the Cache page shows the cache health too (one tab, one page)",
  /CacheHealthTab/.test(read("src/app/(dashboard)/dashboard/cache/page.tsx"))
);
const analyticsPage = read("src/app/(dashboard)/dashboard/analytics/page.tsx");
check(
  "the old Usage addresses with ?tab= land on their tab",
  /"cache-health": "\/dashboard\/cache"/.test(analyticsPage) &&
    /utilization: "\/dashboard\/analytics\/utilization"/.test(analyticsPage) &&
    /"combo-health": "\/dashboard\/analytics\/combo-health"/.test(analyticsPage)
);

// ── Nothing hidden for a new install; a choice is kept; old lists are ignored ─────────────────
check("the presets are gone", !("SIDEBAR_PRESETS" in visibility) && !("getSidebarPresetHiddenItems" in visibility));
const LEGACY_MINIMAL = [
  "endpoints", "combos-live", "quota", "costs-quota-share", "analytics-combo-health",
  "analytics-utilization", "cache", "provider-stats", "activity", "logs", "logs-proxy",
  "logs-console", "logs-timeline", "health", "runtime", "costs", "costs-pricing", "costs-budget",
  "audit", "playground", "settings-general", "settings-appearance", "settings-ai",
  "settings-routing", "settings-resilience", "settings-advanced", "settings-security",
  "settings-feature-flags", "settings-cache", "settings-sidebar",
];
check(
  "the minimal list of 1.0.12 and 1.0.13 without a choice mark is no choice",
  isUntouchedMinimalMenu(LEGACY_MINIMAL, undefined)
);
check("the same list with a choice mark is a choice", !isUntouchedMinimalMenu(LEGACY_MINIMAL, true));
check("a list with one item hidden is a choice", !isUntouchedMinimalMenu(["audit"], undefined));
check(
  "a saved hidden list of old ids is ignored (only menu items remain)",
  normalizeHiddenSidebarItems(["audit", "runtime", "logs", "costs-pricing"]).join() === "logs"
);
const { getSettings, updateSettings } = await import("../../src/lib/db/settings.ts");
type Stored = Record<string, unknown>;
const fresh = (await getSettings()) as Stored;
check("a fresh install shows every item", (fresh.hiddenSidebarItems as string[]).length === 0);
await updateSettings({ hiddenSidebarItems: LEGACY_MINIMAL });
const old = (await getSettings()) as Stored;
check("a stored minimal list of 1.0.13 shows every item", (old.hiddenSidebarItems as string[]).length === 0);
await updateSettings({ hiddenSidebarItems: ["logs", "health"] });
const chosen = (await getSettings()) as Stored;
check("hidden items he chose are kept", (chosen.hiddenSidebarItems as string[]).join() === "logs,health");

// The sidebar has no fold, no pin and no switch; the Settings list has no fold.
const sidebar = read("src/shared/components/Sidebar.tsx");
check(
  "group headings are plain labels (no fold, no pin, no Show all switch)",
  !/<details|toggleSection|pinnedSections|togglePin|handleMenuModeToggle|showAllMenus/.test(sidebar)
);
check("the Settings list has no fold", !/<details|<summary/.test(list));

// Every old address still has its page file.
const OLD_ADDRESSES = [...PAGES, ...EXTRA, "/dashboard/system", "/dashboard/limits", "/dashboard/usage"];
const missing = OLD_ADDRESSES.filter(
  (address) => !fs.existsSync(path.join(appDir, address.replace(/^\//, ""), "page.tsx"))
);
check("every old address has its page", missing.length === 0, missing.join(" "));
const unknown = all.filter((item) => !OLD_ADDRESSES.includes(item.href)).map((item) => item.href);
check("every page of the lists is an old address", unknown.length === 0, unknown.join(" "));

// Words.
const en = JSON.parse(fs.readFileSync("src/i18n/messages/en.json", "utf8"));
const WORDS: Record<string, string> = {
  accounts: "Accounts",
  keys: "Keys",
  usage: "Usage",
  settings: "Settings",
  status: "Status",
  addYourFirstAccount: "Add your first AI account",
  addAccount: "Add account",
  connectCodingTool: "Connect a coding tool",
  address: "Address",
  key: "Key",
  model: "Model",
  makeKey: "Make a key",
  useKeyFromKeys: "Use a key from Keys",
  stepsForEachApp: "Steps for each app",
  tryInTerminal: "Try it in a terminal",
  codingTool: "Coding tool",
  works: "Works",
  needsAttention: "Needs attention",
  turnedOff: "Turned off",
  noAccountYet: "No account yet.",
  allProviders: "All providers",
  limits: "Limits",
  imagesSpeechSearch: "Images, speech and search",
  models: "Models",
  options: "Options",
  test: "Test",
  edit: "Edit",
  turnOff: "Turn off",
  turnOn: "Turn on",
  remove: "Remove",
  newCombo: "New combo",
  more: "More",
  liveView: "Live view",
  tryRoute: "Try a route",
  readyMadeCombos: "Ready-made combos",
  filter: "Filter",
  overview: "Overview",
  requests: "Requests",
  costs: "Costs",
  moreCharts: "More charts",
  comboHealth: "Combo health",
  limitsUsed: "Limits used",
  cache: "Cache",
  routeTrace: "Route trace",
  speedByAccount: "Speed by account",
  serverLog: "Server log",
  proxyLog: "Proxy log",
  timeline: "Timeline",
  prices: "Prices",
  budget: "Budget",
  quotaSharing: "Quota sharing",
  auditLog: "Audit log",
  passwordAndAccess: "Password and access",
  appearance: "Appearance",
  yourData: "Your data",
  advanced: "Advanced",
  ai: "AI",
  routing: "Routing",
  whenProviderFails: "When a provider fails",
  expert: "Expert",
  featureFlags: "Feature flags",
  menu: "Menu",
  proxy: "Proxy",
  showProviderMap: "Show provider map on Home",
};
const wrong = Object.entries(WORDS)
  .filter(([key, value]) => en.easy?.[key] !== value)
  .map(([key]) => key);
check("every word of the easy design is in en.json", wrong.length === 0, wrong.join(" "));
check(
  "counted words",
  typeof en.easy?.accountsNeedAttention === "string" &&
    typeof en.easy?.accountsCount === "string" &&
    en.easy.accountsNeedAttention.includes("{n, plural,") &&
    en.easy.accountsCount.includes("{n, plural,")
);
const noLabel = all
  .filter((item) => typeof en.sidebar?.[item.i18nKey] !== "string")
  .map((item) => item.id);
check("every page has its word in the menu", noLabel.length === 0, noLabel.join(" "));
const noTitle = ALL_PAGE_SECTIONS.filter(
  (section) => typeof en.sidebar?.[section.titleKey] !== "string"
).map((section) => section.id);
check("every group has its heading word", noTitle.length === 0, noTitle.join(" "));
check(
  "the older names are found by quick search",
  ["Providers", "API Keys", "Endpoints", "Provider Quota", "Logs", "Storage", "Security"].every(
    (name) => all.some((item) => item.aliases?.includes(name))
  )
);

// ── The phone: the bar, and the More page with its search ───────────────────────────────────
check("every tab of the phone bar is a menu item", BAR_IDS.every((id) => menuIds.has(id)));
const moreDir = path.join(appDir, MORE_HREF.replace(/^\//, ""));
check("the More page exists", fs.existsSync(path.join(moreDir, "page.tsx")));
const moreSrc = read(path.join(moreDir, "MoreClient.tsx"));
check(
  "the More page lists the menu items the bar has no tab for, with no cut",
  /SIDEBAR_SECTIONS/.test(moreSrc) && !/\.slice\(/.test(moreSrc)
);
check(
  "the More search reads every page and every tab, with their older names",
  /ALL_PAGE_SECTIONS/.test(moreSrc) && /PAGE_TABS/.test(moreSrc) && /aliases/.test(moreSrc)
);
const barSrc = read("src/shared/components/layouts/BottomBar.tsx");
check("the bar has the More tab", /MORE_HREF/.test(barSrc) && /BAR_ITEMS/.test(barSrc));
check("the wide sidebar is no fold", !/<details|aria-expanded/.test(sidebar));

process.exit(failed ? 1 : 0);
