"use client";

import { useTranslations } from "next-intl";
import { FieldBlock, StatePill, SwitchRow } from "@/shared/components/easy";

interface FeatureFlagCardProps {
  flag: {
    key: string;
    label: string;
    description: string;
    category: "security" | "network" | "policies" | "runtime" | "cli" | "health";
    type: "boolean" | "enum";
    enumValues?: string[] | null;
    effectiveValue: string;
    source: "db" | "env" | "default";
    requiresRestart: boolean;
    warningLevel?: "info" | "caution" | "danger";
  };
  onToggle: (key: string, newValue: string) => void;
  onReset: (key: string) => void;
  saving?: boolean;
}

const SOURCE_PILL: Record<
  FeatureFlagCardProps["flag"]["source"],
  { kind: "acc" | "warn" | "off"; key: string }
> = {
  db: { kind: "acc", key: "sourceDb" },
  env: { kind: "warn", key: "sourceEnv" },
  default: { kind: "off", key: "sourceDefault" },
};

function isEnabled(value: string): boolean {
  return value === "true" || value === "1" || value === "yes";
}

function Spinner() {
  return (
    <span
      className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-border border-t-text-main"
      aria-hidden="true"
    />
  );
}

/**
 * `EXPOSE_CC_DISCOVERY_ALIASES` resolves with env-wins-over-db precedence (see
 * db/ccDiscoveryAliases.ts::getCcAliasGlobalState), the opposite of every other
 * flag — so a plain ENV badge could be misread as "toggle it off here" when the
 * environment variable is what is actually forcing it on. Renders nothing for
 * any other flag or source.
 */
function EnvPrecedenceWarning({
  flag,
  text,
}: {
  flag: FeatureFlagCardProps["flag"];
  text: string;
}) {
  if (flag.key !== "EXPOSE_CC_DISCOVERY_ALIASES" || flag.source !== "env") return null;
  return (
    <p className="mt-2 rounded border border-warning/30 bg-warning/10 px-2 py-1 text-xs text-warning">
      {text}
    </p>
  );
}

export default function FeatureFlagCard({
  flag,
  onToggle,
  onReset,
  saving = false,
}: FeatureFlagCardProps) {
  const t = useTranslations("featureFlags");
  const enabled = flag.type === "boolean" ? isEnabled(flag.effectiveValue) : false;
  const source = SOURCE_PILL[flag.source];

  // The plain sentence is the name; the setting's code name is a small line under it, then the
  // source as a pill and what else a person must see (restart, caution, reset).
  const detail = (
    <>
      <span
        className="mt-0.5 block break-all font-mono text-[11px] text-text-muted"
        title={flag.key}
      >
        {flag.key}
      </span>
      <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <StatePill kind={source.kind}>{t(source.key)}</StatePill>
        {flag.requiresRestart && (
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-text-muted">
            {t("restartTag")}
          </span>
        )}
        {flag.warningLevel === "caution" && (
          <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] text-warning-text">
            {t("caution")}
          </span>
        )}
        {flag.warningLevel === "danger" && (
          <span className="rounded-full bg-error-soft px-2 py-0.5 text-[11px] text-error-text">
            {t("danger")}
          </span>
        )}
        {saving && <Spinner />}
        {flag.source === "db" && (
          <button
            type="button"
            aria-label={t("resetFlag", { label: flag.label })}
            disabled={saving}
            onClick={() => onReset(flag.key)}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded px-2 text-xs text-text-muted transition-colors hover:text-text-main disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              refresh
            </span>
            {t("reset")}
          </button>
        )}
      </span>
      <EnvPrecedenceWarning flag={flag} text={t("ccDiscoveryAliasesEnvWarning")} />
    </>
  );

  if (flag.type === "boolean") {
    return (
      <div role="group" aria-label={flag.label}>
        <SwitchRow
          title={flag.description}
          sub={detail}
          checked={enabled}
          disabled={saving}
          onChange={(next) => onToggle(flag.key, next ? "true" : "false")}
        />
      </div>
    );
  }
  return (
    <div role="group" aria-label={flag.label}>
      <FieldBlock title={flag.description} sub={detail}>
        <select
          aria-label={flag.label}
          disabled={saving}
          value={flag.effectiveValue}
          onChange={(e) => onToggle(flag.key, e.target.value)}
          className="min-h-11 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {(flag.enumValues ?? []).map((val) => (
            <option key={val} value={val}>
              {t.has(`enumValues.${val}`) ? t(`enumValues.${val}`) : val}
            </option>
          ))}
        </select>
      </FieldBlock>
    </div>
  );
}
