"use client";

import { useCallback, useEffect, useState } from "react";
import { Input } from "@/shared/components";
import { Rows, GroupHead, SwitchRow, FieldBlock } from "@/shared/components/easy";
import { useTranslations } from "next-intl";

type RoutingSettings = {
  fallbackStrategy?: string;
  stickyRoundRobinLimit?: number | string;
  comboStrategy?: string;
  comboStickyRoundRobinLimit?: number | string;
};

type Translate = ReturnType<typeof useTranslations>;

async function patchSettings(body: Record<string, unknown>) {
  const res = await fetch("/api/settings", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("settings patch failed");
  return res.json();
}

async function patchComboDefaultsStrategy(strategy: string) {
  const res = await fetch("/api/settings/combo-defaults", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comboDefaults: { strategy } }),
  });
  if (!res.ok) throw new Error("combo-defaults patch failed");
}

function numericLimit(value: number | string | undefined, fallback: number): number {
  const n = typeof value === "number" ? value : parseInt(String(value), 10);
  return Number.isFinite(n) ? n : fallback;
}

/** Loads/persists the routing-strategy settings and tracks loading/busy state.
 * Extracted out of the component body to keep RoutingStrategyCard's own render
 * function under the complexity/size gate. */
function useRoutingStrategySettings() {
  const [settings, setSettings] = useState<RoutingSettings>({
    fallbackStrategy: "fill-first",
    stickyRoundRobinLimit: 3,
    comboStrategy: "fallback",
    comboStickyRoundRobinLimit: 1,
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setSettings({
        fallbackStrategy: data?.fallbackStrategy || "fill-first",
        stickyRoundRobinLimit: data?.stickyRoundRobinLimit ?? 3,
        comboStrategy: data?.comboStrategy || "fallback",
        comboStickyRoundRobinLimit: data?.comboStickyRoundRobinLimit ?? 1,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }, []);

  return { settings, setSettings, loading, busy, run };
}

type SectionProps = {
  t: Translate;
  busy: boolean;
  settings: RoutingSettings;
  setSettings: React.Dispatch<React.SetStateAction<RoutingSettings>>;
  run: (fn: () => Promise<void>) => Promise<void>;
};

function NumberField({
  title,
  sub,
  min,
  max,
  disabled,
  value,
  onChange,
  onBlur,
}: {
  title: string;
  sub: string;
  min: number;
  max: number;
  disabled: boolean;
  value: number | string;
  onChange: (v: string) => void;
  onBlur: () => void;
}) {
  return (
    <FieldBlock title={title} sub={sub}>
      <Input
        type="number"
        min={min}
        max={max}
        disabled={disabled}
        className="w-28"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
      />
    </FieldBlock>
  );
}

function AccountRoundRobinSection({ t, busy, settings, setSettings, run }: SectionProps) {
  const accountRoundRobin = settings.fallbackStrategy === "round-robin";
  return (
    <>
      <SwitchRow
        title={t("accountRoundRobin")}
        sub={t("accountRoundRobinDesc")}
        checked={accountRoundRobin}
        disabled={busy}
        onChange={() =>
          run(async () => {
            const next = accountRoundRobin ? "fill-first" : "round-robin";
            const updated = await patchSettings({ fallbackStrategy: next });
            setSettings((prev) => ({
              ...prev,
              fallbackStrategy: updated.fallbackStrategy || next,
            }));
          })
        }
      />
      {accountRoundRobin && (
        <NumberField
          title={t("stickyLimit")}
          sub={t("stickyLimitDesc")}
          min={1}
          max={10}
          disabled={busy}
          value={settings.stickyRoundRobinLimit ?? 3}
          onChange={(v) => setSettings((prev) => ({ ...prev, stickyRoundRobinLimit: v }))}
          onBlur={() =>
            run(async () => {
              const limit = Math.min(
                10,
                Math.max(1, parseInt(String(settings.stickyRoundRobinLimit), 10) || 3)
              );
              const updated = await patchSettings({ stickyRoundRobinLimit: limit });
              setSettings((prev) => ({
                ...prev,
                stickyRoundRobinLimit: updated.stickyRoundRobinLimit ?? limit,
              }));
            })
          }
        />
      )}
    </>
  );
}

function ComboRoundRobinSection({ t, busy, settings, setSettings, run }: SectionProps) {
  const comboRoundRobin = settings.comboStrategy === "round-robin";
  return (
    <>
      <SwitchRow
        title={t("comboRoundRobin")}
        sub={t("comboRoundRobinDesc")}
        checked={comboRoundRobin}
        disabled={busy}
        onChange={() =>
          run(async () => {
            const next = comboRoundRobin ? "fallback" : "round-robin";
            const defaultComboStrategy = next === "round-robin" ? "round-robin" : "priority";
            await patchComboDefaultsStrategy(defaultComboStrategy);
            const updated = await patchSettings({ comboStrategy: next });
            setSettings((prev) => ({ ...prev, comboStrategy: updated.comboStrategy || next }));
          })
        }
      />
      {comboRoundRobin && (
        <NumberField
          title={t("comboStickyLimit")}
          sub={t("comboStickyLimitDesc")}
          min={1}
          max={100}
          disabled={busy}
          value={settings.comboStickyRoundRobinLimit ?? 1}
          onChange={(v) => setSettings((prev) => ({ ...prev, comboStickyRoundRobinLimit: v }))}
          onBlur={() =>
            run(async () => {
              const limit = Math.min(
                100,
                Math.max(1, parseInt(String(settings.comboStickyRoundRobinLimit), 10) || 1)
              );
              const updated = await patchSettings({ comboStickyRoundRobinLimit: limit });
              setSettings((prev) => ({
                ...prev,
                comboStickyRoundRobinLimit: updated.comboStickyRoundRobinLimit ?? limit,
              }));
            })
          }
        />
      )}
    </>
  );
}

function RoutingSummaryFooter({
  t,
  accountRoundRobin,
  comboRoundRobin,
  accountStickyDisplay,
  comboStickyDisplay,
}: {
  t: Translate;
  accountRoundRobin: boolean;
  comboRoundRobin: boolean;
  accountStickyDisplay: number;
  comboStickyDisplay: number;
}) {
  return (
    <p data-easy="row" className="px-4 py-3 text-[12.5px] italic leading-snug text-text-muted">
      {accountRoundRobin
        ? t("routingStrategyAccountSummary", { limit: accountStickyDisplay })
        : t("routingStrategyFillFirstSummary")}
      {comboRoundRobin
        ? t("routingStrategyComboSummary", { limit: comboStickyDisplay })
        : t("routingStrategyComboFallbackSummary")}
    </p>
  );
}

/**
 * Style Routing Strategy card (Profile → Routing Strategy parity).
 * Settings → Routing, first card on the page.
 */
export default function RoutingStrategyCard() {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const { settings, setSettings, loading, busy, run } = useRoutingStrategySettings();

  const accountRoundRobin = settings.fallbackStrategy === "round-robin";
  const comboRoundRobin = settings.comboStrategy === "round-robin";
  const accountStickyDisplay = numericLimit(settings.stickyRoundRobinLimit, 3);
  const comboStickyDisplay = numericLimit(settings.comboStickyRoundRobinLimit, 1);

  return (
    <section>
      <GroupHead title={t("routingStrategyTitle")} />
      <Rows>
        {loading ? (
          <p data-easy="row" className="px-4 py-3 text-[12.5px] text-text-muted">
            {tc("loading")}
          </p>
        ) : (
          <>
            <AccountRoundRobinSection
              t={t}
              busy={busy}
              settings={settings}
              setSettings={setSettings}
              run={run}
            />
            <ComboRoundRobinSection
              t={t}
              busy={busy}
              settings={settings}
              setSettings={setSettings}
              run={run}
            />
            <RoutingSummaryFooter
              t={t}
              accountRoundRobin={accountRoundRobin}
              comboRoundRobin={comboRoundRobin}
              accountStickyDisplay={accountStickyDisplay}
              comboStickyDisplay={comboStickyDisplay}
            />
          </>
        )}
      </Rows>
    </section>
  );
}
