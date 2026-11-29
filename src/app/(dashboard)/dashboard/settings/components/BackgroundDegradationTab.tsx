"use client";

import { useState, useEffect } from "react";
import { Button, Input, ModelSelectField } from "@/shared/components";
import {
  Rows,
  GroupHead,
  SwitchRow,
  FieldBlock,
  Fold,
  StatePill,
} from "@/shared/components/easy";
import { useTranslations } from "next-intl";

export default function BackgroundDegradationTab() {
  const [config, setConfig] = useState({
    enabled: false,
    degradationMap: {},
    detectionPatterns: [],
    stats: { detected: 0, tokensSaved: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [newFrom, setNewFrom] = useState("");
  const [newTo, setNewTo] = useState("");
  const [newPattern, setNewPattern] = useState("");
  const t = useTranslations("settings");

  useEffect(() => {
    fetch("/api/settings/background-degradation")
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
      const { stats, ...persistable } = newConfig;
      const res = await fetch("/api/settings/background-degradation", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(persistable),
      });
      if (res.ok) {
        const data = await res.json();
        setConfig(data);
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

  const addMapping = () => {
    if (!newFrom.trim() || !newTo.trim()) return;
    const map = { ...config.degradationMap, [newFrom.trim()]: newTo.trim() };
    save({ degradationMap: map });
    setNewFrom("");
    setNewTo("");
  };

  const removeMapping = (key) => {
    const map = { ...config.degradationMap };
    delete map[key];
    save({ degradationMap: map });
  };

  const addPattern = () => {
    if (!newPattern.trim()) return;
    const patterns = [...config.detectionPatterns, newPattern.trim()];
    save({ detectionPatterns: patterns });
    setNewPattern("");
  };

  const removePattern = (idx) => {
    const patterns = config.detectionPatterns.filter((_, i) => i !== idx);
    save({ detectionPatterns: patterns });
  };

  const mapEntries = Object.entries(config.degradationMap || {}) as [string, string][];

  const iconBtn =
    "easy-iconbtn inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-error disabled:cursor-not-allowed disabled:opacity-60";
  const removeLabel = t("remove") || "Remove";

  return (
    <section>
      <GroupHead title={t("backgroundDegradationTitle") || "Background Task Degradation"} />
      <Rows>
        <SwitchRow
          title={t("enableDegradation") || "Enable Background Degradation"}
          sub={
            t("backgroundDegradationDesc") ||
            "Auto-redirect background requests (titles, summaries) to cheaper models"
          }
          checked={config.enabled}
          onChange={(enabled) => save({ enabled })}
          disabled={loading || saving}
        />
        {status === "saved" && (
          <div data-easy="row" className="px-4 py-2.5">
            <StatePill kind="ok">{t("saved") || "Saved"}</StatePill>
          </div>
        )}
        {config.stats && config.stats.detected > 0 && (
          <p data-easy="row" className="px-4 py-3 text-[12.5px] text-text-muted">
            {t("tasksDetected") || "Tasks detected"}:{" "}
            <span className="font-mono text-[13.5px] font-semibold text-text-main">
              {config.stats.detected}
            </span>
          </p>
        )}
      </Rows>

      {config.enabled && (
        <>
          <GroupHead
            title={t("degradationMap") || "Model Degradation Map"}
            count={mapEntries.length || undefined}
          />
          <Rows>
            <FieldBlock title={t("premiumModel") || "Premium model"}>
              <div className="flex flex-col gap-2.5">
                <ModelSelectField
                  value={newFrom}
                  onChange={setNewFrom}
                  placeholder={t("premiumModel") || "Premium model"}
                  ariaLabel={t("premiumModel") || "Premium model"}
                />
                <p className="text-[12.5px] text-text-muted" aria-hidden="true">
                  ↓ {t("cheapModel") || "Cheap model"}
                </p>
                <ModelSelectField
                  value={newTo}
                  onChange={setNewTo}
                  placeholder={t("cheapModel") || "Cheap model"}
                  ariaLabel={t("cheapModel") || "Cheap model"}
                />
                <div>
                  <Button
                    variant="primary"
                    onClick={addMapping}
                    disabled={saving || !newFrom.trim() || !newTo.trim()}
                  >
                    {t("add") || "Add"}
                  </Button>
                </div>
              </div>
            </FieldBlock>
            {mapEntries.map(([from, to]) => (
              <div key={from} data-easy="row" className="flex items-center gap-2 py-2 ps-4 pe-1">
                <div className="min-w-0 flex-1">
                  <span className="block break-all font-mono text-[13px] text-text-main">
                    {from}
                  </span>
                  <span className="block break-all font-mono text-[12.5px] text-text-muted">
                    → {to}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeMapping(from)}
                  disabled={saving}
                  className={iconBtn}
                  title={removeLabel}
                  aria-label={removeLabel}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            ))}
          </Rows>

          <Fold
            title={t("detectionPatterns") || "Detection Patterns"}
            count={config.detectionPatterns?.length || 0}
            flush
          >
            <Rows flat>
              <FieldBlock title={t("newPattern") || 'e.g. "generate a title"'}>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <Input
                    type="text"
                    placeholder={t("newPattern") || 'e.g. "generate a title"'}
                    value={newPattern}
                    onChange={(e) => setNewPattern(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    variant="primary"
                    onClick={addPattern}
                    disabled={saving || !newPattern.trim()}
                  >
                    {t("add") || "Add"}
                  </Button>
                </div>
              </FieldBlock>
              {(config.detectionPatterns || []).map((pattern, idx) => (
                <div key={idx} data-easy="row" className="flex items-center gap-2 py-2 ps-4 pe-1">
                  <span className="min-w-0 flex-1 break-words text-[13px] text-text-main">
                    {pattern}
                  </span>
                  <button
                    type="button"
                    onClick={() => removePattern(idx)}
                    disabled={saving}
                    className={iconBtn}
                    title={removeLabel}
                    aria-label={removeLabel}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      close
                    </span>
                  </button>
                </div>
              ))}
            </Rows>
          </Fold>
        </>
      )}
    </section>
  );
}
