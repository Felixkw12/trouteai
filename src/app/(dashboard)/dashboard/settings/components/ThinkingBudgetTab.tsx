"use client";

import { useState, useEffect } from "react";
import { Rows, GroupHead } from "@/shared/components/easy";
import { useTranslations } from "next-intl";

const MODES = [
  {
    value: "passthrough",
    labelKey: "passthrough",
    descKey: "passthroughDesc",
    icon: "arrow_forward",
  },
  {
    value: "auto",
    labelKey: "thinkingModeAuto",
    descKey: "thinkingModeAutoDesc",
    icon: "auto_awesome",
  },
  {
    value: "custom",
    labelKey: "custom",
    descKey: "customDesc",
    icon: "tune",
  },
  {
    value: "adaptive",
    labelKey: "adaptive",
    descKey: "adaptiveDesc",
    icon: "trending_up",
  },
];

const EFFORTS = [
  { value: "none", labelKey: "effortNone" },
  { value: "low", labelKey: "effortLow" },
  { value: "medium", labelKey: "effortMedium" },
  { value: "high", labelKey: "effortHigh" },
];

export default function ThinkingBudgetTab() {
  const [config, setConfig] = useState({
    mode: "passthrough",
    customBudget: 10240,
    effortLevel: "medium",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const t = useTranslations("settings");

  useEffect(() => {
    fetch("/api/settings/thinking-budget")
      .then((res) => res.json())
      .then((data) => {
        setConfig(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const save = async (updates) => {
    const newConfig = { ...config, ...updates };
    setConfig(newConfig);
    setSaving(true);
    setStatus("");
    try {
      const res = await fetch("/api/settings/thinking-budget", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newConfig),
      });
      if (res.ok) {
        setStatus("saved");
        setTimeout(() => setStatus(""), 2000);
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section>
      <GroupHead title={t("thinkingBudgetTitle")} />
      <Rows>
      <div className="px-4 pt-3">
        <p className="text-[12.5px] leading-snug text-text-muted">
          {t("thinkingBudgetDesc")}
          {status === "saved" && <span className="ms-2 font-medium text-success">{t("saved")}</span>}
        </p>
      </div>
      <div className="p-4">
      {/* Mode selector */}
      <div role="radiogroup" aria-label={t("thinkingBudgetTitle")} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {MODES.map((m) => (
          <button
            key={m.value}
            role="radio"
            aria-checked={config.mode === m.value}
            onClick={() => save({ mode: m.value })}
            disabled={loading || saving}
            className={`flex min-h-11 items-start gap-3 p-3 rounded-control border text-left transition-all ${
              config.mode === m.value
                ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20"
                : "border-border/50 hover:border-border hover:bg-surface/30"
            }`}
          >
            <span
              className={`material-symbols-outlined text-[20px] mt-0.5 ${
                config.mode === m.value ? "text-primary-text" : "text-text-muted"
              }`}
            >
              {m.icon}
            </span>
            <div className="min-w-0">
              <p
                className={`text-sm font-medium ${config.mode === m.value ? "text-primary-text" : ""}`}
              >
                {t(m.labelKey)}
              </p>
              <p className="text-xs text-text-muted mt-0.5 leading-relaxed">{t(m.descKey)}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Custom budget slider */}
      {config.mode === "custom" && (
        <div className="p-4 rounded-lg bg-surface/30 border border-border/30 mt-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium">{t("tokenBudget")}</p>
            <span className="text-sm font-mono tabular-nums text-primary-text">
              {config.customBudget.toLocaleString()} {t("tokens")}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="131072"
            step="1024"
            value={config.customBudget}
            onChange={(e) => save({ customBudget: parseInt(e.target.value) })}
            className="w-full accent-primary"
          />
          <div className="flex justify-between text-xs text-text-muted mt-1">
            <span>{t("off")}</span>
            <span>1K</span>
            <span>10K</span>
            <span>64K</span>
            <span>128K</span>
          </div>
        </div>
      )}

      {/* Adaptive effort level */}
      {config.mode === "adaptive" && (
        <div className="mt-4 p-4 rounded-control bg-surface-2">
          <p className="text-sm font-medium mb-3">{t("baseEffortLevel")}</p>
          <p className="text-xs text-text-muted mb-3">{t("adaptiveHint")}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {EFFORTS.map((e) => (
              <button
                key={e.value}
                onClick={() => save({ effortLevel: e.value })}
                disabled={loading || saving}
                className={`min-h-11 px-3 py-2 rounded-control text-xs font-medium border transition-all ${
                  config.effortLevel === e.value
                    ? "border-primary/50 bg-primary/10 text-primary-text"
                    : "border-border/50 text-text-muted hover:border-border"
                }`}
              >
                {t(e.labelKey)}
              </button>
            ))}
          </div>
        </div>
      )}
      </div>
      </Rows>
    </section>
  );
}
