"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Card from "@/shared/components/Card";
import Badge from "@/shared/components/Badge";
import { Skeleton } from "@/shared/components/Loading";
import TimeRangeSelector from "@/shared/components/analytics/TimeRangeSelector";
import type { UtilizationTimeRange } from "@/shared/types/utilization";
import { cn } from "@/shared/utils/cn";

type CacheHealthVerdict = "healthy" | "degraded" | "thrash" | "no-data";

type CacheHealthModel = {
  model: string;
  calls: number;
  cacheReadTotal: number;
  cacheWriteTotal: number;
  writeReadRatio: number;
  heavyWriteCalls: number;
};

type CacheHealthResponse = {
  totalCalls: number;
  cacheReadTotal: number;
  cacheWriteTotal: number;
  writeReadRatio: number;
  warmCalls: number;
  coldCalls: number;
  rewriteCalls: number;
  uncachedCalls: number;
  writeP50: number;
  writeP90: number;
  writeP99: number;
  writeMax: number;
  heavyWriteCalls: number;
  heavyWriteCallShare: number;
  heavyWriteTokenShare: number;
  heavyWriteThreshold: number;
  verdict: CacheHealthVerdict;
  byModel: CacheHealthModel[];
  timeRange: UtilizationTimeRange;
  since: string;
  truncated: boolean;
};

type Translator = ((key: string, values?: Record<string, unknown>) => string) & {
  has?: (key: string) => boolean;
};

function text(t: Translator, key: string, fallback: string) {
  return typeof t.has === "function" && t.has(key) ? t(key) : fallback;
}

const compact = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 0 });
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

const VERDICT_WORDS: Record<string, string> = {
  healthy: "good",
  degraded: "so-so",
  thrash: "poor",
  "no-data": "no data",
};

function verdictVariant(v: CacheHealthVerdict) {
  if (v === "thrash") return "error" as const;
  if (v === "degraded") return "warning" as const;
  if (v === "healthy") return "success" as const;
  return "default" as const;
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-medium text-text-muted">{label}</span>
      <span className="text-2xl font-semibold tracking-tight text-text-main tabular-nums">
        {value}
      </span>
      {hint ? <span className="text-xs text-text-muted">{hint}</span> : null}
    </div>
  );
}

