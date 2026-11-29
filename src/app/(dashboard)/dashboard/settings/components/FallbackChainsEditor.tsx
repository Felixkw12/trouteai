"use client";

/**
 * FallbackChainsEditor — Batch D
 *
 * Editor for model fallback chains. Each chain maps a model name
 * to a prioritized list of providers that can serve it.
 * API: /api/fallback/chains
 */

import { useState, useEffect, useCallback } from "react";
import { Button, Input } from "@/shared/components";
import { Rows, GroupHead } from "@/shared/components/easy";
import { useNotificationStore } from "@/store/notificationStore";
import { confirmDialog } from "@/shared/components/ConfirmDialog";
import { useTranslations } from "next-intl";

export default function FallbackChainsEditor() {
  const [chains, setChains] = useState({});
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newModel, setNewModel] = useState("");
  const [newProviders, setNewProviders] = useState("");
  const [saving, setSaving] = useState(false);
  const notify = useNotificationStore();
  const t = useTranslations("settings");
  const tc = useTranslations("common");

  const fetchChains = useCallback(async () => {
    try {
      const res = await fetch("/api/fallback/chains");
      if (res.ok) {
        const data = await res.json();
        setChains(data.chains || data || {});
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChains();
  }, [fetchChains]);

  const handleCreate = async () => {
    if (!newModel.trim() || !newProviders.trim()) {
      notify.warning(t("fillModelAndProviders"));
      return;
    }

    const providers = newProviders
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean)
      .map((provider, i) => ({ provider, priority: i + 1, enabled: true }));

    if (providers.length === 0) {
      notify.warning(t("addAtLeastOneProvider"));
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/fallback/chains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: newModel.trim(), chain: providers }),
      });
      if (res.ok) {
        notify.success(t("chainCreated", { model: newModel.trim() }));
        setNewModel("");
        setNewProviders("");
        setShowCreate(false);
        await fetchChains();
      } else {
        notify.error(t("failedCreateChain"));
      }
    } catch {
      notify.error(t("failedCreateChain"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (model) => {
    if (!(await confirmDialog({ message: t("deleteChainConfirm", { model }) }))) return;
    try {
      const res = await fetch("/api/fallback/chains", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model }),
      });
      if (res.ok) {
        notify.success(t("chainDeleted", { model }));
        await fetchChains();
      } else {
        notify.error(t("failedDeleteChain"));
      }
    } catch {
      notify.error(t("failedDeleteChain"));
    }
  };

  if (loading) {
    return (
      <section>
        <GroupHead title={t("fallbackChainsTitle")} />
        <Rows>
          <p data-easy="row" className="animate-pulse px-4 py-3 text-[12.5px] text-text-muted">
            {t("loadingFallbackChains")}
          </p>
        </Rows>
      </section>
    );
  }

  const chainEntries = Object.entries(chains);

  return (
    <section>
      <GroupHead title={t("fallbackChainsTitle")} />
      <Rows>
        <div data-easy="row" className="flex items-center gap-3 px-4 py-3">
          <p className="min-w-0 flex-1 text-[12.5px] leading-snug text-text-muted">
            {t("fallbackChainsDesc")}
          </p>
          <Button variant="primary" onClick={() => setShowCreate(!showCreate)}>
            {showCreate ? tc("cancel") : t("addChain")}
          </Button>
        </div>

        {showCreate && (
          <div data-easy="row" className="flex flex-col gap-3 px-4 py-3">
            <Input
              label={t("modelName")}
              placeholder={t("modelNamePlaceholder")}
              value={newModel}
              onChange={(e) => setNewModel(e.target.value)}
            />
            <Input
              label={t("providersCommaSeparated")}
              placeholder={t("providersCommaSeparatedPlaceholder")}
              value={newProviders}
              onChange={(e) => setNewProviders(e.target.value)}
            />
            <div>
              <Button variant="primary" onClick={handleCreate} loading={saving}>
                {t("createChain")}
              </Button>
            </div>
          </div>
        )}

        {chainEntries.length === 0 ? (
          <div data-easy="row" className="px-4 py-3">
            <p className="text-[13.5px] font-[550] text-text-main">{t("noFallbackChains")}</p>
            <p className="mt-0.5 text-[12.5px] leading-snug text-text-muted">
              {t("noFallbackChainsDesc")}
            </p>
          </div>
        ) : (
          chainEntries.map(([model, chain]) => (
            <div key={model} data-easy="row" className="flex items-center gap-2 py-2 ps-4 pe-1">
              <div className="min-w-0 flex-1">
                <span className="block break-all font-mono text-[13px] text-text-main">
                  {model}
                </span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(Array.isArray(chain) ? chain : []).map((entry, i) => (
                    <span
                      key={`${entry.provider}-${i}`}
                      className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                        i === 0
                          ? "border-primary/30 bg-primary/10 text-primary-text"
                          : "border-border bg-surface-2 text-text-main"
                      }`}
                    >
                      {i + 1}. {entry.provider}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(model)}
                className="easy-iconbtn inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-error"
                title={t("deleteChain")}
                aria-label={t("deleteChain")}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          ))
        )}
      </Rows>
    </section>
  );
}
