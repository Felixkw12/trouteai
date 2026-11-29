"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import Card from "./Card";
import ColumnToggle from "./ColumnToggle";
import ProxyLogDetail from "./ProxyLogDetail";
import {
  TYPE_COLORS,
  LEVEL_COLORS,
  PROVIDER_COLORS,
  getProxyStatusStyle as getStatusStyle,
} from "@/shared/constants/colors";
import {
  formatTime,
  formatDuration as formatLatency,
  truncateUrl,
} from "@/shared/utils/formatting";
import { getProviderDisplayLabel } from "@/shared/utils/providerDisplayLabel";
import {
  LOG_TABLE_CLASS,
  LOG_TABLE_HEAD_CLASS,
  LOG_TABLE_HEADER_BG_STYLE,
  LOG_TABLE_HEADER_CELL_CLASS,
  LOG_TABLE_HEADER_CELL_RIGHT_CLASS,
  LOG_TABLE_ROW_CLASS,
} from "./logTableStyles";
import { ScrollX } from "./easy";

const PROXY_COLUMN_KEYS = [
  "status",
  "proxy",
  "tls",
  "type",
  "level",
  "provider",
  "target",
  "latency",
  "ip",
  "time",
];

const DEFAULT_VISIBLE = Object.fromEntries(PROXY_COLUMN_KEYS.map((key) => [key, true]));