export default function CacheHealthTab() {
  const t = useTranslations("analytics") as Translator;
  const [range, setRange] = useState<UtilizationTimeRange>("24h");
  const [data, setData] = useState<CacheHealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (r: UtilizationTimeRange) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/usage/cache-health?range=${r}`);
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as CacheHealthResponse);
    } catch {
      setError("load-failed");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(range);
  }, [load, range]);

  if (loading) return <Skeleton className="h-64 w-full" />;

  if (error || !data) {
    return (
      <Card>
        <p className="text-sm text-text-muted">
          {text(t, "cacheHealthLoadError", "Could not load the saved-copy summary.")}
        </p>
      </Card>
    );
  }

  const hasData = data.verdict !== "no-data";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-semibold tracking-tight text-text-main">
            {text(t, "cacheHealthTitle", "How well the saved copy is reused")}
          </h2>
          <Badge variant={verdictVariant(data.verdict)}>
            {text(t, `cacheHealthVerdict.${data.verdict}`, VERDICT_WORDS[data.verdict] ?? data.verdict)}
          </Badge>
        </div>
        <TimeRangeSelector value={range} onChange={setRange} />
      </div>

      <p className="text-sm text-text-muted">
        {text(
          t,
          "cacheHealthIntro",
          "When it goes well, the start of a chat is saved once and after that only the new part " +
            "is paid for. If a few requests account for most of the saving, the saved start is being " +
            "made again and again. This usually happens when the app rewrites the earlier part of the chat."
        )}
      </p>

      {!hasData ? (
        <Card>
          <p className="text-sm text-text-muted">
            {text(t, "cacheHealthEmpty", "No request in this period reported the saved copy.")}
          </p>
        </Card>
      ) : (
        <>
          <Card>
            <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
              <Metric
                label={text(t, "cacheHealthRatio", "Saved / reused")}
                value={data.writeReadRatio.toFixed(2)}
                hint={text(t, "cacheHealthRatioHint", "below 0.20 is good")}
              />
              <Metric
                label={text(t, "cacheHealthRead", "Tokens reused")}
                value={compact(data.cacheReadTotal)}
              />
              <Metric
                label={text(t, "cacheHealthWrite", "Tokens saved")}
                value={compact(data.cacheWriteTotal)}
              />
              <Metric
                label={text(t, "cacheHealthCalls", "Requests")}
                value={compact(data.totalCalls)}
                hint={
                  data.truncated
                    ? text(t, "cacheHealthTruncated", "only the newest 5000")
                    : `${compact(data.warmCalls)} warm · ${compact(data.coldCalls)} cold`
                }
              />
            </div>
          </Card>

          {/* Concentration is what the average hides — so it gets its own highlight. */}
          <Card>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-text-main">
                  {text(t, "cacheHealthConcentration", "Which requests save the most")}
                </h3>
                <span className="text-xs text-text-muted">
                  {text(t, "cacheHealthThreshold", "large when above")}{" "}
                  {compact(data.heavyWriteThreshold)} {text(t, "cacheHealthTokens", "tokens")}
                </span>
              </div>
              <p className="text-sm text-text-main">
                <strong>{pct(data.heavyWriteCallShare)}</strong>{" "}
                {text(t, "cacheHealthOfCalls", "of the requests carry")}{" "}
                <strong>{pct(data.heavyWriteTokenShare)}</strong>{" "}
                {text(t, "cacheHealthOfWrites", "of all tokens saved")} (
                {compact(data.heavyWriteCalls)} {text(t, "cacheHealthCallsLower", "requests")}).
              </p>
              <div className="h-2 w-full overflow-hidden rounded-full bg-bg-subtle">
                <div
                  className={cn(
                    "h-full rounded-full",
                    data.heavyWriteTokenShare > 0.75 ? "bg-error" : "bg-warning"
                  )}
                  style={{ width: `${Math.min(100, data.heavyWriteTokenShare * 100)}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-4 pt-1 md:grid-cols-4">
                <Metric label="Typical (p50)" value={compact(data.writeP50)} />
                <Metric label="Large (p90)" value={compact(data.writeP90)} />
                <Metric label="Very large (p99)" value={compact(data.writeP99)} />
                <Metric label="Largest" value={compact(data.writeMax)} />
              </div>
            </div>
          </Card>

          <Card>
            <h3 className="mb-3 text-sm font-semibold text-text-main">
              {text(t, "cacheHealthByModel", "By model (the worst first)")}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-text-muted">
                    <th className="pb-2 pr-4 font-medium">
                      {text(t, "cacheHealthModel", "Model")}
                    </th>
                    <th className="pb-2 pr-4 text-right font-medium">
                      {text(t, "cacheHealthCalls", "Requests")}
                    </th>
                    <th className="pb-2 pr-4 text-right font-medium">
                      {text(t, "cacheHealthRead", "Reused")}
                    </th>
                    <th className="pb-2 pr-4 text-right font-medium">
                      {text(t, "cacheHealthWrite", "Saved")}
                    </th>
                    <th className="pb-2 pr-4 text-right font-medium">W/R</th>
                    <th className="pb-2 text-right font-medium">
                      {text(t, "cacheHealthHeavy", "Large")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.byModel.map((m) => (
                    <tr key={m.model} className="border-b border-border/50 last:border-0">
                      <td className="py-2 pr-4 font-mono text-xs text-text-main">{m.model}</td>
                      <td className="py-2 pr-4 text-right tabular-nums text-text-muted">
                        {compact(m.calls)}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums text-text-muted">
                        {compact(m.cacheReadTotal)}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums text-text-muted">
                        {compact(m.cacheWriteTotal)}
                      </td>
                      <td
                        className={cn(
                          "py-2 pr-4 text-right font-medium tabular-nums",
                          m.writeReadRatio > 1
                            ? "text-error"
                            : m.writeReadRatio > 0.2
                              ? "text-warning"
                              : "text-text-main"
                        )}
                      >
                        {m.writeReadRatio.toFixed(2)}
                      </td>
                      <td className="py-2 text-right tabular-nums text-text-muted">
                        {compact(m.heavyWriteCalls)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
