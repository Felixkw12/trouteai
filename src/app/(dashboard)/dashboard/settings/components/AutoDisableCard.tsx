"use client";

import { useState, useEffect } from "react";
import { Button, Input } from "@/shared/components";
import { Rows, GroupHead, SwitchRow, FieldBlock } from "@/shared/components/easy";
import { useTranslations } from "next-intl";
import { useNotificationStore } from "@/store/notificationStore";

export default function AutoDisableCard() {
  const [data, setData] = useState({ enabled: false, threshold: 3 });
  const [draft, setDraft] = useState({ enabled: false, threshold: 3 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const notify = useNotificationStore();

  useEffect(() => {
    fetch("/api/settings/auto-disable-accounts")
      .then((res) => res.json())
      .then((json) => {
        setData(json);
        setDraft(json);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/auto-disable-accounts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error("Failed to save auto-disable config");
      const savedData = await res.json();
      setData(savedData);
      setDraft(savedData);
      notify.success(t("savedSuccessfully") || "Saved successfully");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Error saving");
    } finally {
      setSaving(false);
    }
  };

  const dirty = draft.enabled !== data.enabled || draft.threshold !== data.threshold;

  if (loading) return null;

  return (
    <section>
      <GroupHead title={t("autoDisableBannedAccounts")} />
      <Rows>
        <p data-easy="row" className="px-4 py-3 text-[12.5px] leading-snug text-text-muted">
          {t("autoDisableDescription")}
        </p>
        <SwitchRow
          title={t("autoDisableBannedAccounts")}
          checked={draft.enabled}
          onChange={(enabled) => setDraft((prev) => ({ ...prev, enabled }))}
        />
        <FieldBlock title={t("autoDisableThreshold")} sub={t("autoDisableThresholdDesc")}>
          <Input
            type="number"
            min="1"
            max="10"
            value={draft.threshold}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, threshold: parseInt(e.target.value) || 1 }))
            }
          />
        </FieldBlock>
        <div data-easy="row" className="flex flex-wrap items-center justify-end gap-2 px-4 py-3">
          {dirty && (
            <Button variant="secondary" onClick={() => setDraft(data)} disabled={saving}>
              {tc("cancel")}
            </Button>
          )}
          <Button variant="primary" icon="save" onClick={handleSave} disabled={!dirty || saving}>
            {tc("save")}
          </Button>
        </div>
      </Rows>
    </section>
  );
}
