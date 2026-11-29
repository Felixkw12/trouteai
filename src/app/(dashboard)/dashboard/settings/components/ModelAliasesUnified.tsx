"use client";

import { useEffect, useState } from "react";
import { Button, Input } from "@/shared/components";
import { Rows, GroupHead, FieldBlock, Fold } from "@/shared/components/easy";
import { useTranslations } from "next-intl";

interface WildcardAlias {
  pattern: string;
  target: string;
}

type AliasMode = "exact" | "wildcard";

function translateOrFallback(
  t: ReturnType<typeof useTranslations>,
  key: string,
  fallback: string
): string {
  return typeof t.has === "function" && t.has(key) ? t(key) : fallback;
}

export default function ModelAliasesUnified() {
  const [wildcardAliases, setWildcardAliases] = useState<WildcardAlias[]>([]);
  const [builtInAliases, setBuiltInAliases] = useState<Record<string, string>>({});
  const [customAliases, setCustomAliases] = useState<Record<string, string>>({});
  const [aliasMode, setAliasMode] = useState<AliasMode>("exact");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error" | ""; message: string }>({
    type: "",
    message: "",
  });
  const [fromValue, setFromValue] = useState("");
  const [toValue, setToValue] = useState("");
  const t = useTranslations("settings");
  const builtInEntries = Object.entries(builtInAliases);
  const customEntries = Object.entries(customAliases);

  useEffect(() => {
    const loadAliases = async () => {
      try {
        const [settingsRes, aliasesRes] = await Promise.all([
          fetch("/api/settings"),
          fetch("/api/settings/model-aliases"),
        ]);
        const settingsData = settingsRes.ok ? await settingsRes.json() : {};
        const aliasesData = aliasesRes.ok ? await aliasesRes.json() : {};
        setWildcardAliases(settingsData.wildcardAliases || []);
        setBuiltInAliases(aliasesData.builtIn || {});
        setCustomAliases(aliasesData.custom || {});
      } catch (error) {
        console.error("Failed to load model aliases:", error);
      } finally {
        setLoading(false);
      }
    };

    loadAliases();
  }, []);

  const showStatus = (type: "success" | "error", message: string) => {
    setStatus({ type, message });
    setTimeout(() => setStatus({ type: "", message: "" }), 2500);
  };

  const addExactAlias = async () => {
    if (!fromValue.trim() || !toValue.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings/model-aliases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: fromValue.trim(), to: toValue.trim() }),
      });
      if (!res.ok) throw new Error("Failed to save exact alias");
      const data = await res.json();
      setCustomAliases(data.custom || {});
      setFromValue("");
      setToValue("");
      showStatus("success", translateOrFallback(t, "saved", "Saved"));
    } catch (error) {
      console.error("Failed to save exact alias:", error);
      showStatus("error", translateOrFallback(t, "errorOccurred", "An error occurred"));
    } finally {
      setSaving(false);
    }
  };

  const removeExactAlias = async (from: string) => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/model-aliases", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from }),
      });
      if (!res.ok) throw new Error("Failed to remove exact alias");
      const data = await res.json();
      setCustomAliases(data.custom || {});
      showStatus("success", translateOrFallback(t, "saved", "Saved"));
    } catch (error) {
      console.error("Failed to remove exact alias:", error);
      showStatus("error", translateOrFallback(t, "errorOccurred", "An error occurred"));
    } finally {
      setSaving(false);
    }
  };

  const addWildcardAlias = async () => {
    if (!fromValue.trim() || !toValue.trim()) return;
    setSaving(true);
    try {
      const settingsRes = await fetch("/api/settings", { cache: "no-store" });
      if (!settingsRes.ok) throw new Error("Failed to load current settings");
      const settingsData = await settingsRes.json();
      const revision =
        typeof settingsData.settingsRevision === "number" ? settingsData.settingsRevision : 0;
      const currentWildcards = Array.isArray(settingsData.wildcardAliases)
        ? settingsData.wildcardAliases
        : wildcardAliases;
      const updated = [...currentWildcards, { pattern: fromValue.trim(), target: toValue.trim() }];
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wildcardAliases: updated, expectedRevision: revision }),
      });
      if (res.status === 409) throw new Error("Settings conflict — refresh and retry");
      if (!res.ok) throw new Error("Failed to save wildcard alias");
      setWildcardAliases(updated);
      setFromValue("");
      setToValue("");
      showStatus("success", translateOrFallback(t, "saved", "Saved"));
    } catch (error) {
      console.error("Failed to save wildcard alias:", error);
      showStatus("error", translateOrFallback(t, "errorOccurred", "An error occurred"));
    } finally {
      setSaving(false);
    }
  };

  const removeWildcardAlias = async (index: number) => {
    setSaving(true);
    try {
      const settingsRes = await fetch("/api/settings", { cache: "no-store" });
      if (!settingsRes.ok) throw new Error("Failed to load current settings");
      const settingsData = await settingsRes.json();
      const revision =
        typeof settingsData.settingsRevision === "number" ? settingsData.settingsRevision : 0;
      const currentWildcards = Array.isArray(settingsData.wildcardAliases)
        ? settingsData.wildcardAliases
        : wildcardAliases;
      const updated = currentWildcards.filter((_, currentIndex) => currentIndex !== index);
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wildcardAliases: updated, expectedRevision: revision }),
      });
      if (res.status === 409) throw new Error("Settings conflict — refresh and retry");
      if (!res.ok) throw new Error("Failed to remove wildcard alias");
      setWildcardAliases(updated);
      showStatus("success", translateOrFallback(t, "saved", "Saved"));
    } catch (error) {
      console.error("Failed to remove wildcard alias:", error);
      showStatus("error", translateOrFallback(t, "errorOccurred", "An error occurred"));
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async () => {
    if (aliasMode === "wildcard") {
      await addWildcardAlias();
      return;
    }
    await addExactAlias();
  };

  const aliasRow = (
    key: string,
    from: string,
    to: string,
    fromCls: string,
    onRemove?: () => void
  ) => (
    <div
      key={key}
      data-easy="row"
      className={`flex items-center gap-2 py-2 ps-4 ${onRemove ? "pe-1" : "pe-4"}`}
    >
      <div className="min-w-0 flex-1">
        <code className={`block break-all text-[13px] ${fromCls}`}>{from}</code>
        <code className="flex items-start gap-1 break-all text-[13px] text-success">
          <span
            className="material-symbols-outlined text-[14px] leading-[18px] text-text-muted"
            aria-hidden="true"
          >
            arrow_forward
          </span>
          <span className="min-w-0">{to}</span>
        </code>
      </div>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          disabled={saving}
          title={translateOrFallback(t, "remove", "Remove")}
          aria-label={`${translateOrFallback(t, "remove", "Remove")} ${from}`}
          className="easy-iconbtn inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-error"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
      ) : (
        <span className="material-symbols-outlined text-[14px] text-text-muted" aria-hidden="true">
          lock
        </span>
      )}
    </div>
  );
  const emptyRow = (text: string) => (
    <p data-easy="row" className="px-4 py-3 text-[12.5px] text-text-muted">
      {text}
    </p>
  );

  return (
    <section>
      <GroupHead title={translateOrFallback(t, "modelAliasesTitle", "Model Aliases")} />
      <Rows>
        <div data-easy="row" className="px-4 py-3">
          <p className="text-[12.5px] leading-snug text-text-muted">
            {translateOrFallback(
              t,
              "modelAliasesDesc",
              "Remap model names using exact matches or wildcard patterns."
            )}
          </p>
          {status.message && (
            <p
              className={`mt-1.5 flex items-center gap-1 text-xs font-medium ${
                status.type === "success" ? "text-success" : "text-error"
              }`}
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                {status.type === "success" ? "check_circle" : "error"}
              </span>
              {status.message}
            </p>
          )}
        </div>

        <FieldBlock
          title={translateOrFallback(t, "addAliasTitle", "Add an alias")}
          sub={
            aliasMode === "exact"
              ? translateOrFallback(
                  t,
                  "exactMatchModeDesc",
                  "Use exact aliases for deprecated or renamed model IDs."
                )
              : translateOrFallback(
                  t,
                  "wildcardPatternModeDesc",
                  "Use wildcard aliases with * and ? when a family of models should map to one target."
                )
          }
        >
          <div role="radiogroup" className="mb-3 grid grid-cols-2 gap-2">
            {[
              { value: "exact", label: translateOrFallback(t, "exactMatchMode", "Exact Match") },
              {
                value: "wildcard",
                label: translateOrFallback(t, "wildcardPatternMode", "Wildcard Pattern"),
              },
            ].map((mode) => (
              <button
                key={mode.value}
                type="button"
                role="radio"
                aria-checked={aliasMode === mode.value}
                onClick={() => setAliasMode(mode.value as AliasMode)}
                className={`min-h-11 rounded-control border px-3 text-xs font-medium transition-colors ${
                  aliasMode === mode.value
                    ? "border-primary/50 bg-primary/5 text-primary-text ring-1 ring-primary/20"
                    : "border-border-strong text-text-muted hover:bg-surface-2"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-3">
            <Input
              label={aliasMode === "exact" ? t("deprecatedModelId") : t("pattern")}
              placeholder={
                aliasMode === "exact" ? t("deprecatedModelId") : t("aliasPatternPlaceholder")
              }
              value={fromValue}
              onChange={(e) => setFromValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void handleAdd()}
              disabled={loading || saving}
            />
            <Input
              label={aliasMode === "exact" ? t("newModelId") : t("targetModel")}
              placeholder={aliasMode === "exact" ? t("newModelId") : t("aliasTargetPlaceholder")}
              value={toValue}
              onChange={(e) => setToValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void handleAdd()}
              disabled={loading || saving}
            />
            <div>
              <Button
                variant="primary"
                onClick={() => void handleAdd()}
                disabled={loading || saving || !fromValue.trim() || !toValue.trim()}
              >
                {t("add")}
              </Button>
            </div>
          </div>
        </FieldBlock>

        <p data-easy="row" className="px-4 pb-1 pt-3 text-xs font-[650] text-text-muted">
          {translateOrFallback(t, "customAliases", "Custom Aliases")}
        </p>
        {customEntries.length === 0
          ? emptyRow(
              translateOrFallback(
                t,
                "noExactAliasesConfigured",
                "No exact-match aliases configured."
              )
            )
          : customEntries.map(([from, to]) =>
              aliasRow(from, from, to, "text-error", () => void removeExactAlias(from))
            )}

        <p data-easy="row" className="px-4 pb-1 pt-3 text-xs font-[650] text-text-muted">
          {translateOrFallback(t, "wildcardRulesTitle", "Wildcard Rules")}
        </p>
        {wildcardAliases.length === 0
          ? emptyRow(
              translateOrFallback(
                t,
                "noWildcardAliasesConfigured",
                "No wildcard aliases configured."
              )
            )
          : wildcardAliases.map((alias, index) =>
              aliasRow(
                `${alias.pattern}-${alias.target}-${index}`,
                alias.pattern,
                alias.target,
                "text-primary-text",
                () => void removeWildcardAlias(index)
              )
            )}
      </Rows>
      <Fold
        title={`${translateOrFallback(t, "builtInAliases", "Built-in Aliases")}`}
        count={builtInEntries.length}
        flush
      >
        <div className="max-h-72 overflow-y-auto [&>*+*]:border-t [&>*+*]:border-border">
          {builtInEntries.map(([from, to]) => aliasRow(from, from, to, "text-error"))}
        </div>
      </Fold>
    </section>
  );
}
