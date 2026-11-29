"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import Card from "@/shared/components/Card";
import { Fold, GroupHead, RefreshBar, Row, Rows, Stat, StatGrid } from "@/shared/components/easy";
import { usePageHead } from "@/shared/components/layouts/PageHeadContext";
import { CardSkeleton } from "@/shared/components/Loading";
import {
  extractComboRuntimeConfig,
  getComboControlCenterTargets,
  getResolvedComboControlCenterTargets,
  summarizeComboControlCenter,
  type ComboControlCenterCombo,
  type ComboControlCenterHealth,
  type ComboControlCenterMetrics,
  type ComboControlCenterSummary,
  type ComboControlCenterTarget,
  type ComboControlCenterTargetHealth,
} from "@/lib/combos/controlCenter";
import { getProviderDisplayName } from "@/lib/display/names";
import { ROUTING_STRATEGIES } from "@/shared/constants/routingStrategies";

type TimeRange = "1h" | "24h" | "7d" | "30d";

type ComboMetricsResponse = {
  metrics?: ComboControlCenterMetrics | null;
  message?: string;
};

type ComboHealthResponse = {
  combos?: ComboControlCenterHealth[];
};

type CallLogEntry = {
  id?: string;
  requestId?: string;
  timestamp?: string;
  status?: number;
  model?: string;
  provider?: string;
  duration?: number;
  comboName?: string;
  comboStepId?: string | null;
  comboExecutionKey?: string | null;
  error?: string | null;
};

const TIME_RANGES: TimeRange[] = ["1h", "24h", "7d", "30d"];

const STATE_STYLES: Record<ComboControlCenterSummary["healthState"], string> = {
  healthy: "border-success/20 bg-success/10 text-success",
  warning: "border-warning/20 bg-warning/10 text-warning",
  critical: "border-error/20 bg-error/10 text-error",
  idle: "border-primary/20 bg-primary/10 text-primary-text",
};

function toArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof json?.error === "string"
        ? json.error
        : typeof json?.error?.message === "string"
          ? json.error.message
          : `HTTP ${res.status}`;
    throw new Error(message);
  }
  return json as T;
}

