"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/shared/components";
import { Rows, GroupHead, FieldBlock, Fold } from "@/shared/components/easy";

const EMPTY_PAYLOAD_RULES_TEMPLATE = {
  default: [],
  override: [],
  filter: [],
  defaultRaw: [],
};

const EMPTY_PAYLOAD_RULES_TEXT = JSON.stringify(EMPTY_PAYLOAD_RULES_TEMPLATE, null, 2);

type StatusMessage = {
  type: "success" | "error" | "info";
  text: string;
};

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function getRuleSectionCount(value: unknown, keys: string[]): number {
  for (const key of keys) {
    if (isObjectRecord(value) && Array.isArray(value[key])) {
      return value[key].length;
    }
  }
  return 0;
}

function getErrorMessage(payload: unknown, fallback: string): string {
  if (!isObjectRecord(payload)) return fallback;

  const nestedError = payload.error;
  if (typeof nestedError === "string" && nestedError.trim()) {
    return nestedError;
  }

  if (isObjectRecord(nestedError)) {
    if (typeof nestedError.message === "string" && nestedError.message.trim()) {
      return nestedError.message;
    }

    if (Array.isArray(nestedError.details) && nestedError.details.length > 0) {
      const detail = nestedError.details[0];
      if (isObjectRecord(detail) && typeof detail.message === "string" && detail.message.trim()) {
        return detail.message;
      }
    }
  }

  return fallback;
}

export default function PayloadRulesTab() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const [editorValue, setEditorValue] = useState(EMPTY_PAYLOAD_RULES_TEXT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<StatusMessage | null>(null);

  const parsedEditor = useMemo(() => {
    try {
      const parsed = JSON.parse(editorValue);
      if (!isObjectRecord(parsed)) {
        return { value: null, error: t("payloadMustBeObject") };
      }
      return { value: parsed, error: null };
    } catch (error) {
      return {
        value: null,
        error: error instanceof Error ? error.message : t("payloadInvalidJson"),
      };
    }
  }, [editorValue, t]);

  const summary = useMemo(() => {
    const source = parsedEditor.value;
    return {
      default: getRuleSectionCount(source, ["default"]),
      override: getRuleSectionCount(source, ["override"]),
      filter: getRuleSectionCount(source, ["filter"]),
      defaultRaw: getRuleSectionCount(source, ["defaultRaw", "default-raw"]),
    };
  }, [parsedEditor.value]);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch("/api/settings/payload-rules");
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(payload, tCommon("failedToLoad")));
      }

      setEditorValue(JSON.stringify(payload, null, 2));
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : tCommon("failedToLoad"),
      });
    } finally {
      setLoading(false);
    }
  }, [tCommon]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleReset = () => {
    setEditorValue(EMPTY_PAYLOAD_RULES_TEXT);
    setMessage({
      type: "info",
      text: t("payloadResetInfo"),
    });
  };

  const handleSave = async () => {
    if (parsedEditor.error || !parsedEditor.value) {
      setMessage({
        type: "error",
        text: parsedEditor.error || t("payloadValidJsonRequired"),
      });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch("/api/settings/payload-rules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsedEditor.value),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(payload, tCommon("error")));
      }

      setEditorValue(JSON.stringify(payload, null, 2));
      setMessage({ type: "success", text: t("payloadSaveSuccess") });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : tCommon("error"),
      });
    } finally {
      setSaving(false);
    }
  };

  const kinds = [
    ["payloadRuleDefaultTitle", "payloadRuleDefaultDesc", summary.default],
    ["payloadRuleOverrideTitle", "payloadRuleOverrideDesc", summary.override],
    ["payloadRuleFilterTitle", "payloadRuleFilterDesc", summary.filter],
    ["payloadRuleDefaultRawTitle", "payloadRuleDefaultRawDesc", summary.defaultRaw],
  ] as const;
  const total = summary.default + summary.override + summary.filter + summary.defaultRaw;

  return (
    <>
      <GroupHead title={t("expertPayloadGroup")} />
      <Fold
        title={t("payloadRulesTitle")}
        count={total || undefined}
        flush
        keepMounted
        className="mt-0"
      >
        <p className="px-4 pb-1 pt-3 text-[12.5px] leading-snug text-text-muted">
          {t("payloadRulesDesc")}
        </p>
        <Rows flat>
          {kinds.map(([title, desc, n]) => (
            <div key={title} data-easy="row" className="flex min-h-12 items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-[550] text-text-main">{t(title)}</span>
                <span className="block text-[12.5px] leading-snug text-text-muted">{t(desc)}</span>
              </span>
              <span className="inline-flex h-6 min-w-[26px] items-center justify-center rounded-full bg-surface-2 px-2 text-xs font-semibold tabular-nums text-text-muted">
                {n}
              </span>
            </div>
          ))}
          <FieldBlock
            title={
              <span className="flex items-center justify-between gap-3">
                {t("payloadEditorTitle")}
                <span className="text-xs font-normal text-text-muted">
                  {loading ? tCommon("loading") : t("payloadEditorReady")}
                </span>
              </span>
            }
            sub={t("payloadEditorDesc")}
          >
            <textarea
              value={editorValue}
              onChange={(event) => {
                setEditorValue(event.target.value);
                if (message?.type === "error") setMessage(null);
              }}
              spellCheck={false}
              rows={16}
              aria-label={t("payloadEditorTitle")}
              className="min-h-[300px] w-full resize-y rounded-control border border-border-strong bg-surface px-3 py-3 font-mono text-[13px] leading-6 text-text-main focus:border-primary focus:outline-none"
              disabled={loading || saving}
            />
            {parsedEditor.error && (
              <p className="mt-2 text-xs text-error">
                {t("payloadJsonParseError", { error: parsedEditor.error })}
              </p>
            )}
            {message && (
              <p
                className={`mt-2 flex items-start gap-1.5 text-xs ${
                  message.type === "success"
                    ? "text-success"
                    : message.type === "info"
                      ? "text-primary-text"
                      : "text-error"
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {message.type === "success"
                    ? "check_circle"
                    : message.type === "info"
                      ? "info"
                      : "error"}
                </span>
                {message.text}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={loadConfig} disabled={loading || saving}>
                {tCommon("refresh")}
              </Button>
              <Button variant="secondary" onClick={handleReset} disabled={loading || saving}>
                {tCommon("reset")}
              </Button>
              <Button onClick={handleSave} disabled={loading || saving || !!parsedEditor.error}>
                {saving ? t("saving") : t("savePayloadRules")}
              </Button>
            </div>
          </FieldBlock>
        </Rows>
      </Fold>
    </>
  );
}
