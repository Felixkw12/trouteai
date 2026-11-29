"use client";

import { confirmDialog } from "./ConfirmDialog";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Input, Select, Toggle } from "@/shared/components";
import { Rows, GroupHead, FieldBlock, Fold } from "@/shared/components/easy";

type RuleScope = "global" | "apiKey" | "combo" | "model" | "connection";
type TargetKind = "keep" | "model" | "combo";
type EffortMode = "inherit" | "default" | "force";
type BudgetAction = "preserve" | "remove" | "set";

type Rule = {
  id: string;
  name: string;
  description: string;
  scope: RuleScope;
  apiKeyId: string | null;
  comboId: string | null;
  connectionId: string | null;
  modelPattern: string | null;
  sourceEffort: string;
  requestTags: string[];
  tagMatchMode: "any" | "all";
  effortMode: EffortMode;
  targetEffort: string | null;
  targetKind: TargetKind;
  targetModel: string | null;
  targetComboId: string | null;
  budgetAction: BudgetAction;
  budgetTokens: number | null;
  priority: number;
  enabled: boolean;
};

type Reference = { id: string; name: string; provider?: string; displayName?: string };

type FormState = {
  name: string;
  description: string;
  scope: RuleScope;
  apiKeyId: string;
  comboId: string;
  connectionId: string;
  modelPattern: string;
  sourceEffort: string;
  requestTags: string;
  tagMatchMode: "any" | "all";
  effortMode: EffortMode;
  targetEffort: string;
  targetKind: TargetKind;
  targetModel: string;
  targetComboId: string;
  budgetAction: BudgetAction;
  budgetTokens: string;
  priority: string;
  enabled: boolean;
};

const STANDARD_EFFORTS = ["none", "low", "medium", "high", "xhigh"];
const EXTENDED_EFFORTS = ["max", "ultra"];

function emptyRule(apiKeyId?: string): FormState {
  return {
    name: "",
    description: "",
    scope: apiKeyId ? "apiKey" : "global",
    apiKeyId: apiKeyId || "",
    comboId: "",
    connectionId: "",
    modelPattern: "",
    sourceEffort: "any",
    requestTags: "",
    tagMatchMode: "any",
    effortMode: "inherit",
    targetEffort: "medium",
    targetKind: "keep",
    targetModel: "",
    targetComboId: "",
    budgetAction: "preserve",
    budgetTokens: "",
    priority: "0",
    enabled: true,
  };
}

