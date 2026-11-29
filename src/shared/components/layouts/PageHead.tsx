"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import ProviderIcon from "../ProviderIcon";
import ThemeToggle from "../ThemeToggle";
import TokenHealthBadge from "../TokenHealthBadge";
import DegradationBadge from "../DegradationBadge";
import LanguageSelector from "../LanguageSelector";
import { LANGUAGES } from "@/i18n/config";
import {
  OAUTH_PROVIDERS,
  APIKEY_PROVIDERS,
  NOAUTH_PROVIDERS,
  CLAUDE_CODE_COMPATIBLE_PREFIX,
  OPENAI_COMPATIBLE_PREFIX,
  ANTHROPIC_COMPATIBLE_PREFIX,
} from "@/shared/constants/providers";
import { resolvePage } from "./pageModel";
import { usePageHeadState } from "./PageHeadContext";
import { useTiaSlot } from "./TiaSlot";

// The head's one line under the title, for pages that do not set their own (usePageHead).
const HEADER_DESCRIPTIONS: Record<string, string> = {
  endpoints: "endpointDescription",
  quota: "limitsDescription",
  runtime: "runtimeDescription",
  playground: "playgroundDescription",
  logs: "logsDescription",
  audit: "auditDescription",
  health: "healthDescription",
  proxy: "proxyDescription",
  costs: "costsDescription",
  cache: "cacheDescription",
  "analytics-utilization": "analyticsUtilizationDescription",
  "analytics-combo-health": "analyticsComboHealthDescription",
  "costs-budget": "costsBudgetDescription",
  "costs-pricing": "costsPricingDescription",
  "logs-proxy": "logsProxyDescription",
  "logs-console": "logsConsoleDescription",
  "settings-general": "settingsGeneralDescription",
  "settings-appearance": "settingsAppearanceDescription",
  "settings-ai": "settingsAiDescription",
  "settings-security": "settingsSecurityDescription",
  "settings-routing": "settingsRoutingDescription",
  "settings-resilience": "settingsResilienceDescription",
  "settings-cache": "settingsCacheDescription",
  "settings-advanced": "settingsAdvancedDescription",
};

const isE2EMode = process.env.NEXT_PUBLIC_TROUTEAI_E2E_MODE === "1";

const MENU_INTRO: Record<string, string> = {
  home: "introHome",
  providers: "introAccounts",
  combos: "introCombos",
  "api-manager": "introKeys",
  analytics: "introUsage",
  logs: "introLogs",
  quota: "introLimits",
  costs: "introCosts",
  health: "introHealth",
  settings: "introSettings",
};

function useDerived(pathname: string | null) {
  const ts = useTranslations("sidebar");
  const th = useTranslations("header");
  const te = useTranslations("easy");
  const tsh = useTranslations("easyShell");
  const page = resolvePage(pathname);

  let title = "";
  let intro = "";
  let providerId: string | undefined;

  const providerMatch = pathname?.match(/\/providers\/([^/]+)$/);
  if (providerMatch) {
    const pid = providerMatch[1];
    const info = OAUTH_PROVIDERS[pid] || NOAUTH_PROVIDERS[pid] || APIKEY_PROVIDERS[pid];
    if (info) {
      title = info.name;
      providerId = info.id;
    } else if (pid.startsWith(CLAUDE_CODE_COMPATIBLE_PREFIX)) title = "CC Compatible";
    else if (pid.startsWith(OPENAI_COMPATIBLE_PREFIX)) title = th("openaiCompatible");
    else if (pid.startsWith(ANTHROPIC_COMPATIBLE_PREFIX)) title = th("anthropicCompatible");
  }
  if (!title && pathname?.startsWith("/dashboard/media-providers")) title = te("accountMedia");
  if (!title && page.item) {
    // A tab page shows the title of its host; the one line under it is the tab's own.
    title = ts((page.host ?? page.item).i18nKey);
    if (page.exact) {
      const key = MENU_INTRO[page.item.id];
      const descKey = HEADER_DESCRIPTIONS[page.item.id] ?? HEADER_DESCRIPTIONS[page.host?.id ?? ""];
      intro = key ? tsh(key) : descKey ? th(descKey) : "";
    }
  }
  return { title, intro, providerId, back: page.back };
}

/** The one head of every page: back arrow (a detail page), title, one line, and the tools: search, the
    dark and light button, sign out. Never in it: version, restart. */
export default function PageHead({ onSearch }: { onSearch: () => void }) {
  const pathname = usePathname();
  const t = useTranslations("easyShell");
  const { override, setSlot } = usePageHeadState();
  const derived = useDerived(pathname);
  const tia = useTiaSlot();
  const router = useRouter();
  const th = useTranslations("header");

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        router.push("/login");
        router.refresh();
      }
    } catch (err) {
      console.error("Failed to logout:", err);
    }
  };

  const title = override.title ?? derived.title;
  const intro = override.intro ?? derived.intro;

  return (
    <header
      data-easy="head"
      className="sticky top-0 z-20 grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 border-b border-border bg-[color-mix(in_srgb,var(--color-bg)_96%,transparent)] px-4 pb-2.5 pt-[calc(10px+env(safe-area-inset-top))] backdrop-blur-[10px] wide:px-6"
    >
      {derived.back ? (
        <Link
          href={derived.back}
          prefetch={false}
          data-easy="back"
          aria-label={t("back")}
          className="easy-iconbtn -ms-1.5 me-0.5"
        >
          <span className="material-symbols-outlined text-[20px] rtl:rotate-180" aria-hidden="true">
            arrow_back
          </span>
        </Link>
      ) : null}
      <div
        className={`flex min-w-[120px] items-center gap-2.5 ${derived.back ? "col-start-2" : "col-span-2 col-start-1"}`}
      >
        {derived.providerId && (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-control bg-surface-2">
            <ProviderIcon providerId={derived.providerId} size={18} type="color" />
          </span>
        )}
        {title && (
          <h1 data-easy="title" className="line-clamp-2 min-w-0 break-words text-text-main" title={title}>
            {title}
          </h1>
        )}
      </div>
      <div className="col-start-3 flex items-center gap-1.5">
        <span ref={setSlot} className="flex items-center gap-1.5" />
        <button
          type="button"
          onClick={onSearch}
          aria-label={t("search")}
          title={t("search")}
          className="easy-iconbtn"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            search
          </span>
        </button>
        {tia.enabled && (
          <button
            type="button"
            data-easy="tia-launch"
            onClick={() => tia.setOpen(true)}
            aria-label={t("askTia")}
            className="easy-iconbtn relative wide:hidden"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              auto_awesome
            </span>
            {tia.waiting > 0 && (
              <span className="absolute end-1 top-1 size-2.5 rounded-full bg-warning" aria-hidden="true" />
            )}
          </button>
        )}
        {LANGUAGES.length > 1 && <LanguageSelector />}
        <ThemeToggle />
        {!isE2EMode && <DegradationBadge />}
        {!isE2EMode && <TokenHealthBadge />}
        <button
          type="button"
          onClick={handleLogout}
          title={th("logout")}
          aria-label={th("logout")}
          className="easy-iconbtn hidden hover:!text-error wide:inline-flex"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            logout
          </span>
        </button>
      </div>
      {intro && (
        <p
          data-easy="intro"
          className="col-span-3 mt-0.5 line-clamp-2 text-[13px] text-text-muted wide:line-clamp-none"
          title={intro}
        >
          {intro}
        </p>
      )}
    </header>
  );
}