const SELECT_CLASS =
  "h-8 max-w-[220px] cursor-pointer truncate rounded-control border border-border bg-surface px-3 text-sm text-text-main focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export default function ProxyLogger() {
  const t = useTranslations("proxyLogger");
  const tc = useTranslations("common");
  const [showFilters, setShowFilters] = useState(false);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recording, setRecording] = useState(true);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [selectedType, setSelectedType] = useState("");
  const [selectedProvider, setSelectedProvider] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [selectedLog, setSelectedLog] = useState(null);
  const [providerNodes, setProviderNodes] = useState<
    Array<{ id?: string; prefix?: string; name?: string }>
  >([]);
  const intervalRef = useRef(null);
  const hasLoadedRef = useRef(false);
  const logsSignatureRef = useRef("");

  const statusFilters = useMemo(
    () => [
      { key: "all", label: t("filterAll") },
      { key: "error", label: t("filterErrors"), icon: "error" },
      { key: "ok", label: t("filterSuccess"), icon: "check_circle" },
      { key: "timeout", label: t("filterTimeout"), icon: "timer_off" },
    ],
    [t]
  );

  const columns = useMemo(
    () => [
      { key: "status", label: t("colStatus") },
      { key: "proxy", label: t("colProxy") },
      { key: "tls", label: t("colTls") },
      { key: "type", label: t("colType") },
      { key: "level", label: t("colLevel") },
      { key: "provider", label: t("colProvider") },
      { key: "target", label: t("colTarget") },
      { key: "latency", label: t("colLatency") },
      { key: "ip", label: t("colClientIp") },
      { key: "time", label: t("colTime") },
    ],
    [t]
  );

  const [visibleColumns, setVisibleColumns] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_VISIBLE;
    try {
      const saved = localStorage.getItem("proxyLoggerVisibleColumns");
      return saved ? { ...DEFAULT_VISIBLE, ...JSON.parse(saved) } : DEFAULT_VISIBLE;
    } catch {
      return DEFAULT_VISIBLE;
    }
  });

  const toggleColumn = useCallback((key) => {
    setVisibleColumns((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem("proxyLoggerVisibleColumns", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const fetchLogs = useCallback(
    async (showLoading = false) => {
      if (showLoading) setLoading(true);
      try {
        const params = new URLSearchParams();
        if (search) params.set("search", search);
        if (activeFilter === "error") params.set("status", "error");
        if (activeFilter === "ok") params.set("status", "ok");
        if (activeFilter === "timeout") params.set("status", "timeout");
        if (selectedType) params.set("type", selectedType);
        if (selectedProvider) params.set("provider", selectedProvider);
        if (selectedLevel) params.set("level", selectedLevel);
        params.set("limit", "300");

        const res = await fetch(`/api/usage/proxy-logs?${params}`);
        if (res.ok) {
          const data = await res.json();
          // Skip re-render if data hasn't changed (GPU perf)
          const sig = JSON.stringify(data.map?.((l: any) => l.id) ?? []);
          if (sig !== logsSignatureRef.current) {
            logsSignatureRef.current = sig;
            setLogs(data);
          }
        }
      } catch (error) {
        console.error("Failed to fetch proxy logs:", error);
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [search, activeFilter, selectedType, selectedProvider, selectedLevel]
  );

  useEffect(() => {
    const showLoading = !hasLoadedRef.current;
    hasLoadedRef.current = true;
    fetchLogs(showLoading);
  }, [fetchLogs]);

  // Fetch provider nodes for display labels
  useEffect(() => {
    fetch("/api/provider-nodes")
      .then((r) => (r.ok ? r.json() : { nodes: [] }))
      .then((d) => setProviderNodes(d.nodes || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (recording) {
      intervalRef.current = setInterval(() => fetchLogs(false), 3000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [recording, fetchLogs]);

  const sortedLogs = useMemo(() => {
    const arr = [...logs];
    arr.sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
        case "latency_desc":
          return (b.latencyMs || 0) - (a.latencyMs || 0);
        case "latency_asc":
          return (a.latencyMs || 0) - (b.latencyMs || 0);
        case "newest":
        default:
          return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      }
    });
    return arr;
  }, [logs, sortBy]);

  const uniqueProviders = [...new Set(logs.map((l) => l.provider).filter(Boolean))].sort();
  const uniqueTypes = [...new Set(logs.map((l) => l.proxy?.type).filter(Boolean))].sort();
  const uniqueLevels = [...new Set(logs.map((l) => l.level).filter(Boolean))].sort();

  const totalCount = logs.length;
  const okCount = logs.filter((l) => l.status === "success").length;
  const errorCount = logs.filter((l) => l.status === "error").length;
  const timeoutCount = logs.filter((l) => l.status === "timeout").length;
  const directCount = logs.filter((l) => l.level === "direct").length;
  const tlsCount = logs.filter((l) => l.tlsFingerprint).length;

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar: Recording, search, status choices, Filters, Columns, refresh */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setRecording(!recording)}
          className={`inline-flex h-8 items-center gap-2 rounded-control border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
            recording
              ? "border-error/30 bg-error/10 text-error"
              : "border-border bg-surface text-text-muted hover:bg-surface-2 hover:text-text-main"
          }`}
        >
          <span
            className={`size-2 rounded-full ${recording ? "bg-error animate-pulse" : "bg-text-muted"}`}
            aria-hidden="true"
          />
          {recording ? t("recording") : t("paused")}
        </button>

        <div className="relative min-w-[200px] basis-full flex-1 sm:basis-0">
          <span
            className="material-symbols-outlined pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-[18px] text-text-muted"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="text"
            placeholder={t("searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 w-full rounded-control border border-border bg-surface ps-9 pe-3 text-sm text-text-main placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-control border border-border bg-surface-2 p-0.5">
          {statusFilters.map((f) => (
            <button
              key={f.key}
              onClick={() => setActiveFilter(activeFilter === f.key ? "all" : f.key)}
              className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                activeFilter === f.key
                  ? "border-border bg-surface text-text-main"
                  : "border-transparent text-text-muted hover:text-text-main"
              }`}
            >
              {f.icon && (
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {f.icon}
                </span>
              )}
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-control border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
            showFilters || selectedType || selectedLevel || selectedProvider || sortBy !== "newest"
              ? "border-primary/30 bg-primary/10 text-primary-text"
              : "border-border bg-surface text-text-main hover:bg-surface-2"
          }`}
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            tune
          </span>
          {tc("filters")}
        </button>

        <ColumnToggle columns={columns} visible={visibleColumns} onToggle={toggleColumn} />

        <button
          onClick={() => fetchLogs(false)}
          className="inline-flex size-8 items-center justify-center rounded-control border border-border bg-surface text-text-muted transition-colors hover:bg-surface-2 hover:text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          title={t("refresh")}
          aria-label={t("refresh")}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            refresh
          </span>
        </button>
      </div>

      {showFilters && (
        <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className={SELECT_CLASS}
              aria-label={t("allTypes")}
            >
              <option value="">{t("allTypes")}</option>
              {uniqueTypes.map((ty) => (
                <option key={ty} value={ty}>
                  {(TYPE_COLORS[ty]?.label || ty).toUpperCase()}
                </option>
              ))}
            </select>
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className={SELECT_CLASS}
              aria-label={t("allLevels")}
            >
              <option value="">{t("allLevels")}</option>
              {uniqueLevels.map((l) => (
                <option key={l} value={l}>
                  {LEVEL_COLORS[l]?.label || l}
                </option>
              ))}
            </select>
            <select
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              className={SELECT_CLASS}
              aria-label={t("allProviders")}
            >
              <option value="">{t("allProviders")}</option>
              {uniqueProviders.map((p) => (
                <option key={p} value={p}>
                  {PROVIDER_COLORS[p]?.label ||
                    getProviderDisplayLabel(p, providerNodes) ||
                    p.toUpperCase()}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={SELECT_CLASS}
              aria-label={t("newest")}
            >
              <option value="newest">{t("newest")}</option>
              <option value="oldest">{t("oldest")}</option>
              <option value="latency_desc">{t("latencyDesc")}</option>
              <option value="latency_asc">{t("latencyAsc")}</option>
            </select>
          </div>
        </div>
      )}

      {/* The counts in one plain line */}
      <p className="text-xs text-text-muted">
        <span className="font-semibold text-text-main">{totalCount}</span> {t("total")}
        {" · "}
        <span className="font-semibold text-text-main">{okCount}</span> {t("ok")}
        {errorCount > 0 && (
          <>
            {" · "}
            <span className="font-semibold text-error">{errorCount}</span> {t("err")}
          </>
        )}
        {timeoutCount > 0 && (
          <>
            {" · "}
            <span className="font-semibold text-text-main">{timeoutCount}</span> {t("timeoutShort")}
          </>
        )}
        {directCount > 0 && (
          <>
            {" · "}
            <span className="font-semibold text-text-main">{directCount}</span> {t("direct")}
          </>
        )}
        {tlsCount > 0 && (
          <>
            {" · "}
            <span className="font-semibold text-text-main">{tlsCount}</span> TLS
          </>
        )}
      </p>

      {/* Table */}
      <Card className="overflow-hidden bg-surface p-0">
        <ScrollX className="p-0 sm:max-h-[calc(100vh-320px)] sm:overflow-y-auto">
          {loading && logs.length === 0 ? (
            <div className="p-8 text-center text-text-muted">{t("loadingProxyLogs")}</div>
          ) : logs.length === 0 ? (
            <div className="p-8 text-center text-text-muted">
              <span className="material-symbols-outlined text-[48px] mb-2 block opacity-40">
                vpn_lock
              </span>
              {t("noProxyLogs")}
            </div>
          ) : sortedLogs.length === 0 ? (
            <div className="p-8 text-center text-text-muted">{t("noMatchingLogs")}</div>
          ) : (
            <>
              <div className="sm:hidden [&>*+*]:border-t [&>*+*]:border-border" data-easy="loglist">
                {sortedLogs.map((log) => {
                  const statusStyle = getStatusStyle(log.status);
                  const levelColor = LEVEL_COLORS[log.level] || LEVEL_COLORS.direct;
                  const typeLabel = TYPE_COLORS[log.proxy?.type]?.label || log.proxy?.type;
                  const providerLabel =
                    PROVIDER_COLORS[log.provider]?.label ||
                    getProviderDisplayLabel(log.provider, providerNodes) ||
                    (log.provider || "-").toUpperCase();
                  const isError = log.status === "error" || log.status === "timeout";
                  const meta = [
                    visibleColumns.type ? typeLabel : null,
                    visibleColumns.level ? levelColor.label : null,
                    visibleColumns.proxy && log.proxy
                      ? `${log.proxy.host}:${log.proxy.port}`
                      : null,
                    visibleColumns.tls && log.tlsFingerprint ? "TLS" : null,
                    visibleColumns.ip ? log.clientIp : null,
                  ].filter(Boolean);
                  return (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => setSelectedLog(selectedLog?.id === log.id ? null : log)}
                      className={`block min-h-14 w-full cursor-pointer px-4 py-2.5 text-start hover:bg-surface-2 ${isError ? "bg-error-soft" : ""}`}
                    >
                      <span className="flex items-center gap-2">
                        {visibleColumns.status && (
                          <span
                            className="inline-block min-w-[50px] rounded px-2 py-0.5 text-center text-[10px] font-bold uppercase"
                            style={{ backgroundColor: statusStyle.bg, color: statusStyle.text }}
                          >
                            {log.status}
                          </span>
                        )}
                        {visibleColumns.provider && (
                          <span className="min-w-0 flex-1 break-words text-[13.5px] font-[550] text-text-main">
                            {log.provider ? providerLabel : "—"}
                          </span>
                        )}
                        {visibleColumns.latency && (
                          <span className="ms-auto font-mono text-xs text-text-muted">
                            {formatLatency(log.latencyMs)}
                          </span>
                        )}
                      </span>
                      {visibleColumns.target && log.targetUrl && (
                        <span className="mt-0.5 block break-all font-mono text-[11px] text-text-muted">
                          {truncateUrl(log.targetUrl)}
                        </span>
                      )}
                      <span className="mt-0.5 block break-words text-[11.5px] text-text-muted">
                        {[visibleColumns.time ? formatTime(log.timestamp) : null, ...meta]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </button>
                  );
                })}
              </div>
              <table className={`hidden sm:table ${LOG_TABLE_CLASS}`}>
                <thead className={LOG_TABLE_HEAD_CLASS} style={LOG_TABLE_HEADER_BG_STYLE}>
                  <tr className={LOG_TABLE_ROW_CLASS} style={LOG_TABLE_HEADER_BG_STYLE}>
                    {visibleColumns.status && (
                      <th className={LOG_TABLE_HEADER_CELL_CLASS}>{t("colStatus")}</th>
                    )}
                    {visibleColumns.proxy && (
                      <th className={LOG_TABLE_HEADER_CELL_CLASS}>{t("colProxy")}</th>
                    )}
                    {visibleColumns.tls && (
                      <th className={LOG_TABLE_HEADER_CELL_CLASS}>{t("colTls")}</th>
                    )}
                    {visibleColumns.type && (
                      <th className={LOG_TABLE_HEADER_CELL_CLASS}>{t("colType")}</th>
                    )}
                    {visibleColumns.level && (
                      <th className={LOG_TABLE_HEADER_CELL_CLASS}>{t("colLevel")}</th>
                    )}
                    {visibleColumns.provider && (
                      <th className={LOG_TABLE_HEADER_CELL_CLASS}>{t("colProvider")}</th>
                    )}
                    {visibleColumns.target && (
                      <th className={LOG_TABLE_HEADER_CELL_CLASS}>{t("colTarget")}</th>
                    )}
                    {visibleColumns.latency && (
                      <th className={LOG_TABLE_HEADER_CELL_RIGHT_CLASS}>{t("colLatency")}</th>
                    )}
                    {visibleColumns.ip && (
                      <th className={LOG_TABLE_HEADER_CELL_CLASS}>{t("colClientIp")}</th>
                    )}
                    {visibleColumns.time && (
                      <th className={LOG_TABLE_HEADER_CELL_RIGHT_CLASS}>{t("colTime")}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {sortedLogs.map((log) => {
                    const statusStyle = getStatusStyle(log.status);
                    const typeColor = TYPE_COLORS[log.proxy?.type] || {
                      bg: "#6B7280",
                      text: "#fff",
                      label: log.proxy?.type || "-",
                    };
                    const levelColor = LEVEL_COLORS[log.level] || LEVEL_COLORS.direct;
                    const resolvedProviderLabel =
                      getProviderDisplayLabel(log.provider, providerNodes) ||
                      (log.provider || "-").toUpperCase();
                    const providerColor = PROVIDER_COLORS[log.provider] || {
                      bg: "#374151",
                      text: "#fff",
                      label: resolvedProviderLabel,
                    };
                    const isError = log.status === "error" || log.status === "timeout";

                    return (
                      <tr
                        key={log.id}
                        onClick={() => setSelectedLog(selectedLog?.id === log.id ? null : log)}
                        className={`cursor-pointer hover:bg-sky-500/10 dark:hover:bg-sky-400/10 transition-colors ${isError ? "bg-red-500/5" : ""}`}
                      >
                        {visibleColumns.status && (
                          <td className="px-3 py-2">
                            <span
                              className="inline-block px-2 py-0.5 rounded text-[10px] font-bold min-w-[50px] text-center uppercase"
                              style={{ backgroundColor: statusStyle.bg, color: statusStyle.text }}
                            >
                              {log.status}
                            </span>
                          </td>
                        )}
                        {visibleColumns.proxy && (
                          <td className="px-3 py-2 font-mono text-[11px] text-primary">
                            {log.proxy ? `${log.proxy.host}:${log.proxy.port}` : "—"}
                          </td>
                        )}
                        {visibleColumns.tls && (
                          <td className="px-3 py-2">
                            {log.tlsFingerprint ? (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase"
                                style={{
                                  backgroundColor: "rgba(6, 182, 212, 0.15)",
                                  color: "light-dark(#0e7490, #22d3ee)",
                                }}
                                title={t("tlsFingerprint")}
                              >
                                <span style={{ fontSize: "10px" }}>🔒</span> TLS
                              </span>
                            ) : (
                              <span className="text-text-muted text-[10px]">—</span>
                            )}
                          </td>
                        )}
                        {visibleColumns.type && (
                          <td className="px-3 py-2">
                            <span
                              className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase"
                              style={{ backgroundColor: typeColor.bg, color: typeColor.text }}
                            >
                              {typeColor.label}
                            </span>
                          </td>
                        )}
                        {visibleColumns.level && (
                          <td className="px-3 py-2">
                            <span
                              className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase"
                              style={{ backgroundColor: levelColor.bg, color: levelColor.text }}
                            >
                              {levelColor.label}
                            </span>
                          </td>
                        )}
                        {visibleColumns.provider && (
                          <td className="px-3 py-2">
                            {log.provider ? (
                              <span
                                className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase"
                                style={{
                                  backgroundColor: providerColor.bg,
                                  color: providerColor.text,
                                }}
                              >
                                {providerColor.label}
                              </span>
                            ) : (
                              <span className="text-text-muted text-[10px]">—</span>
                            )}
                          </td>
                        )}
                        {visibleColumns.target && (
                          <td
                            className="px-3 py-2 text-text-muted truncate max-w-[200px] font-mono text-[10px]"
                            title={log.targetUrl}
                          >
                            {truncateUrl(log.targetUrl)}
                          </td>
                        )}
                        {visibleColumns.latency && (
                          <td className="px-3 py-2 text-right text-text-muted font-mono">
                            {formatLatency(log.latencyMs)}
                          </td>
                        )}
                        {visibleColumns.ip && (
                          <td className="px-3 py-2 font-mono text-[11px] text-emerald-400">
                            {log.clientIp || "—"}
                          </td>
                        )}
                        {visibleColumns.time && (
                          <td className="px-3 py-2 text-right text-text-muted">
                            {formatTime(log.timestamp)}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </ScrollX>
      </Card>

      {/* Detail Panel */}
      {selectedLog && <ProxyLogDetail log={selectedLog} onClose={() => setSelectedLog(null)} />}
    </div>
  );
}