function fmtPercent(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${Math.round(value)}%`;
}

function fmtMs(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return "—";
  return `${Math.round(value)}ms`;
}

function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

function shortId(value: string | null | undefined, fallback: string, max = 10): string {
  if (!value) return fallback;
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function stateLabel(
  state: ComboControlCenterSummary["healthState"],
  t: ReturnType<typeof useTranslations>
): string {
  return t(`state.${state}`);
}

function healthReasonLabel(reason: string, t: ReturnType<typeof useTranslations>): string {
  const keyByReason: Record<string, string> = {
    "No recent combo traffic": "noRecentTraffic",
    "Low success rate": "lowSuccessRate",
    "Success rate below target": "successBelowTarget",
    "High fallback rate": "highFallbackRate",
    "Elevated fallback rate": "elevatedFallbackRate",
    "At least one quota is exhausted": "quotaExhausted",
    "Quota is nearly exhausted": "quotaNearlyExhausted",
    "Quota is getting low": "quotaGettingLow",
    "Traffic distribution is highly skewed": "trafficHighlySkewed",
    "Combo looks healthy": "comboHealthy",
  };
  const key = keyByReason[reason];
  return key ? t(`healthReason.${key}`) : reason;
}

function targetHealthText(target: ComboControlCenterTarget | ComboControlCenterTargetHealth) {
  const health = "health" in target ? target.health : target;
  if (!health) return "text-text-muted";
  if (health.lastStatus === "error" || health.quotaIsExhausted) return "text-error";
  if ((health.quotaRemainingPct ?? 100) < 25 || (health.successRate ?? 100) < 95) {
    return "text-warning";
  }
  return "text-success";
}

function ValueRow({ label, value, mono }: { label: ReactNode; value: ReactNode; mono?: boolean }) {
  return (
    <div data-easy="row" className="flex min-h-12 items-baseline justify-between gap-4 px-4 py-2.5">
      <span className="shrink-0 text-[13.5px] text-text-muted">{label}</span>
      <span
        className={`min-w-0 break-words text-end text-[13.5px] font-[550] text-text-main ${mono ? "font-mono text-xs" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}

function MetricsLine({
  requests,
  success,
  latency,
  quota,
  tone,
}: {
  requests: ReactNode;
  success: ReactNode;
  latency: ReactNode;
  quota: ReactNode;
  tone: string;
}) {
  const t = useTranslations("comboControl");
  return (
    <dl className={`mt-2 grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs ${tone}`}>
      {[
        [t("requests"), requests],
        [t("success"), success],
        [t("latency"), latency],
        [t("quota"), quota],
      ].map(([label, value]) => (
        <div key={String(label)} className="flex justify-between gap-2">
          <dt>{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function TargetConfiguredRow({ target }: { target: ComboControlCenterTarget }) {
  const t = useTranslations("comboControl");
  return (
    <div data-easy="row" className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary-text">
          {target.index + 1}
        </span>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-text-muted">
          {target.kind === "combo-ref" ? t("nestedCombo") : t("modelTarget")}
        </span>
        {target.weight > 0 && (
          <span className="rounded-full bg-warning/10 px-2 py-0.5 text-[11px] text-warning">
            {t("weight", { value: target.weight })}
          </span>
        )}
      </div>
      <p className="mt-2 break-all font-mono text-[13px] text-text-main">{target.label}</p>
      <p className="mt-0.5 text-xs text-text-muted">
        {target.provider ? getProviderDisplayName(target.provider) : t("comboReference")} ·{" "}
        {t("accountShort", { id: shortId(target.connectionId, t("dynamic")) })}
      </p>
      <MetricsLine
        requests={target.health?.requests ?? 0}
        success={fmtPercent(target.health?.successRate)}
        latency={fmtMs(target.health?.avgLatencyMs)}
        quota={fmtPercent(target.health?.quotaRemainingPct)}
        tone={targetHealthText(target)}
      />
    </div>
  );
}

function ResolvedTargetRow({ target }: { target: ComboControlCenterTargetHealth }) {
  const t = useTranslations("comboControl");
  return (
    <div data-easy="row" className="px-4 py-3">
      <p className="break-all font-mono text-[13px] text-text-main">{target.model || t("unknown")}</p>
      <p className="mt-0.5 text-xs text-text-muted">
        {target.provider ? getProviderDisplayName(target.provider) : t("unknownProvider")} ·{" "}
        {t("accountShort", { id: shortId(target.connectionId, t("dynamic")) })} ·{" "}
        {t("keyShort", { id: shortId(target.executionKey, t("dynamic")) })}
      </p>
      <MetricsLine
        requests={target.requests ?? 0}
        success={fmtPercent(target.successRate)}
        latency={fmtMs(target.avgLatencyMs)}
        quota={fmtPercent(target.quotaRemainingPct)}
        tone={targetHealthText(target)}
      />
    </div>
  );
}

function RecentLogRow({ log }: { log: CallLogEntry }) {
  const t = useTranslations("comboControl");
  const ok = typeof log.status === "number" && log.status >= 200 && log.status < 400;
  return (
    <div data-easy="row" className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 break-all text-[13.5px] text-text-main">
          <span className={ok ? "text-success" : "text-error"}>{log.status || "—"}</span>{" "}
          {log.model || t("unknownModel")}
        </p>
        <span className="shrink-0 text-xs text-text-muted">{fmtMs(log.duration)}</span>
      </div>
      <p className="text-xs text-text-muted">
        {fmtDate(log.timestamp)} · {log.provider || t("unknownProvider")} ·{" "}
        {t("stepShort", { id: shortId(log.comboStepId || log.comboExecutionKey, t("dynamic")) })}
      </p>
      {log.error && <p className="mt-1 break-words text-xs text-error">{log.error}</p>}
    </div>
  );
}

export default function ComboControlCenterClient({ comboId }: { comboId: string }) {
  const t = useTranslations("comboControl");
  const tCombos = useTranslations("combos");
  const strategyLabel = (value: string): string => {
    const known = ROUTING_STRATEGIES.find((s) => s.value === value);
    return known && tCombos.has(known.labelKey) ? tCombos(known.labelKey) : value;
  };
  const [combo, setCombo] = useState<ComboControlCenterCombo | null>(null);
  usePageHead({ title: combo?.name });
  const [metrics, setMetrics] = useState<ComboControlCenterMetrics | null>(null);
  const [health, setHealth] = useState<ComboControlCenterHealth | null>(null);
  const [logs, setLogs] = useState<CallLogEntry[]>([]);
  const [range, setRange] = useState<TimeRange>("24h");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const comboData = await fetchJson<ComboControlCenterCombo>(`/api/combos/${comboId}`);
      const [metricsData, healthData, logsData] = await Promise.all([
        fetchJson<ComboMetricsResponse>(
          `/api/combos/metrics?combo=${encodeURIComponent(comboData.name || "")}`
        ).catch(() => ({ metrics: null })),
        fetchJson<ComboHealthResponse>(`/api/usage/combo-health?range=${range}&comboId=${comboId}`)
          .then((data) => data.combos?.[0] || null)
          .catch(() => null),
        fetchJson<CallLogEntry[]>(
          `/api/usage/call-logs?combo=1&search=${encodeURIComponent(comboData.name || "")}&limit=8`
        ).catch(() => []),
      ]);

      setCombo(comboData);
      setMetrics(metricsData.metrics || null);
      setHealth(healthData);
      setLogs(toArray<CallLogEntry>(logsData));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [comboId, range, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const summary = useMemo(
    () => (combo ? summarizeComboControlCenter(combo, metrics, health) : null),
    [combo, metrics, health]
  );
  const configuredTargets = useMemo(
    () => (combo ? getComboControlCenterTargets(combo, health) : []),
    [combo, health]
  );
  const resolvedTargets = useMemo(() => getResolvedComboControlCenterTargets(health), [health]);
  const runtimeConfig = useMemo(() => (combo ? extractComboRuntimeConfig(combo) : {}), [combo]);

  if (loading && !combo) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (error && !combo) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/combos" className="text-sm text-primary-text hover:underline">
          ← {t("backToCombos")}
        </Link>
        <Card className="border border-error/20 bg-error/10 p-6">
          <h1 className="text-lg font-semibold text-error">{t("unavailable")}</h1>
          <p className="mt-2 text-sm text-error">{error}</p>
        </Card>
      </div>
    );
  }

  if (!combo || !summary) return null;

  // A combo that answers nearly every request is not shown as Critical: the badge says Warning
  // and the reasons below (quota) still say why.
  const displayState: ComboControlCenterSummary["healthState"] =
    summary.healthState === "critical" && summary.successRate >= 95
      ? "warning"
      : summary.healthState;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full border px-3 py-1 text-xs font-medium ${STATE_STYLES[displayState]}`}
        >
          {stateLabel(displayState, t)}
        </span>
        <span className="rounded-full border border-border bg-bg-subtle px-3 py-1 text-xs text-text-muted">
          {summary.isActive ? t("active") : t("disabled")}
        </span>
      </div>
      <p className="mt-2 text-sm text-text-muted">{t("description")}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/dashboard/combos"
          className="inline-flex min-h-11 items-center rounded-control border border-primary/30 bg-primary/10 px-3.5 text-xs font-semibold text-primary-text transition-colors hover:bg-primary/20"
        >
          {t("editInCombos")}
        </Link>
        <RefreshBar onRefresh={() => void load()} busy={loading} label={t("refresh")} />
      </div>

      <StatGrid className="mt-4">
        <Stat label={t("requests")} value={String(summary.totalRequests)} sub={t("rangeWindow", { range })} />
        <Stat label={t("success")} value={fmtPercent(summary.successRate)} sub={t("runtimeHealthBlend")} />
        <Stat label={t("latency")} value={fmtMs(summary.avgLatencyMs)} sub={t("averageResponseTime")} />
        <Stat
          label={t("worstQuota")}
          value={fmtPercent(summary.worstQuotaRemainingPct)}
          sub={t("providerAccountTelemetry")}
        />
      </StatGrid>

      <GroupHead title={t("overview")} />
      <div
        role="group"
        aria-label={t("overview")}
        className="mb-2.5 flex flex-wrap gap-1 rounded-card bg-surface p-1 shadow-[var(--shadow-1)]"
      >
        {TIME_RANGES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setRange(item)}
            aria-pressed={range === item}
            className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-control px-3 text-xs font-medium transition-colors ${
              range === item
                ? "bg-primary/10 text-primary-text"
                : "text-text-muted hover:bg-surface-2 hover:text-text-main"
            }`}
          >
            {item}
          </button>
        ))}
      </div>
      <Rows>
        <ValueRow label={t("strategy")} value={strategyLabel(summary.strategy)} />
        <ValueRow
          label={t("targets")}
          value={t("targetCounts", {
            configured: summary.targetCount,
            resolved: resolvedTargets.length,
          })}
        />
        <ValueRow label={t("providers")} value={summary.providerCount} />
        <div data-easy="row" className="px-4 py-3">
          <p className="text-[13.5px] text-text-muted">{t("healthReasons")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {summary.healthReasons.map((reason) => (
              <span
                key={reason}
                className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-text-muted"
              >
                {healthReasonLabel(reason, t)}
              </span>
            ))}
          </div>
        </div>
      </Rows>

      <GroupHead title={t("configuredTargets")} count={configuredTargets.length || undefined} />
      <p className="-mt-1 mb-2.5 text-xs text-text-muted">{t("configuredTargetsDescription")}</p>
      <Rows>
        {configuredTargets.length === 0 ? (
          <p className="px-4 py-3 text-sm text-text-muted">{t("noConfiguredTargets")}</p>
        ) : (
          configuredTargets.map((target) => <TargetConfiguredRow key={target.id} target={target} />)
        )}
      </Rows>

      <GroupHead title={t("quotaDistribution")} />
      <Rows>
        {(health?.quotaHealth?.providers || []).length === 0 ? (
          <p className="px-4 py-3 text-sm text-text-muted">{t("noQuotaSnapshots")}</p>
        ) : (
          health?.quotaHealth?.providers?.map((provider) => (
            <ValueRow
              key={provider.provider}
              label={getProviderDisplayName(provider.provider)}
              value={
                <span className={provider.isExhausted ? "text-error" : undefined}>
                  {fmtPercent(provider.remainingPct)} · {provider.trend}
                </span>
              }
            />
          ))
        )}
        <ValueRow label={t("usageSkew")} value={summary.usageSkew.toFixed(2)} />
      </Rows>

      <GroupHead title={t("recentDecisions")} />
      <p className="-mt-1 mb-2.5 text-xs text-text-muted">{t("recentDecisionsDescription")}</p>
      <Rows>
        {logs.length === 0 ? (
          <p className="px-4 py-3 text-sm text-text-muted">{t("noRecentLogs")}</p>
        ) : (
          logs.map((log) => (
            <RecentLogRow key={log.id || `${log.timestamp}-${log.model}`} log={log} />
          ))
        )}
      </Rows>

      <Fold title={t("detailsFold")} flush>
        <div className="px-4 pt-3">
          <h3 className="text-[13.5px] font-[650] text-text-main">{t("runtimeConfig")}</h3>
          <p className="text-xs text-text-muted">{t("runtimeConfigDescription")}</p>
        </div>
        {Object.keys(runtimeConfig).length === 0 ? (
          <p className="px-4 py-3 text-sm text-text-muted">{t("noRuntimeConfig")}</p>
        ) : (
          <Rows flat>
            {Object.entries(runtimeConfig).map(([key, value]) => (
              <ValueRow
                key={key}
                label={key}
                mono
                value={typeof value === "object" ? JSON.stringify(value) : String(value)}
              />
            ))}
          </Rows>
        )}
        <div className="border-t border-border px-4 pt-3">
          <h3 className="text-[13.5px] font-[650] text-text-main">{t("resolvedTargets")}</h3>
          <p className="text-xs text-text-muted">{t("resolvedTargetsDescription")}</p>
        </div>
        {resolvedTargets.length === 0 ? (
          <p className="px-4 py-3 text-sm text-text-muted">{t("noResolvedTargetHealth")}</p>
        ) : (
          <Rows flat>
            {resolvedTargets.map((target) => (
              <ResolvedTargetRow
                key={target.executionKey || `${target.model}-${target.connectionId}`}
                target={target}
              />
            ))}
          </Rows>
        )}
      </Fold>

      <GroupHead title={t("quickLinks")} />
      <Rows>
        {[
          [t("comboHealth"), "/dashboard/analytics/combo-health"],
          [t("callLogs"), "/dashboard/logs"],
          [t("costs"), "/dashboard/costs"],
          [t("quota"), "/dashboard/quota"],
          [t("playground"), "/dashboard/playground"],
          [t("providers"), "/dashboard/providers"],
        ].map(([label, href]) => (
          <Row key={href} title={label} href={href} />
        ))}
      </Rows>
    </div>
  );
}
