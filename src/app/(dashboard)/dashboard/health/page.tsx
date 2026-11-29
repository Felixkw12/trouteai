"use client";

/**
 * Health Dashboard — Phase 8.3
 *
 * System health overview with cards for:
 * - System status (uptime, version, memory)
 * - Provider health (circuit breaker states)
 * - Rate limit status
 * - Active lockouts
 * - Signature cache stats
 * - Latency telemetry & prompt cache
 */

import { confirmDialog } from "@/shared/components/ConfirmDialog";
import { useState, useEffect, useCallback } from "react";
import { healthHeadline } from "@/lib/health/headline";
import { Row, Rows, GroupHead, Fold, StatePill, Stat, StatGrid, RefreshBar } from "@/shared/components/easy";
import { AI_PROVIDERS } from "@/shared/constants/providers";
import { getProviderDisplayName } from "@/lib/display/names";
import { useProviderNodeMap, resolveProviderName } from "@/lib/display/useProviderNodeMap";
import { compareTr } from "@/shared/utils/turkishText";
import { useLocale, useTranslations } from "next-intl";
import TelemetryCard from "./TelemetryCard";
import ProviderHealthAutopilotCard from "./ProviderHealthAutopilotCard";
import ProviderHealthMatrixCard from "./ProviderHealthMatrixCard";

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatRelativeTime(timestamp) {
  if (!timestamp || !Number.isFinite(timestamp)) return null;
  const diffMs = Math.max(0, Date.now() - timestamp);
  const diffMinutes = Math.floor(diffMs / 60000);
  if (diffMinutes < 1) return "<1m";
  if (diffMinutes < 60) return `${diffMinutes}m`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d`;
}

const CB_STYLES = {
  CLOSED: { bg: "bg-success/10", text: "text-success", labelKey: "healthy" },
  OPEN: { bg: "bg-error/10", text: "text-error", labelKey: "down" },
  HALF_OPEN: { bg: "bg-warning/10", text: "text-warning", labelKey: "recovering" },
};

export default function HealthPage() {
  const locale = useLocale();
  const t = useTranslations("health");
  const tc = useTranslations("common");
  const tp = useTranslations("providers");
  const nodeMap = useProviderNodeMap();
  const [data, setData] = useState(null);
  const [readyReason, setReadyReason] = useState<string | null>(null);
  const [dbHealth, setDbHealth] = useState(null);
  const [dbHealthError, setDbHealthError] = useState(null);
  const [error, setError] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [cache, setCache] = useState(null);
  const [signatureCache, setSignatureCache] = useState(null);
  const [degradation, setDegradation] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [repairingDb, setRepairingDb] = useState(false);
  const [unblocking, setUnblocking] = useState(false);
  const [unblockingKey, setUnblockingKey] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/monitoring/health");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setData(json);
      setError(null);
      setLastRefresh(new Date());
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const fetchDbHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/db/health");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setDbHealth(json);
      setDbHealthError(null);
    } catch (err) {
      setDbHealthError(err.message);
    }
  }, []);

  // Fetch cache, signature cache, and degradation stats.
  const fetchExtras = useCallback(async () => {
    const results = await Promise.allSettled([
      fetch("/api/cache/stats").then((r) => r.json()),
      fetch("/api/rate-limits").then((r) => r.json()),
      fetch("/api/health/degradation").then((r) => r.json()),
      fetch("/api/health/ready").then((r) => r.json()),
    ]);
    if (results[3].status === "fulfilled") setReadyReason(results[3].value?.reason ?? null);
    if (results[0].status === "fulfilled") setCache(results[0].value);
    if (results[1].status === "fulfilled" && results[1].value.cacheStats) {
      setSignatureCache(results[1].value.cacheStats);
    }
    if (results[2].status === "fulfilled") setDegradation(results[2].value);
  }, []);

  useEffect(() => {
    const initialFetch = setTimeout(() => {
      void fetchHealth();
      void fetchExtras();
      void fetchDbHealth();
    }, 0);
    const interval = setInterval(() => {
      void fetchHealth();
      void fetchExtras();
      void fetchDbHealth();
    }, 15000);
    return () => {
      clearTimeout(initialFetch);
      clearInterval(interval);
    };
  }, [fetchHealth, fetchExtras, fetchDbHealth]);

  const handleResetHealth = async () => {
    if (!(await confirmDialog({ message: t("resetConfirm") }))) return;
    setResetting(true);
    try {
      const res = await fetch("/api/monitoring/health", { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      // Refresh health data immediately
      await fetchHealth();
      await fetchExtras();
    } catch (err) {
      console.error("Failed to reset health:", err);
    } finally {
      setResetting(false);
    }
  };

  const handleUnblockAll = async () => {
    setUnblocking(true);
    try {
      const res = await fetch("/api/resilience/model-cooldowns", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await fetchHealth();
    } catch (err) {
      console.error("Failed to unblock all models:", err);
    } finally {
      setUnblocking(false);
    }
  };

  const handleUnblockOne = async (provider: string, model: string) => {
    const key = `${provider}::${model}`;
    setUnblockingKey(key);
    try {
      const res = await fetch("/api/resilience/model-cooldowns", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, model }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await fetchHealth();
    } catch (err) {
      console.error(`Failed to unblock ${provider}/${model}:`, err);
    } finally {
      setUnblockingKey(null);
    }
  };

  const handleRepairDb = async () => {
    setRepairingDb(true);
    try {
      const res = await fetch("/api/db/health", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setDbHealth(json);
      setDbHealthError(null);
      await fetchHealth();
      await fetchExtras();
    } catch (err) {
      console.error("Failed to repair database health:", err);
      setDbHealthError(err.message);
    } finally {
      setRepairingDb(false);
    }
  };

  const fmtMs = (ms) =>
    ms != null ? t("millisecondsShort", { value: Math.round(ms) }) : t("notAvailable");

  if (!data && !error) {
    return (
      <div className="flex items-center justify-center min-h-100">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          <p className="text-text-muted mt-4">{t("loadingHealth")}</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div>
        <div className="bg-error/10 border border-error/30 rounded-card p-6 text-center">
          <span className="material-symbols-outlined text-error text-[32px] mb-2">error</span>
          <p className="text-error">{t("failedToLoad", { error })}</p>
          <button
            onClick={fetchHealth}
            className="mt-4 px-4 py-2 rounded-control bg-primary/10 text-primary-text text-sm font-medium hover:bg-primary/20 transition-colors"
          >
            {t("retry")}
          </button>
        </div>
      </div>
    );
  }

  const {
    system,
    providerHealth,
    providerSummary,
    rateLimitStatus,
    learnedLimits,
    lockouts,
    sessions,
    quotaMonitor,
  } = data;
  const cbEntries = Object.entries(providerHealth || {});
  const lockoutEntries = Object.entries(lockouts || {});

  const unhealthy = cbEntries.filter(([, cb]: [string, any]) => cb.state !== "CLOSED");
  const healthyEntries = cbEntries.filter(([, cb]: [string, any]) => cb.state === "CLOSED");
  const providerName = (provider: string) =>
    getProviderDisplayName(provider, nodeMap.get(provider) ?? AI_PROVIDERS[provider]);
  const quotaWorst =
    (quotaMonitor?.exhausted ?? 0) > 0 || (quotaMonitor?.errors ?? 0) > 0
      ? "err"
      : (quotaMonitor?.alerting ?? 0) > 0
        ? "warn"
        : "ok";
  const headline = healthHeadline({
    processStatus: data.status,
    readyReason,
    issueCount: unhealthy.length + lockoutEntries.length,
  });
  const refreshAll = () => {
    fetchHealth();
    fetchExtras();
    fetchDbHealth();
    setRefreshKey((k) => k + 1);
  };

  // Rate limit entries: keys are "provider:connectionId" or "provider:connectionId:model".
  const rateEntries = Object.entries(rateLimitStatus || {})
    .map(([key, status]: [string, any]) => {
      const parts = key.split(":");
      const providerId = parts[0];
      return {
        key,
        status,
        providerId,
        displayName: resolveProviderName(providerId, nodeMap),
        providerInfo: AI_PROVIDERS[providerId],
        connectionId: parts[1] || "",
        model: parts.slice(2).join(":") || null,
      };
    })
    .sort((a, b) => {
      const aActive = (a.status.queued || 0) + (a.status.running || 0);
      const bActive = (b.status.queued || 0) + (b.status.running || 0);
      if (aActive !== bActive) return bActive - aActive;
      return compareTr(a.displayName, b.displayName);
    });

  return (
    <div>
      <RefreshBar
        onRefresh={refreshAll}
        label={tc("refresh")}
        updated={lastRefresh ? t("updatedAt", { time: lastRefresh.toLocaleTimeString(locale) }) : undefined}
      />

      <div role="status" aria-live="polite" className="mt-3">
        <Rows>
          <Row
            icon={headline.kind === "ok" ? "check_circle" : "error"}
            title={
              headline.kind === "ok"
                ? t("allOperational")
                : headline.kind === "none"
                  ? t("noAccountYet")
                  : headline.kind === "unavailable"
                    ? t("noAccountCanAnswer")
                    : headline.kind === "problems"
                      ? t("somethingHasProblems", { count: headline.count })
                      : t("issuesDetected")
            }
            pill={
              headline.kind === "ok"
                ? { kind: "ok", label: t("healthy") }
                : { kind: "err", label: t("attentionNeeded") }
            }
          />
        </Rows>
      </div>

      {/* What needs a person first: locked models and providers that are not healthy */}
      {lockoutEntries.length > 0 && (
        <>
          <GroupHead title={t("activeLockouts")} count={lockoutEntries.length} />
          <Rows>
            {lockoutEntries.map(([key, lockout]: [string, any]) => {
              const lockProvider = lockout.provider as string;
              const lockModel = lockout.model as string;
              const lockKey = `${lockProvider}::${lockModel}`;
              const until = lockout.until ? new Date(lockout.until).toLocaleTimeString(locale) : null;
              return (
                <Row
                  key={key}
                  icon="lock"
                  mono
                  title={`${lockProvider}/${lockModel}`}
                  sub={[lockout.reason, until ? t("lockedUntil", { time: until }) : null]
                    .filter(Boolean)
                    .join(" · ")}
                  action={{
                    label: unblockingKey === lockKey ? "…" : t("unblock"),
                    busy: unblockingKey === lockKey,
                    onClick: () => handleUnblockOne(lockProvider, lockModel),
                  }}
                />
              );
            })}
          </Rows>
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={handleUnblockAll}
              disabled={unblocking}
              className="btn-lift inline-flex min-h-[var(--tap)] cursor-pointer items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3.5 text-xs font-semibold text-text-main hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                lock_open
              </span>
              {unblocking ? t("unblocking") : t("unblockAll")}
            </button>
          </div>
        </>
      )}

      {unhealthy.length > 0 && (
        <>
          <GroupHead title={t("issuesLabel")} count={unhealthy.length} />
          <Rows>
            {unhealthy.map(([provider, cb]: [string, any]) => {
              const style = CB_STYLES[cb.state] || CB_STYLES.OPEN;
              return (
                <Row
                  key={provider}
                  icon="dns"
                  title={providerName(provider)}
                  sub={[
                    cb.failures === 1
                      ? t("failures", { count: cb.failures })
                      : t("failuresPlural", { count: cb.failures }),
                    Number(cb.retryAfterMs) > 0 ? t("retryIn", { duration: fmtMs(cb.retryAfterMs) }) : null,
                    cb.lastFailure
                      ? `${t("lastFailure")}: ${new Date(cb.lastFailure).toLocaleTimeString(locale)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  pill={{ kind: cb.state === "OPEN" ? "err" : "warn", label: t(style.labelKey) }}
                />
              );
            })}
          </Rows>
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={handleResetHealth}
              disabled={resetting}
              title={t("resetAllTitle")}
              className="btn-lift inline-flex min-h-[var(--tap)] cursor-pointer items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3.5 text-xs font-semibold text-text-main hover:bg-surface-2 disabled:cursor-wait disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-[16px] ${resetting ? "animate-spin" : ""}`}
                aria-hidden="true"
              >
                {resetting ? "progress_activity" : "restart_alt"}
              </span>
              {resetting ? t("resetting") : t("resetAll")}
            </button>
          </div>
        </>
      )}

      {/* This gateway */}
      <GroupHead title={t("groupGateway")} />
      <StatGrid>
        <Stat icon="timer" label={t("uptime")} value={formatUptime(system.uptime)} />
        <Stat
          icon="info"
          label={t("version")}
          value={`v${system.version}`}
          sub={t("nodeVersion", { version: system.nodeVersion })}
        />
        <Stat
          icon="memory"
          label={t("memoryRss")}
          value={formatBytes(system.memoryUsage?.rss || 0)}
          sub={`${t("heap")}: ${formatBytes(system.memoryUsage?.heapUsed || 0)} / ${formatBytes(system.memoryUsage?.heapTotal || 0)}`}
        />
        <Stat
          icon="dns"
          label={t("providers")}
          value={providerSummary?.configuredCount ?? cbEntries.length}
          sub={`${t("activeProviders", { count: providerSummary?.activeCount ?? 0 })} · ${t("monitoredProviders", { count: providerSummary?.monitoredCount ?? cbEntries.length })}`}
        />
      </StatGrid>
      <div className="mt-2.5">
        <Rows>
          <Row
            icon="database"
            title={t("databaseHealth")}
            sub={`${t("issues")}: ${dbHealth?.issues?.length ?? 0} · ${t("repairs")}: ${dbHealth?.repairedCount ?? 0}`}
            pill={
              dbHealth?.isHealthy
                ? { kind: "ok", label: t("healthy") }
                : { kind: "warn", label: t("attentionNeeded") }
            }
          />
          <Row
            icon="build"
            title={repairingDb ? t("repairing") : t("runAutoRepair")}
            onClick={repairingDb ? undefined : handleRepairDb}
          />
          {Array.isArray(dbHealth?.issues) &&
            dbHealth.issues.map((issue, index) => (
              <Row
                key={`${issue.table}-${issue.type}-${index}`}
                icon="warning"
                title={issue.description}
                sub={`${issue.table} · ${issue.type} · ${issue.count}`}
              />
            ))}
        </Rows>
        {dbHealth?.backupCreated && (
          <p className="mt-2 px-1 text-xs text-text-muted">{t("repairBackupCreated")}</p>
        )}
        {dbHealthError && <p className="mt-2 px-1 text-xs text-error">{dbHealthError}</p>}
      </div>

      {/* Providers */}
      <GroupHead title={t("providerHealth")} count={cbEntries.length} />
      <div role="region" aria-label={t("providerHealthStatusAria")}>
        {cbEntries.length === 0 ? (
          <p className="text-sm text-text-muted">{t("noCBData")}</p>
        ) : (
          healthyEntries.length > 0 && (
            <div>
              {unhealthy.length > 0 && (
                <p className="mb-2 text-xs font-medium text-text-muted">{t("operational")}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {healthyEntries.map(([provider]) => (
                  <StatePill key={provider} kind="ok">
                    {providerName(provider)}
                  </StatePill>
                ))}
              </div>
            </div>
          )
        )}
      </div>
      <div className="mt-3.5">
        <ProviderHealthMatrixCard refreshKey={refreshKey} />
      </div>
      <div className="mt-3.5">
        <ProviderHealthAutopilotCard refreshKey={refreshKey} />
      </div>

      {/* Traffic and limits */}
      <GroupHead title={t("groupTraffic")} />
      <TelemetryCard refreshKey={refreshKey} />

      {rateEntries.length > 0 && (
        <>
          <GroupHead title={t("rateLimitStatus")} count={rateEntries.length} />
          <Rows>
            {rateEntries.map(({ key, displayName, connectionId, model, status }: any) => {
              const learned = learnedLimits?.[key] || null;
              const isActive = (status.queued || 0) + (status.running || 0) > 0;
              const isQueued = (status.queued || 0) > 0;
              const learnedLimit =
                typeof learned?.limit === "number" && learned.limit > 0 ? learned.limit : null;
              const learnedRemaining =
                typeof learned?.remaining === "number" ? learned.remaining : null;
              const learnedMinTime =
                typeof learned?.minTime === "number" && learned.minTime > 0 ? learned.minTime : null;
              const learnedLastUpdated =
                typeof learned?.lastUpdated === "number" ? learned.lastUpdated : null;
              const lowRemaining =
                learnedLimit != null && learnedRemaining != null && learnedRemaining / learnedLimit <= 0.1;
              const exhausted = learnedRemaining != null && learnedRemaining <= 0;
              const quotaProgress =
                learnedLimit != null && learnedRemaining != null
                  ? Math.max(0, Math.min(100, (learnedRemaining / learnedLimit) * 100))
                  : null;
              const sub = [
                connectionId ? (connectionId.length > 12 ? connectionId.slice(0, 8) + "…" : connectionId) : null,
                model,
                t("queuedCount", { count: status.queued || 0 }),
                t("runningCount", { count: status.running || 0 }),
                learnedMinTime != null ? t("throttleStatus", { value: `${learnedMinTime}ms/req` }) : null,
                learnedLastUpdated != null
                  ? t("lastHeaderUpdate", { age: formatRelativeTime(learnedLastUpdated) || t("notAvailable") })
                  : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <div key={key}>
                  <Row
                    icon="speed"
                    title={displayName}
                    sub={sub}
                    pill={
                      exhausted
                        ? { kind: "err", label: t("limitExhausted") }
                        : isQueued || lowRemaining
                          ? { kind: "warn", label: t("queued") }
                          : isActive
                            ? { kind: "acc", label: tc("active") }
                            : { kind: "ok", label: t("ok") }
                    }
                  />
                  {quotaProgress != null && (
                    <div className="px-4 pb-3">
                      <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-text-muted">
                        <span>{t("learnedFromHeaders")}</span>
                        <span>{t("remainingOfLimit", { remaining: learnedRemaining, limit: learnedLimit })}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className={`h-full rounded-full ${exhausted ? "bg-error" : lowRemaining ? "bg-warning" : "bg-primary"}`}
                          style={{ width: `${quotaProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </Rows>
        </>
      )}

      {/* Sessions and quota monitors: one line each, the lists in a fold */}
      <GroupHead title={t("groupSessions")} />
      <Rows>
        <Row
          icon="groups"
          title={t("sessionActivity")}
          sub={`${t("stickyBoundSessions")}: ${sessions?.stickyBoundCount ?? 0} · ${t("sessionsByApiKey")}: ${Object.keys(sessions?.byApiKey || {}).length}`}
          pill={{ kind: "acc", label: t("activeCount", { count: sessions?.activeCount ?? 0 }) }}
        />
        <Row
          icon="radar"
          title={t("quotaMonitors")}
          sub={`${t("alerting")}: ${quotaMonitor?.alerting ?? 0} · ${t("limitExhausted")}: ${quotaMonitor?.exhausted ?? 0} · ${t("errors")}: ${quotaMonitor?.errors ?? 0} · ${t("providers")}: ${Object.keys(quotaMonitor?.byProvider || {}).length}`}
          pill={{ kind: quotaWorst, label: t("activeCount", { count: quotaMonitor?.active ?? 0 }) }}
        />
      </Rows>
      <Fold title={t("sessionDetails")} flush>
        <div className="space-y-3 p-4">
          {sessions?.top?.length > 0 ? (
            <Rows flat>
              {sessions.top.slice(0, 5).map((session: any) => (
                <Row
                  key={session.sessionId}
                  mono
                  title={session.sessionId}
                  sub={`${t("requestCount", { count: session.requestCount })}${session.connectionId ? ` • ${session.connectionId.slice(0, 8)}…` : ""} • ${t("idleSeconds", { count: Math.round((session.idleMs || 0) / 1000) })} • ${t("ageSeconds", { count: Math.round((session.ageMs || 0) / 1000) })}`}
                />
              ))}
            </Rows>
          ) : (
            <p className="text-sm text-text-muted">{t("noActiveSessionsTracked")}</p>
          )}
          {quotaMonitor?.monitors?.length > 0 ? (
            <Rows flat>
              {quotaMonitor.monitors.slice(0, 5).map((monitor: any) => (
                <Row
                  key={`${monitor.sessionId}:${monitor.accountId}`}
                  title={`${monitor.provider} • ${monitor.accountId.slice(0, 8)}…`}
                  sub={`${monitor.sessionId} • ${monitor.status} • ${
                    typeof monitor.lastQuotaPercent === "number"
                      ? `${Math.round(monitor.lastQuotaPercent * 100)}%`
                      : "—"
                  } • ${monitor.nextPollDelayMs ? `${Math.round(monitor.nextPollDelayMs / 1000)}s` : "—"}`}
                  pill={{
                    kind:
                      monitor.status === "exhausted" || monitor.status === "error"
                        ? "err"
                        : monitor.status === "warning"
                          ? "warn"
                          : "ok",
                    label: monitor.status,
                  }}
                />
              ))}
            </Rows>
          ) : (
            <p className="text-sm text-text-muted">{t("noSessionQuotaMonitorsActive")}</p>
          )}
        </div>
      </Fold>

      {/* Features running below full */}
      {degradation && degradation.features && degradation.features.length > 0 && (
        <>
          <GroupHead title={t("gracefulDegradationStatus")} count={degradation.features.length} />
          <div role="region" aria-label={t("gracefulDegradationStatus")}>
            <Rows>
              {degradation.features.map((feat: any) => (
                <Row
                  key={feat.feature}
                  icon="healing"
                  title={<span className="capitalize">{feat.feature}</span>}
                  sub={[
                    feat.capability,
                    feat.reason,
                    t("sinceTime", { time: new Date(feat.since).toLocaleTimeString(locale) }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  pill={{
                    kind: feat.level === "full" ? "ok" : feat.level === "default" ? "err" : "warn",
                    label:
                      feat.level === "full"
                        ? t("degradationFull")
                        : feat.level === "reduced"
                          ? t("degradationReduced")
                          : feat.level === "minimal"
                            ? t("degradationMinimal")
                            : t("degradationDefault"),
                  }}
                />
              ))}
            </Rows>
          </div>
        </>
      )}

      {/* Caches */}
      <Fold title={t("groupCaches")} flush>
        <div className="space-y-3 p-4">
          <h3 className="text-xs font-[650] uppercase tracking-[0.06em] text-text-muted">{t("promptCache")}</h3>
          {cache ? (
            <StatGrid wideCols={3}>
              <Stat label={t("entries")} value={`${cache.size}/${cache.maxSize}`} />
              <Stat label={t("hitRate")} value={`${cache.hitRate?.toFixed(1) ?? 0}%`} />
              <Stat label={t("hitsMisses")} value={`${cache.hits ?? 0} / ${cache.misses ?? 0}`} />
            </StatGrid>
          ) : (
            <p className="text-sm text-text-muted">{t("noDataYet")}</p>
          )}
          <h3 className="pt-1 text-xs font-[650] uppercase tracking-[0.06em] text-text-muted">{t("signatureCache")}</h3>
          {signatureCache ? (
            <StatGrid>
              <Stat label={t("signatureDefaults")} value={signatureCache.defaultCount} />
              <Stat label={t("signatureTool")} value={`${signatureCache.tool.entries}/${signatureCache.tool.patterns}`} />
              <Stat label={t("signatureFamily")} value={`${signatureCache.family.entries}/${signatureCache.family.patterns}`} />
              <Stat label={t("signatureSession")} value={`${signatureCache.session.entries}/${signatureCache.session.patterns}`} />
            </StatGrid>
          ) : (
            <p className="text-sm text-text-muted">{t("noDataYet")}</p>
          )}
        </div>
      </Fold>
    </div>
  );
}
