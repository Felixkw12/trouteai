"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Stat, StatGrid } from "@/shared/components/easy";

type TelemetryPayload = {
  count?: number;
  totalRequests?: number;
  avg?: number;
  avgLatencyMs?: number;
  p50?: number;
  p95?: number;
  p99?: number;
  uptime?: number;
  errorRate?: number;
  activeConnections?: number;
  memoryUsage?: {
    rss?: number;
    heapUsed?: number;
    heapTotal?: number;
  };
  sessions?: {
    activeCount?: number;
  };
  quotaMonitor?: {
    errors?: number;
  };
};

type HealthPayload = {
  system?: {
    uptime?: number;
    memoryUsage?: {
      rss?: number;
      heapUsed?: number;
      heapTotal?: number;
    };
  };
  activeConnections?: number;
};

type TelemetrySample = {
  timestamp: number;
  latencyMs: number;
  throughput: number;
  memoryBytes: number;
};

const REFRESH_MS = 30_000;
const MAX_SAMPLES = 24;

function formatDuration(seconds = 0) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function formatMs(value?: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${Math.round(value)}ms`;
}

function Sparkline({
  samples,
  field,
}: {
  samples: TelemetrySample[];
  field: keyof TelemetrySample;
}) {
  const values = samples
    .map((sample) => Number(sample[field]))
    .filter((value) => Number.isFinite(value));

  if (values.length < 2) {
    return <div className="h-10 rounded-control bg-surface-2" />;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const points = values
    .map((value, index) => {
      const x = (index / Math.max(1, values.length - 1)) * 100;
      const y = 36 - ((value - min) / range) * 32;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <svg viewBox="0 0 100 40" role="img" aria-hidden="true" className="h-10 w-full">
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        points={points}
        className="text-primary"
      />
    </svg>
  );
}

function getIndicatorTone(value: number, warning: number, critical: number, inverse = false) {
  const healthy = inverse ? value >= warning : value <= warning;
  const criticalHit = inverse ? value < critical : value >= critical;
  // Only a warning/critical value gets a color; a healthy value stays neutral.
  if (criticalHit) return "text-error";
  if (!healthy) return "text-warning";
  return "text-text-main";
}

export default function TelemetryCard({ refreshKey = 0 }: { refreshKey?: number }) {
  const t = useTranslations("telemetry");
  const [telemetry, setTelemetry] = useState<TelemetryPayload | null>(null);
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [samples, setSamples] = useState<TelemetrySample[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadTelemetry = useCallback(async () => {
    try {
      const [telemetryResult, healthResult] = await Promise.allSettled([
        fetch("/api/telemetry/summary").then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json() as Promise<TelemetryPayload>;
        }),
        fetch("/api/monitoring/health").then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json() as Promise<HealthPayload>;
        }),
      ]);

      if (telemetryResult.status === "rejected" && healthResult.status === "rejected") {
        throw telemetryResult.reason;
      }

      const nextTelemetry = telemetryResult.status === "fulfilled" ? telemetryResult.value : null;
      const nextHealth = healthResult.status === "fulfilled" ? healthResult.value : null;
      if (nextTelemetry) setTelemetry(nextTelemetry);
      if (nextHealth) setHealth(nextHealth);
      setError(null);

      const memoryBytes =
        nextTelemetry?.memoryUsage?.rss || nextHealth?.system?.memoryUsage?.rss || 0;
      const latencyMs =
        nextTelemetry?.avgLatencyMs ?? nextTelemetry?.avg ?? nextTelemetry?.p50 ?? 0;
      const throughput = nextTelemetry?.totalRequests ?? nextTelemetry?.count ?? 0;

      setSamples((prev) => [
        ...prev.slice(Math.max(0, prev.length - MAX_SAMPLES + 1)),
        {
          timestamp: Date.now(),
          latencyMs,
          throughput,
          memoryBytes,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("loadFailed"));
    }
  }, [t]);

  useEffect(() => {
    void loadTelemetry();
    const interval = setInterval(() => void loadTelemetry(), REFRESH_MS);
    return () => clearInterval(interval);
  }, [loadTelemetry, refreshKey]);

  const values = useMemo(() => {
    const totalRequests = telemetry?.totalRequests ?? telemetry?.count ?? 0;
    const avgLatency = telemetry?.avgLatencyMs ?? telemetry?.avg ?? telemetry?.p50;
    const p95Latency = telemetry?.p95 ?? avgLatency ?? 0;
    const quotaErrors = telemetry?.quotaMonitor?.errors ?? 0;
    const errorRate =
      typeof telemetry?.errorRate === "number"
        ? telemetry.errorRate
        : totalRequests > 0
          ? (quotaErrors / Math.max(totalRequests, 1)) * 100
          : 0;

    return {
      uptime: telemetry?.uptime ?? health?.system?.uptime ?? 0,
      totalRequests,
      avgLatency,
      p95Latency,
      errorRate,
      activeConnections:
        telemetry?.activeConnections ??
        telemetry?.sessions?.activeCount ??
        health?.activeConnections ??
        0,
      memoryUsage: telemetry?.memoryUsage ?? health?.system?.memoryUsage ?? {},
    };
  }, [health, telemetry]);

  const metricCards = [
    {
      label: t("uptime"),
      value: formatDuration(values.uptime),
      icon: "timer",
      tone: "text-text-main",
    },
    {
      label: t("totalRequests"),
      value: values.totalRequests.toLocaleString(),
      icon: "receipt_long",
      tone: "text-text-main",
    },
    {
      label: t("avgLatency"),
      value: formatMs(values.avgLatency),
      icon: "speed",
      tone: getIndicatorTone(values.p95Latency, 2_000, 10_000),
    },
    {
      label: t("errorRate"),
      value: `${values.errorRate.toFixed(2)}%`,
      icon: "error",
      tone: getIndicatorTone(values.errorRate, 1, 5),
    },
    {
      label: t("activeConnections"),
      value: values.activeConnections.toLocaleString(),
      icon: "hub",
      tone: "text-text-main",
    },
    {
      label: t("memoryUsage"),
      value: formatBytes(values.memoryUsage.rss ?? values.memoryUsage.heapUsed ?? 0),
      icon: "memory",
      tone: "text-text-main",
    },
  ];

  return (
    <div>
      <p className="mb-3 text-[12.5px] leading-snug text-text-muted">{t("description")}</p>

      {error && (
        <div className="mb-3 rounded-control border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
          {t("partialData", { error })}
        </div>
      )}

      <StatGrid wideCols={3}>
        {metricCards.map((metric) => (
          <Stat
            key={metric.label}
            icon={metric.icon}
            label={metric.label}
            value={metric.value}
            tone={metric.tone === "text-error" ? "err" : metric.tone === "text-warning" ? "warn" : "neutral"}
          />
        ))}
      </StatGrid>

      <div className="mt-2.5 grid gap-2.5 wide:grid-cols-3">
        {[
          { label: t("latencyTrend"), end: `${formatMs(values.p95Latency)} p95`, field: "latencyMs" as const },
          { label: t("throughputTrend"), end: values.totalRequests.toLocaleString(), field: "throughput" as const },
          { label: t("memoryTrend"), end: formatBytes(values.memoryUsage.heapUsed ?? 0), field: "memoryBytes" as const },
        ].map((trend) => (
          <div key={trend.field} className="rounded-card bg-surface px-3.5 py-3 shadow-[var(--shadow-1)]">
            <div className="mb-1 flex items-center justify-between gap-2 text-xs text-text-muted">
              <span>{trend.label}</span>
              <span className="tabular-nums">{trend.end}</span>
            </div>
            <Sparkline samples={samples} field={trend.field} />
          </div>
        ))}
      </div>
    </div>
  );
}
