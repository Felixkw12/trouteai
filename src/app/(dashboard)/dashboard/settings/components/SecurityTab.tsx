"use client";

import { useState, useEffect, useRef } from "react";
import { Button, Input, Modal } from "@/shared/components";
import { Rows, GroupHead, SwitchRow, FieldBlock, Fold } from "@/shared/components/easy";
import { AI_PROVIDERS } from "@/shared/constants/providers";
import ProviderIcon from "@/shared/components/ProviderIcon";
import IPFilterSection from "./IPFilterSection";
import SessionInfoCard from "./SessionInfoCard";
import AuthzSection from "./AuthzSection";
import { useTranslations } from "next-intl";
import { useNotificationStore } from "@/store/notificationStore";

export default function SecurityTab() {
  const [settings, setSettings] = useState<any>({ requireLogin: false, hasPassword: false });
  const [loading, setLoading] = useState(true);
  const [passwords, setPasswords] = useState({ current: "", new: "", confirm: "" });
  const [passStatus, setPassStatus] = useState({ type: "", message: "" });
  const [passLoading, setPassLoading] = useState(false);

  const [requireLoginModalOpen, setRequireLoginModalOpen] = useState(false);
  const [pendingRequireLoginVal, setPendingRequireLoginVal] = useState<boolean | null>(null);
  const [requireLoginPassword, setRequireLoginPassword] = useState("");
  const [requireLoginError, setRequireLoginError] = useState("");
  const [requireLoginLoading, setRequireLoginLoading] = useState(false);
  const [newBannedKeyword, setNewBannedKeyword] = useState("");

  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const getSettingsLabel = (key: string, fallback: string) =>
    typeof t.has === "function" && t.has(key) ? t(key) : fallback;
  const notify = useNotificationStore();
  // Last corsOrigins value the server accepted, restored when a save fails.
  const savedCorsOrigins = useRef("");

  const genericError = () => t("errorOccurred", { fallback: "An error occurred" });
  const errorMessage = (data: any) => {
    const err = data?.error;
    if (typeof err === "string") return err;
    return err?.details?.[0]?.message || err?.message || genericError();
  };

  useEffect(() => {
    fetch("/api/settings")
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then((data) => {
        savedCorsOrigins.current = typeof data?.corsOrigins === "string" ? data.corsOrigins : "";
        setSettings(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load settings:", err);
        setLoading(false);
        notify.error(genericError());
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateRequireLogin = async (requireLogin: boolean) => {
    if (settings.hasPassword) {
      setPendingRequireLoginVal(requireLogin);
      setRequireLoginPassword("");
      setRequireLoginError("");
      setRequireLoginModalOpen(true);
      return;
    }

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requireLogin }),
      });
      if (res.ok) {
        setSettings((prev: any) => ({ ...prev, requireLogin }));
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(errorMessage(data));
      }
    } catch (err) {
      console.error("Failed to update require login:", err);
      notify.error(genericError());
    }
  };

  const confirmRequireLoginUpdate = async () => {
    if (pendingRequireLoginVal === null) return;
    setRequireLoginLoading(true);
    setRequireLoginError("");

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requireLogin: pendingRequireLoginVal,
          currentPassword: requireLoginPassword,
        }),
      });

      if (res.ok) {
        setSettings((prev: any) => ({ ...prev, requireLogin: pendingRequireLoginVal }));
        setRequireLoginModalOpen(false);
      } else {
        const data = await res.json();
        setRequireLoginError(
          data?.error?.message || t("errorOccurred", { fallback: "An error occurred" })
        );
      }
    } catch (err) {
      console.error("Failed to update require login:", err);
      setRequireLoginError(t("errorOccurred", { fallback: "An error occurred" }));
    } finally {
      setRequireLoginLoading(false);
    }
  };

  const updateSetting = async (key: string, value: any): Promise<boolean> => {
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: value }),
      });
      if (res.ok) {
        setSettings((prev) => ({ ...prev, [key]: value }));
        return true;
      }
      const data = await res.json().catch(() => ({}));
      notify.error(errorMessage(data));
    } catch (err) {
      console.error(`Failed to update ${key}:`, err);
      notify.error(genericError());
    }
    return false;
  };

  const saveCorsOrigins = async (raw: string) => {
    const value = raw.trim();
    if (await updateSetting("corsOrigins", value)) {
      savedCorsOrigins.current = value;
    } else {
      setSettings((prev) => ({ ...prev, corsOrigins: savedCorsOrigins.current }));
    }
  };

  const toggleBlockedProvider = (providerId: string) => {
    const current: string[] = settings.blockedProviders || [];
    const updated = current.includes(providerId)
      ? current.filter((p) => p !== providerId)
      : [...current, providerId];
    updateSetting("blockedProviders", updated);
  };

  const customBannedSignals: string[] = settings.customBannedSignals || [];

  const addBannedKeyword = async () => {
    const keyword = newBannedKeyword.trim().toLowerCase();
    if (!keyword || customBannedSignals.includes(keyword)) return;
    if (await updateSetting("customBannedSignals", [...customBannedSignals, keyword])) {
      setNewBannedKeyword("");
    }
  };

  const removeBannedKeyword = (index: number) => {
    const updated = customBannedSignals.filter((_, i) => i !== index);
    updateSetting("customBannedSignals", updated);
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwords.new !== passwords.confirm) {
      setPassStatus({ type: "error", message: t("passwordsNoMatch") });
      return;
    }

    setPassLoading(true);
    setPassStatus({ type: "", message: "" });

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwords.current,
          newPassword: passwords.new,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPassStatus({ type: "success", message: t("passwordUpdated") });
        setPasswords({ current: "", new: "", confirm: "" });
        setSettings((prev: any) => ({ ...prev, hasPassword: true }));
      } else {
        // The API returns either a string or { message, details[] }; never render an object.
        const err = data?.error;
        const msg = typeof err === "string" ? err : err?.details?.[0]?.message || err?.message;
        setPassStatus({ type: "error", message: msg || t("failedUpdatePassword") });
      }
    } catch {
      setPassStatus({ type: "error", message: t("errorOccurred") });
    } finally {
      setPassLoading(false);
    }
  };

  const blockedProviders: string[] = settings.blockedProviders || [];
  const providerName = (id: string) =>
    (Object.values(AI_PROVIDERS) as any[]).find((p) => p.id === id)?.name || id;

  return (
    <div className="flex flex-col">
      <section>
        <GroupHead title={t("passwordGroup")} />
        <Rows>
          <SwitchRow
            title={t("requireLogin")}
            sub={t("requireLoginDesc")}
            checked={settings.requireLogin === true}
            onChange={() => updateRequireLogin(!settings.requireLogin)}
            disabled={loading}
          />
          {settings.requireLogin === true && (
            <form
              onSubmit={handlePasswordChange}
              className="[&>*+*]:border-t [&>*+*]:border-border"
            >
              {settings.hasPassword && (
                <FieldBlock title={t("currentPassword")}>
                  <Input
                    type="password"
                    placeholder={t("enterCurrentPassword")}
                    value={passwords.current}
                    onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                    required
                  />
                </FieldBlock>
              )}
              <FieldBlock title={t("newPassword")}>
                <Input
                  type="password"
                  placeholder={t("enterNewPassword")}
                  value={passwords.new}
                  onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                  minLength={8}
                  required
                />
              </FieldBlock>
              <FieldBlock title={t("confirmPassword")}>
                <Input
                  type="password"
                  placeholder={t("confirmPasswordPlaceholder")}
                  value={passwords.confirm}
                  onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                  required
                />
              </FieldBlock>
              <div data-easy="row" className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Button type="submit" variant="primary" loading={passLoading}>
                  {settings.hasPassword ? t("updatePassword") : t("setPassword")}
                </Button>
                {passStatus.message && (
                  <p
                    className={`min-w-0 text-[12.5px] ${passStatus.type === "error" ? "text-error" : "text-success"}`}
                  >
                    {passStatus.message}
                  </p>
                )}
              </div>
            </form>
          )}
        </Rows>
      </section>

      <Modal
        isOpen={requireLoginModalOpen}
        onClose={() => !requireLoginLoading && setRequireLoginModalOpen(false)}
        title={t("currentPassword")}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-text-muted">
            {t("enterCurrentPassword", { fallback: "Enter your current password to continue" })}
          </p>
          <Input
            label={t("currentPassword")}
            type="password"
            placeholder={t("currentPassword")}
            value={requireLoginPassword}
            onChange={(e) => setRequireLoginPassword(e.target.value)}
            onKeyDown={(e) =>
              e.key === "Enter" && requireLoginPassword && confirmRequireLoginUpdate()
            }
            autoFocus
            disabled={requireLoginLoading}
          />
          {requireLoginError && <p className="text-sm text-error">{requireLoginError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              onClick={() => setRequireLoginModalOpen(false)}
              disabled={requireLoginLoading}
            >
              {tc("cancel")}
            </Button>
            <Button
              variant="primary"
              onClick={confirmRequireLoginUpdate}
              loading={requireLoginLoading}
              disabled={!requireLoginPassword}
            >
              {t("confirm", { fallback: "Confirm" })}
            </Button>
          </div>
        </div>
      </Modal>

      <section>
        <GroupHead title={t("signInGroup")} />
        <Rows>
          <div data-easy="row" className="px-4 py-3">
            <p className="text-[13.5px] font-[550] text-text-main">{t("authModelHeading")}</p>
            <ul className="mt-1 list-disc space-y-1 ps-5 text-[12.5px] leading-snug text-text-muted">
              <li>{t("authModelClient")}</li>
              <li>{t("authModelManagement")}</li>
              <li>{t("authModelPublic")}</li>
            </ul>
          </div>
          <SwitchRow
            title={t("bruteForceProtection")}
            sub={t("bruteForceProtectionDesc")}
            checked={settings.bruteForceProtection !== false}
            onChange={() =>
              updateSetting("bruteForceProtection", !(settings.bruteForceProtection !== false))
            }
            disabled={loading}
          />
        </Rows>
      </section>

      <IPFilterSection>
        <FieldBlock title={t("corsAllowedOrigins")} sub={t("corsAllowedOriginsDesc")}>
          <Input
            type="text"
            placeholder="https://app.example.com, https://admin.example.com"
            value={typeof settings.corsOrigins === "string" ? settings.corsOrigins : ""}
            onChange={(e) => setSettings((prev) => ({ ...prev, corsOrigins: e.target.value }))}
            onBlur={(e) => saveCorsOrigins(e.target.value)}
          />
        </FieldBlock>
      </IPFilterSection>

      <section>
        <GroupHead title={t("providersAndContentGroup")} />
        <Rows>
          <SwitchRow
            title={getSettingsLabel("enableCredentialRedaction", "Enable credential redaction")}
            sub={getSettingsLabel(
              "enableCredentialRedactionDesc",
              "Scrubs API keys, tokens, private keys, and JWTs from messages, tool calls, and responses."
            )}
            checked={settings.credentialRedactionEnabled === true}
            onChange={() =>
              updateSetting("credentialRedactionEnabled", !settings.credentialRedactionEnabled)
            }
            disabled={loading}
          />
          <FieldBlock
            title={getSettingsLabel("customBannedSignals", "Banned Keywords")}
            sub={getSettingsLabel(
              "customBannedSignalsDesc",
              "Additional keywords that trigger permanent account ban detection. Built-in keywords always apply."
            )}
          >
            <Input
              placeholder={getSettingsLabel(
                "customBannedSignalsPlaceholder",
                "e.g. api key revoked"
              )}
              value={newBannedKeyword}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setNewBannedKeyword(e.target.value)
              }
              onKeyDown={(e: React.KeyboardEvent) => {
                if (e.key === "Enter") addBannedKeyword();
              }}
            />
            <Button
              variant="secondary"
              className="mt-2.5"
              onClick={addBannedKeyword}
              disabled={!newBannedKeyword.trim()}
            >
              {getSettingsLabel("add", "Add")}
            </Button>
            {customBannedSignals.length > 0 ? (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {customBannedSignals.map((keyword, index) => (
                  <span
                    key={index}
                    className="inline-flex min-h-11 items-center gap-1 rounded-control border border-error/30 bg-error-soft ps-3 text-xs font-medium text-error-text"
                  >
                    {keyword}
                    <button
                      type="button"
                      onClick={() => removeBannedKeyword(index)}
                      aria-label={`${t("remove")} ${keyword}`}
                      className="easy-iconbtn inline-flex size-11 cursor-pointer items-center justify-center hover:opacity-70"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2.5 text-[12.5px] text-text-muted">
                {getSettingsLabel(
                  "noCustomBannedSignals",
                  "No custom keywords. Only built-in keywords are active."
                )}
              </p>
            )}
          </FieldBlock>
          <div data-easy="row" className="px-4 py-3">
            <p className="text-[13.5px] font-[550] text-text-main">{t("blockedProviders")}</p>
            <p className="mt-0.5 text-[12.5px] leading-snug text-text-muted">
              {t("blockedProvidersDesc")}
            </p>
            {blockedProviders.length > 0 && (
              <>
                <p className="mt-2 flex items-center gap-1 text-[12.5px] text-warning">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    warning
                  </span>
                  {t("providersBlocked", { count: blockedProviders.length })}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {blockedProviders.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleBlockedProvider(id)}
                      disabled={loading}
                      title={t("unblockProviderTitle", { provider: providerName(id) })}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-error/30 bg-error-soft px-3 text-xs font-medium text-error-text"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        block
                      </span>
                      {providerName(id)}
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        close
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </Rows>
        <Fold title={t("chooseProvidersToBlock")} count={blockedProviders.length || undefined}>
          <div className="flex flex-wrap gap-2">
            {Object.values(AI_PROVIDERS).map((provider: any) => {
              const isBlocked = blockedProviders.includes(provider.id);
              return (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => toggleBlockedProvider(provider.id)}
                  disabled={loading}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-control border px-3 text-xs font-medium transition-all ${
                    isBlocked
                      ? "border-error/30 bg-error-soft text-error-text"
                      : "border-transparent bg-surface-2 text-text-muted hover:bg-surface-2/70"
                  }`}
                  title={
                    isBlocked
                      ? t("unblockProviderTitle", { provider: provider.name })
                      : t("blockProviderTitle", { provider: provider.name })
                  }
                >
                  {isBlocked ? (
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      block
                    </span>
                  ) : (
                    <ProviderIcon
                      providerId={provider.id}
                      size={14}
                      className="shrink-0"
                      style={{ color: provider.color }}
                    />
                  )}
                  {provider.name}
                </button>
              );
            })}
          </div>
        </Fold>
      </section>

      <AuthzSection />
      <SessionInfoCard />
    </div>
  );
}
