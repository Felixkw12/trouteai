"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Rows, GroupHead, SwitchRow, FieldBlock } from "@/shared/components/easy";
import { VISION_BRIDGE_DEFAULTS } from "@/shared/constants/visionBridgeDefaults";

type SettingsState = {
  visionBridgeEnabled: boolean;
  visionBridgeModel: string;
  visionBridgePrompt: string;
  visionBridgeTimeout: number;
  visionBridgeMaxImages: number;
};

export default function VisionBridgeSettingsTab() {
  const t = useTranslations("settings");
  const [settings, setSettings] = useState<SettingsState>({
    visionBridgeEnabled: VISION_BRIDGE_DEFAULTS.enabled,
    visionBridgeModel: VISION_BRIDGE_DEFAULTS.model,
    visionBridgePrompt: VISION_BRIDGE_DEFAULTS.prompt,
    visionBridgeTimeout: VISION_BRIDGE_DEFAULTS.timeoutMs,
    visionBridgeMaxImages: VISION_BRIDGE_DEFAULTS.maxImagesPerRequest,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setSettings({
          visionBridgeEnabled: data.visionBridgeEnabled ?? VISION_BRIDGE_DEFAULTS.enabled,
          visionBridgeModel: data.visionBridgeModel ?? VISION_BRIDGE_DEFAULTS.model,
          visionBridgePrompt: data.visionBridgePrompt ?? VISION_BRIDGE_DEFAULTS.prompt,
          visionBridgeTimeout: data.visionBridgeTimeout ?? VISION_BRIDGE_DEFAULTS.timeoutMs,
          visionBridgeMaxImages:
            data.visionBridgeMaxImages ?? VISION_BRIDGE_DEFAULTS.maxImagesPerRequest,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const updateSetting = async (patch: Partial<SettingsState>) => {
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        setSettings((prev) => ({ ...prev, ...patch }));
      }
    } catch (error) {
      console.error("Failed to update Vision Bridge settings:", error);
    }
  };

  const input = "min-h-11 w-full rounded-control border border-border bg-surface px-3 text-sm";
  return (
    <section>
      <GroupHead title={t("visionBridge")} />
      <Rows>
        <SwitchRow
          title={t("visionBridgeEnabledLabel")}
          sub={t("visionBridgeDesc")}
          checked={settings.visionBridgeEnabled}
          onChange={(checked) => updateSetting({ visionBridgeEnabled: checked })}
          disabled={loading}
        />
        <FieldBlock title={t("visionBridgeModel")} sub={t("visionBridgeModelHint")}>
          <input
            type="text"
            value={settings.visionBridgeModel}
            onChange={(e) => setSettings((prev) => ({ ...prev, visionBridgeModel: e.target.value }))}
            onBlur={() => updateSetting({ visionBridgeModel: settings.visionBridgeModel.trim() })}
            className={input}
            placeholder={t("visionBridgeModelPlaceholder")}
          />
        </FieldBlock>
        <FieldBlock title={t("visionBridgePrompt")} sub={t("visionBridgePromptHint")}>
          <textarea
            value={settings.visionBridgePrompt}
            onChange={(e) => setSettings((prev) => ({ ...prev, visionBridgePrompt: e.target.value }))}
            onBlur={() => updateSetting({ visionBridgePrompt: settings.visionBridgePrompt.trim() })}
            className="min-h-[100px] w-full rounded-control border border-border bg-surface px-3 py-2 text-sm"
            placeholder={t("visionBridgePromptPlaceholder")}
          />
        </FieldBlock>
        <FieldBlock title={t("visionBridgeTimeoutMs")}>
          <input
            type="number"
            min={1000}
            max={300000}
            value={settings.visionBridgeTimeout}
            onChange={(e) =>
              setSettings((prev) => ({
                ...prev,
                visionBridgeTimeout: Number.parseInt(e.target.value, 10) || 0,
              }))
            }
            onBlur={() =>
              updateSetting({
                visionBridgeTimeout: Math.min(
                  300000,
                  Math.max(1000, settings.visionBridgeTimeout || VISION_BRIDGE_DEFAULTS.timeoutMs)
                ),
              })
            }
            className={input}
          />
        </FieldBlock>
        <FieldBlock title={t("visionBridgeMaxImagesPerRequest")}>
          <input
            type="number"
            min={1}
            max={20}
            value={settings.visionBridgeMaxImages}
            onChange={(e) =>
              setSettings((prev) => ({
                ...prev,
                visionBridgeMaxImages: Number.parseInt(e.target.value, 10) || 0,
              }))
            }
            onBlur={() =>
              updateSetting({
                visionBridgeMaxImages: Math.min(
                  20,
                  Math.max(
                    1,
                    settings.visionBridgeMaxImages || VISION_BRIDGE_DEFAULTS.maxImagesPerRequest
                  )
                ),
              })
            }
            className={input}
          />
        </FieldBlock>
      </Rows>
    </section>
  );
}
