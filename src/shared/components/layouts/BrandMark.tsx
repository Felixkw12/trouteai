"use client";

import { useEffect, useState } from "react";
import { APP_CONFIG } from "@/shared/constants/appConfig";
import { SIDEBAR_SETTINGS_UPDATED_EVENT } from "@/shared/constants/sidebarVisibility";

/** The logo mark: a custom logo when one is set under Appearance, else the accent tile. */
export function useBrand(load: boolean) {
  const [name, setName] = useState<string | null>(null);
  const [logo, setLogo] = useState<string | null>(null);

  useEffect(() => {
    if (!load) return;
    const ctrl = new AbortController();
    fetch("/api/settings", { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        setName(data?.instanceName || null);
        setLogo(data?.customLogoBase64 || data?.customLogoUrl || null);
      })
      .catch(() => {});
    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, unknown>>).detail || {};
      if ("instanceName" in detail) setName((detail.instanceName as string) || null);
      if ("customLogoBase64" in detail) setLogo((detail.customLogoBase64 as string) || null);
      else if ("customLogoUrl" in detail) setLogo((detail.customLogoUrl as string) || null);
    };
    window.addEventListener(SIDEBAR_SETTINGS_UPDATED_EVENT, onUpdated as EventListener);
    return () => {
      ctrl.abort();
      window.removeEventListener(SIDEBAR_SETTINGS_UPDATED_EVENT, onUpdated as EventListener);
    };
  }, [load]);

  return { name: name || APP_CONFIG.name, logo };
}

export default function BrandMark({
  size = 36,
  logo,
  name,
}: {
  size?: number;
  logo?: string | null;
  name?: string;
}) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-control bg-primary text-on-primary"
      style={{ width: size, height: size }}
    >
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt={name || APP_CONFIG.name} className="size-[60%] object-contain" />
      ) : (
        <span
          className="material-symbols-outlined"
          style={{ fontSize: Math.round(size * 0.58) }}
          aria-hidden="true"
        >
          alt_route
        </span>
      )}
    </span>
  );
}
