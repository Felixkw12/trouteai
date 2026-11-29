"use client";

import ProviderIcon from "@/shared/components/ProviderIcon";
import { usePageHead } from "@/shared/components/layouts/PageHeadContext";
import { getHeaderIconProviderId, providerText } from "../providerPageHelpers";
import type { ProviderMessageTranslator } from "../providerPageHelpers";

interface ProviderInfo {
  id: string;
  name: string;
  website?: string;
  color: string;
  apiType?: string;
  /** Optional operator-supplied remote icon URL for compatible provider nodes. */
  iconUrl?: string;
  /** Short text-badge fallback (e.g. "OC"/"AC"/"CC") shown if `iconUrl` fails to load. */
  textIcon?: string;
}

interface ProviderPageHeaderProps {
  providerId: string;
  providerInfo: ProviderInfo;
  connectionsCount: number;
  isOpenAICompatible: boolean;
  isAnthropicProtocolCompatible: boolean;
  onOpenTutorial: () => void;
  t: ProviderMessageTranslator;
}

export default function ProviderPageHeader({
  providerId,
  providerInfo,
  connectionsCount,
  isOpenAICompatible,
  isAnthropicProtocolCompatible,
  onOpenTutorial,
  t,
}: ProviderPageHeaderProps) {
  // The head above the page already carries the name: a compatible provider's name is set there,
  // the page itself shows the icon, the account count and the website.
  usePageHead({ title: providerInfo.name });
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex shrink-0 items-center justify-center rounded-control"
        style={{ backgroundColor: `${providerInfo.color}15` }}
      >
        <ProviderIcon
          providerId={getHeaderIconProviderId(
            isOpenAICompatible,
            isAnthropicProtocolCompatible,
            providerInfo.id,
            providerInfo.apiType
          )}
          size={40}
          type="color"
          src={providerInfo.iconUrl}
          alt={providerInfo.name}
          fallbackText={providerInfo.textIcon}
          fallbackColor={providerInfo.color}
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-text-muted">
          {t("connectionCountLabel", { count: connectionsCount })}
        </p>
        <div className="flex flex-wrap items-center gap-x-4">
          {providerInfo.website && (
            <a
              href={providerInfo.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-medium hover:underline"
              style={{ color: providerInfo.color }}
            >
              {providerText(t, "websiteLink", "Website")}
              <span className="material-symbols-outlined text-base opacity-60" aria-hidden="true">
                open_in_new
              </span>
            </a>
          )}
          {providerId === "adapta-web" && (
            <button
              onClick={onOpenTutorial}
              className="min-h-11 text-sm font-medium underline underline-offset-2 opacity-70 transition-opacity hover:opacity-100"
              style={{ color: providerInfo.color }}
            >
              {providerText(t, "tutorialLink", "Tutorial")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
