"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { GroupHead, Rows, ScrollX } from "@/shared/components/easy";
import { useProviderNodeMap, resolveProviderName } from "@/lib/display/useProviderNodeMap";

type Window = {
  requests: number;
  inputTokens: number;
  outputTokens: number;
  cacheShare: number | null;
  noCacheFigures: boolean;
};

type CostPayload = {
  accounts?: Array<{
    connectionId: string;
    provider: string;
    name: string;
    inFlight: number;
    waiting: number;
    slots: number | null;
    limitedUntil: string | null;
    requestsToday: number;
    inputTokensToday: number;
    outputTokensToday: number;
  }>;
  keys?: Array<{ apiKeyId: string | null; apiKeyName: string | null; today: Window; week: Window }>;
};

const REFRESH_MS = 5000;
const fmt = (n: number) => new Intl.NumberFormat().format(n);

function WindowCell({ w, t }: { w: Window; t: ReturnType<typeof useTranslations> }) {
  return (
    <div className="text-xs">
      <div className="tabular-nums text-text-main">{t("costRequests", { count: fmt(w.requests) })}</div>
      <div className="tabular-nums text-text-muted">
        {t("costTokensInOut", { input: fmt(w.inputTokens), output: fmt(w.outputTokens) })}
      </div>
      <div className={w.noCacheFigures ? "text-warning" : "text-text-muted"}>
        {w.noCacheFigures
          ? t("costNoCacheFigures")
          : t("costCacheShare", { percent: `${Math.round((w.cacheShare ?? 0) * 100)} %` })}
      </div>
    </div>
  );
}

export default function CostViewCard() {
  const t = useTranslations("runtime");
  const nodeMap = useProviderNodeMap();
  const [data, setData] = useState<CostPayload | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/usage/live", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    // The first load runs from a callback, not the effect body (react-hooks/set-state-in-effect).
    const first = setTimeout(() => void load(), 0);
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  const accounts = data?.accounts ?? [];
  const keys = data?.keys ?? [];

  const limitEnds = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString() : "—");

  return (
    <section>
      <GroupHead title={t("costTitle")} />
      <p className="-mt-1 mb-2.5 text-xs text-text-muted">{t("costSubtitle")}</p>
      {error && <p className="mb-2 text-xs text-error">{t("costLoadFailed")}</p>}

      <h3 className="mb-2 mt-3 text-xs font-semibold uppercase text-text-muted">{t("costAccounts")}</h3>
      {/* A phone gets a row per account; the table is for 640 px and wider. */}
      <Rows className="sm:hidden">
        {accounts.map((a) => (
          <div key={a.connectionId} data-easy="row" className="px-4 py-3">
            <p className="break-words text-[13.5px] font-[550] text-text-main">
              {a.name}{" "}
              <span className="font-normal text-text-muted">({resolveProviderName(a.provider, nodeMap)})</span>
            </p>
            <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
              <dt className="text-text-muted">{t("costInFlight")}</dt>
              <dd className="text-end tabular-nums">
                {a.inFlight}
                {a.slots ? ` / ${a.slots}` : ""}
              </dd>
              <dt className="text-text-muted">{t("costWaiting")}</dt>
              <dd className="text-end tabular-nums">{a.waiting}</dd>
              <dt className="text-text-muted">{t("costLimitedUntil")}</dt>
              <dd className="text-end tabular-nums">{limitEnds(a.limitedUntil)}</dd>
              <dt className="text-text-muted">{t("costRequestsToday")}</dt>
              <dd className="text-end tabular-nums">{fmt(a.requestsToday)}</dd>
              <dt className="text-text-muted">{t("costTokensToday")}</dt>
              <dd className="text-end tabular-nums">
                {fmt(a.inputTokensToday)} / {fmt(a.outputTokensToday)}
              </dd>
            </dl>
          </div>
        ))}
      </Rows>
      <ScrollX className="hidden rounded-card bg-surface px-4 py-2 shadow-[var(--shadow-1)] sm:block">
        <table className="w-full text-xs">
          <thead className="text-left text-text-muted">
            <tr>
              <th className="py-1 pr-3 font-medium">{t("costAccount")}</th>
              <th className="py-1 pr-3 font-medium">{t("costInFlight")}</th>
              <th className="py-1 pr-3 font-medium">{t("costWaiting")}</th>
              <th className="py-1 pr-3 font-medium">{t("costLimitedUntil")}</th>
              <th className="py-1 pr-3 font-medium">{t("costRequestsToday")}</th>
              <th className="py-1 font-medium">{t("costTokensToday")}</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a.connectionId} className="border-t border-border">
                <td className="py-1 pr-3 text-text-main">
                  {a.name} <span className="text-text-muted">({resolveProviderName(a.provider, nodeMap)})</span>
                </td>
                <td className="py-1 pr-3 tabular-nums">
                  {a.inFlight}
                  {a.slots ? ` / ${a.slots}` : ""}
                </td>
                <td className="py-1 pr-3 tabular-nums">{a.waiting}</td>
                <td className="py-1 pr-3 tabular-nums">{limitEnds(a.limitedUntil)}</td>
                <td className="py-1 pr-3 tabular-nums">{fmt(a.requestsToday)}</td>
                <td className="py-1 tabular-nums">
                  {fmt(a.inputTokensToday)} / {fmt(a.outputTokensToday)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollX>

      <h3 className="mb-2 mt-5 text-xs font-semibold uppercase text-text-muted">{t("costKeys")}</h3>
      {keys.length === 0 ? (
        <p className="text-xs text-text-muted">{t("costNone")}</p>
      ) : (
        <>
          <Rows className="sm:hidden">
            {keys.map((k) => (
              <div key={k.apiKeyId ?? "none"} data-easy="row" className="px-4 py-3">
                <p className="break-words text-[13.5px] font-[550] text-text-main">
                  {k.apiKeyName || k.apiKeyId || t("costNoKey")}
                </p>
                <p className="mt-1.5 text-xs font-semibold text-text-muted">{t("costToday")}</p>
                <WindowCell w={k.today} t={t} />
                <p className="mt-2 text-xs font-semibold text-text-muted">{t("costWeek")}</p>
                <WindowCell w={k.week} t={t} />
              </div>
            ))}
          </Rows>
          <ScrollX className="hidden rounded-card bg-surface px-4 py-2 shadow-[var(--shadow-1)] sm:block">
            <table className="w-full text-xs">
              <thead className="text-left text-text-muted">
                <tr>
                  <th className="py-1 pr-3 font-medium">{t("costKey")}</th>
                  <th className="py-1 pr-3 font-medium">{t("costToday")}</th>
                  <th className="py-1 font-medium">{t("costWeek")}</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => (
                  <tr key={k.apiKeyId ?? "none"} className="border-t border-border align-top">
                    <td className="py-1 pr-3 text-text-main">{k.apiKeyName || k.apiKeyId || t("costNoKey")}</td>
                    <td className="py-1 pr-3">
                      <WindowCell w={k.today} t={t} />
                    </td>
                    <td className="py-1">
                      <WindowCell w={k.week} t={t} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollX>
        </>
      )}
    </section>
  );
}