function supportsExtendedCodexEffort(model: string, effort: "max" | "ultra"): boolean {
  const normalized = model
    .trim()
    .toLowerCase()
    .replace(/^(?:codex|cx)\//, "");
  return effort === "ultra"
    ? /^gpt-5\.6-(?:sol|terra)(?:-|$)/.test(normalized)
    : /^gpt-5\.6-(?:sol|terra|luna)(?:-|$)/.test(normalized);
}

export default function ReasoningRoutingRules({ apiKeyId }: { apiKeyId?: string }) {
  const t = useTranslations("reasoningRouting");
  const [rules, setRules] = useState<Rule[]>([]);
  const [combos, setCombos] = useState<Reference[]>([]);
  const [keys, setKeys] = useState<Reference[]>([]);
  const [connections, setConnections] = useState<Reference[]>([]);
  const [form, setForm] = useState<FormState>(() => emptyRule(apiKeyId));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [scopeFilter, setScopeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [simulator, setSimulator] = useState({
    model: "",
    effort: "missing",
    requestTags: "",
    transport: "http",
  });
  const [simulation, setSimulation] = useState<Record<string, unknown> | null>(null);

  const load = useCallback(async () => {
    const responses = await Promise.all([
      fetch("/api/settings/reasoning-routing-rules"),
      fetch("/api/combos"),
      fetch("/api/keys"),
      fetch("/api/providers"),
    ]);
    if (responses.some((response) => !response.ok)) throw new Error(t("loadError"));
    const [ruleData, comboData, keyData, providerData] = await Promise.all(
      responses.map((response) => response.json())
    );
    setRules(Array.isArray(ruleData.rules) ? ruleData.rules : []);
    setCombos(Array.isArray(comboData.combos) ? comboData.combos : []);
    setKeys(Array.isArray(keyData.keys) ? keyData.keys : []);
    setConnections(Array.isArray(providerData.connections) ? providerData.connections : []);
  }, [t]);

  useEffect(() => {
    load().catch(() => setMessage(t("loadError")));
  }, [load, t]);

  const visibleRules = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rules.filter((rule) => {
      if (apiKeyId && (rule.scope !== "apiKey" || rule.apiKeyId !== apiKeyId)) return false;
      if (!apiKeyId && scopeFilter !== "all" && rule.scope !== scopeFilter) return false;
      if (statusFilter === "enabled" && !rule.enabled) return false;
      if (statusFilter === "disabled" && rule.enabled) return false;
      if (!query) return true;
      return [rule.name, rule.description, rule.modelPattern, ...rule.requestTags]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [apiKeyId, rules, scopeFilter, search, statusFilter]);

  const targetModelForCapability =
    form.targetKind === "model" ? form.targetModel : form.modelPattern;
  const effortOptions = useMemo(() => {
    const values = [...STANDARD_EFFORTS];
    for (const effort of EXTENDED_EFFORTS) {
      if (
        supportsExtendedCodexEffort(targetModelForCapability, effort as "max" | "ultra") ||
        form.targetEffort === effort
      ) {
        values.push(effort);
      }
    }
    return values.map((value) => ({ value, label: value }));
  }, [form.targetEffort, targetModelForCapability]);

  const capabilityWarning = useMemo(() => {
    if (form.effortMode === "inherit") return "";
    if (!EXTENDED_EFFORTS.includes(form.targetEffort)) return "";
    if (form.targetKind === "combo") return t("extendedComboWarning");
    if (!targetModelForCapability.trim()) return t("extendedUnknownWarning");
    return supportsExtendedCodexEffort(
      targetModelForCapability,
      form.targetEffort as "max" | "ultra"
    )
      ? ""
      : t("extendedUnsupportedWarning");
  }, [form.effortMode, form.targetEffort, form.targetKind, t, targetModelForCapability]);

  const reset = () => {
    setEditingId(null);
    setForm(emptyRule(apiKeyId));
  };

  const edit = (rule: Rule) => {
    setEditingId(rule.id);
    setForm({
      ...emptyRule(apiKeyId),
      ...rule,
      apiKeyId: rule.apiKeyId || "",
      comboId: rule.comboId || "",
      connectionId: rule.connectionId || "",
      modelPattern: rule.modelPattern || "",
      targetEffort: rule.targetEffort || "medium",
      targetModel: rule.targetModel || "",
      targetComboId: rule.targetComboId || "",
      requestTags: rule.requestTags.join(", "),
      budgetTokens: rule.budgetTokens ? String(rule.budgetTokens) : "",
      priority: String(rule.priority),
    });
  };

  const payload = () => {
    const targetKind: TargetKind = form.scope === "connection" ? "keep" : form.targetKind;
    return {
      ...form,
      apiKeyId: form.scope === "apiKey" ? form.apiKeyId || null : null,
      comboId: form.scope === "combo" ? form.comboId || null : null,
      connectionId: form.scope === "connection" ? form.connectionId || null : null,
      modelPattern:
        form.scope === "model" || form.scope === "apiKey" ? form.modelPattern || null : null,
      requestTags: form.requestTags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      targetEffort: form.effortMode === "inherit" ? null : form.targetEffort,
      targetKind,
      targetModel: targetKind === "model" ? form.targetModel || null : null,
      targetComboId: targetKind === "combo" ? form.targetComboId || null : null,
      budgetTokens: form.budgetAction === "set" ? Number(form.budgetTokens) : null,
      priority: Number(form.priority),
    };
  };

  const save = async () => {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(
        editingId
          ? `/api/settings/reasoning-routing-rules/${encodeURIComponent(editingId)}`
          : "/api/settings/reasoning-routing-rules",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload()),
        }
      );
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error?.message || result?.error || t("saveError"));
      }
      await load();
      reset();
      setMessage(t("saved"));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("saveError"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!(await confirmDialog({ message: t("deleteConfirm") }))) return;
    const response = await fetch(
      `/api/settings/reasoning-routing-rules/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (response.ok) await load();
    else setMessage(t("deleteError"));
  };

  const toggle = async (rule: Rule) => {
    const response = await fetch(
      `/api/settings/reasoning-routing-rules/${encodeURIComponent(rule.id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !rule.enabled }),
      }
    );
    if (response.ok) await load();
    else setMessage(t("saveError"));
  };

  const simulate = async () => {
    setSimulation(null);
    const response = await fetch("/api/settings/reasoning-routing-rules/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...simulator,
        apiKeyId: apiKeyId || form.apiKeyId || null,
        requestTags: simulator.requestTags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      }),
    });
    setSimulation(await response.json());
  };

  const scopeOptions = ["global", "apiKey", "combo", "model", "connection"].map((scope) => ({
    value: scope,
    label: t(`scope.${scope}`),
  }));

  const iconBtn =
    "easy-iconbtn inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-text-muted hover:bg-surface-2";
  const setF = (patch: Partial<FormState>) => setForm({ ...form, ...patch });

  return (
    <section>
      <GroupHead title={apiKeyId ? t("apiKeyTitle") : t("title")} count={visibleRules.length} />
      <Rows>
        <p data-easy="row" className="px-4 py-3 text-[12.5px] leading-snug text-text-muted">
          {t("subtitle")}
        </p>
        <div data-easy="row" className="grid gap-3 px-4 py-3 sm:grid-cols-3">
          <Input
            label={t("filterSearch")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {!apiKeyId && (
            <Select
              label={t("filterScope")}
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              options={[{ value: "all", label: t("all") }, ...scopeOptions]}
            />
          )}
          <Select
            label={t("filterStatus")}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: "all", label: t("all") },
              { value: "enabled", label: t("enabled") },
              { value: "disabled", label: t("disabled") },
            ]}
          />
        </div>
        {visibleRules.length === 0 && (
          <p data-easy="row" className="px-4 py-3 text-[12.5px] text-text-muted">
            {t("empty")}
          </p>
        )}
        {visibleRules.map((rule) => (
          <div
            key={rule.id}
            data-easy="row"
            className={`flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:gap-3 ${
              rule.enabled ? "" : "opacity-60"
            }`}
          >
            <div className="min-w-0 flex-1">
              <span className="block break-words text-[13.5px] font-[550] text-text-main">
                {rule.name}
              </span>
              <span className="block break-words text-[12.5px] leading-snug text-text-muted">
                {t(`scope.${rule.scope}`)} · {rule.modelPattern || t("allModels")} ·{" "}
                {rule.sourceEffort} →{" "}
                {rule.targetKind === "keep"
                  ? t("keepModel")
                  : rule.targetModel || rule.targetComboId}{" "}
                · {t(`mode.${rule.effortMode}`)}
                {rule.targetEffort ? ` ${rule.targetEffort}` : ""} ·{" "}
                {t("priorityShort", { value: rule.priority })}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Toggle
                checked={rule.enabled}
                onChange={() => toggle(rule)}
                ariaLabel={t("toggleAria", { name: rule.name })}
              />
              <button
                type="button"
                onClick={() => edit(rule)}
                className={`${iconBtn} hover:text-text-main`}
                title={t("edit")}
                aria-label={t("edit")}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  edit
                </span>
              </button>
              <button
                type="button"
                onClick={() => remove(rule.id)}
                className={`${iconBtn} hover:text-error`}
                title={t("delete")}
                aria-label={t("delete")}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  delete
                </span>
              </button>
            </div>
          </div>
        ))}
      </Rows>

      <GroupHead title={editingId ? t("saveChanges") : t("add")} />
      <Rows>
        <FieldBlock title={t("name")}>
          <Input value={form.name} onChange={(e) => setF({ name: e.target.value })} required />
        </FieldBlock>
        <FieldBlock title={t("description")}>
          <Input value={form.description} onChange={(e) => setF({ description: e.target.value })} />
        </FieldBlock>
        <FieldBlock title={t("priority")}>
          <Input
            type="number"
            className="w-28"
            value={form.priority}
            onChange={(e) => setF({ priority: e.target.value })}
          />
        </FieldBlock>
      </Rows>

      <GroupHead title={t("groupWhen")} />
      <Rows>
        {!apiKeyId && (
          <FieldBlock title={t("scopeLabel")}>
            <Select
              value={form.scope}
              onChange={(e) =>
                setF({
                  scope: e.target.value as RuleScope,
                  targetKind: e.target.value === "connection" ? "keep" : form.targetKind,
                })
              }
              options={scopeOptions}
            />
          </FieldBlock>
        )}
        {form.scope === "apiKey" && !apiKeyId && (
          <FieldBlock title={t("apiKey")}>
            <Select
              value={form.apiKeyId}
              onChange={(e) => setF({ apiKeyId: e.target.value })}
              options={keys.map((key) => ({ value: key.id, label: key.name }))}
            />
          </FieldBlock>
        )}
        {form.scope === "combo" && (
          <FieldBlock title={t("sourceCombo")}>
            <Select
              value={form.comboId}
              onChange={(e) => setF({ comboId: e.target.value })}
              options={combos.map((combo) => ({ value: combo.id, label: combo.name }))}
            />
          </FieldBlock>
        )}
        {form.scope === "connection" && (
          <FieldBlock title={t("connection")}>
            <Select
              value={form.connectionId}
              onChange={(e) => setF({ connectionId: e.target.value })}
              options={connections.map((connection) => ({
                value: connection.id,
                label:
                  connection.displayName ||
                  connection.name ||
                  `${connection.provider} · ${connection.id.slice(0, 8)}`,
              }))}
            />
          </FieldBlock>
        )}
        {(form.scope === "model" || form.scope === "apiKey") && (
          <FieldBlock title={t("sourceModel")}>
            <Input
              value={form.modelPattern}
              onChange={(e) => setF({ modelPattern: e.target.value })}
              placeholder={
                form.scope === "apiKey" ? t("sourceModelOptional") : t("sourceModelExample")
              }
            />
          </FieldBlock>
        )}
        <FieldBlock title={t("sourceEffort")}>
          <Select
            value={form.sourceEffort}
            onChange={(e) => setF({ sourceEffort: e.target.value })}
            options={[
              { value: "any", label: t("any") },
              { value: "missing", label: t("missing") },
              ...[...STANDARD_EFFORTS, ...EXTENDED_EFFORTS].map((value) => ({
                value,
                label: value,
              })),
            ]}
          />
        </FieldBlock>
        <FieldBlock title={t("requestTags")}>
          <Input
            value={form.requestTags}
            onChange={(e) => setF({ requestTags: e.target.value })}
            placeholder={t("requestTagsExample")}
          />
        </FieldBlock>
        <FieldBlock title={t("tagMode")}>
          <Select
            value={form.tagMatchMode}
            onChange={(e) => setF({ tagMatchMode: e.target.value as "any" | "all" })}
            options={[
              { value: "any", label: t("any") },
              { value: "all", label: t("all") },
            ]}
          />
        </FieldBlock>
      </Rows>

      <GroupHead title={t("groupThen")} />
      <Rows>
        <FieldBlock title={t("effortMode")}>
          <Select
            value={form.effortMode}
            onChange={(e) => setF({ effortMode: e.target.value as EffortMode })}
            options={["inherit", "default", "force"].map((mode) => ({
              value: mode,
              label: t(`mode.${mode}`),
            }))}
          />
        </FieldBlock>
        {form.effortMode !== "inherit" && (
          <FieldBlock title={t("targetEffort")}>
            <Select
              value={form.targetEffort}
              onChange={(e) => setF({ targetEffort: e.target.value })}
              options={effortOptions}
            />
          </FieldBlock>
        )}
        <FieldBlock title={t("routingTarget")}>
          <Select
            value={form.scope === "connection" ? "keep" : form.targetKind}
            disabled={form.scope === "connection"}
            onChange={(e) => setF({ targetKind: e.target.value as TargetKind })}
            options={[
              { value: "keep", label: t("keepModel") },
              { value: "model", label: t("otherModel") },
              { value: "combo", label: t("combo") },
            ]}
          />
        </FieldBlock>
        {form.targetKind === "model" && form.scope !== "connection" && (
          <FieldBlock title={t("targetModel")}>
            <Input value={form.targetModel} onChange={(e) => setF({ targetModel: e.target.value })} />
          </FieldBlock>
        )}
        {form.targetKind === "combo" && form.scope !== "connection" && (
          <FieldBlock title={t("targetCombo")}>
            <Select
              value={form.targetComboId}
              onChange={(e) => setF({ targetComboId: e.target.value })}
              options={combos.map((combo) => ({ value: combo.id, label: combo.name }))}
            />
          </FieldBlock>
        )}
        <FieldBlock title={t("budgetAction")}>
          <Select
            value={form.budgetAction}
            onChange={(e) => setF({ budgetAction: e.target.value as BudgetAction })}
            options={["preserve", "remove", "set"].map((action) => ({
              value: action,
              label: t(`budget.${action}`),
            }))}
          />
        </FieldBlock>
        {form.budgetAction === "set" && (
          <FieldBlock title={t("budgetTokens")}>
            <Input
              type="number"
              min="1"
              className="w-40"
              value={form.budgetTokens}
              onChange={(e) => setF({ budgetTokens: e.target.value })}
            />
          </FieldBlock>
        )}
        {capabilityWarning && (
          <p data-easy="row" className="px-4 py-3 text-[12.5px] text-warning">
            {capabilityWarning}
          </p>
        )}
        <div data-easy="row" className="flex flex-wrap items-center gap-2 px-4 py-3">
          <Button onClick={save} loading={saving}>
            {editingId ? t("saveChanges") : t("add")}
          </Button>
          {editingId && (
            <Button variant="ghost" onClick={reset}>
              {t("cancel")}
            </Button>
          )}
        </div>
        {message && (
          <p data-easy="row" className="px-4 py-3 text-[12.5px] text-text-muted" role="status">
            {message}
          </p>
        )}
      </Rows>

      <Fold title={t("simulateTitle")} flush>
        <Rows flat>
          <FieldBlock title={t("model")}>
            <Input
              value={simulator.model}
              onChange={(e) => setSimulator({ ...simulator, model: e.target.value })}
            />
          </FieldBlock>
          <FieldBlock title={t("effort")}>
            <Select
              value={simulator.effort}
              onChange={(e) => setSimulator({ ...simulator, effort: e.target.value })}
              options={[
                { value: "missing", label: t("missing") },
                { value: "signal", label: t("signalOnly") },
                ...[...STANDARD_EFFORTS, ...EXTENDED_EFFORTS].map((value) => ({
                  value,
                  label: value,
                })),
              ]}
            />
          </FieldBlock>
          <FieldBlock title={t("requestTags")}>
            <Input
              value={simulator.requestTags}
              onChange={(e) => setSimulator({ ...simulator, requestTags: e.target.value })}
            />
          </FieldBlock>
          <FieldBlock title={t("transport")}>
            <Select
              value={simulator.transport}
              onChange={(e) => setSimulator({ ...simulator, transport: e.target.value })}
              options={[
                { value: "http", label: "HTTP" },
                { value: "codex-ws", label: "Codex WebSocket" },
              ]}
            />
          </FieldBlock>
          <div data-easy="row" className="px-4 py-3">
            <Button variant="secondary" onClick={simulate}>
              {t("simulate")}
            </Button>
          </div>
          {simulation && (
            <div data-easy="row" className="px-4 py-3">
              <pre className="max-h-64 overflow-auto rounded-control bg-surface-2 p-3 text-xs text-text-main">
                {JSON.stringify(simulation, null, 2)}
              </pre>
            </div>
          )}
        </Rows>
      </Fold>
    </section>
  );
}
