"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Button from "../Button";
import { ConfirmModal } from "../Modal";

/** Restart: one press, one confirmation; a failure is said in that confirmation, never in a browser alert.
    `row` draws it as a text button (the More page); the default is the icon of the sidebar foot. */
export default function RestartButton({ variant = "icon" }: { variant?: "icon" | "row" }) {
  const t = useTranslations("sidebar");
  const tc = useTranslations("common");
  const [showRestartModal, setShowRestartModal] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);
  const [isDisconnected, setIsDisconnected] = useState(false);
  const [restartError, setRestartError] = useState<string | null>(null);

  const handleRestart = async () => {
    setIsRestarting(true);
    setRestartError(null);
    try {
      const res = await fetch("/api/restart", { method: "POST" });
      if (!res.ok) {
        // Nothing would start the server again: say so in the dialog instead of "disconnected".
        const body = await res.json().catch(() => null);
        setIsRestarting(false);
        setRestartError(body?.error?.message || t("restartFailed", { status: res.status }));
        return;
      }
    } catch (e) {
      // Expected to fail as server restarts
    }
    setIsRestarting(false);
    setShowRestartModal(false);
    setIsDisconnected(true);
    setTimeout(() => globalThis.location.reload(), 3000);
  };

  return (
    <>
      {variant === "row" ? (
        <button
          type="button"
          onClick={() => setShowRestartModal(true)}
          className="btn-lift inline-flex min-h-[var(--tap)] cursor-pointer items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-text-main hover:bg-surface-2"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            restart_alt
          </span>
          {t("restart")}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowRestartModal(true)}
          title={t("restart")}
          aria-label={t("restart")}
          className="easy-iconbtn"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            restart_alt
          </span>
        </button>
      )}
      <ConfirmModal
        isOpen={showRestartModal}
        onClose={() => {
          setShowRestartModal(false);
          setRestartError(null);
        }}
        onConfirm={handleRestart}
        title={t("restart")}
        message={restartError ?? t("restartConfirm")}
        confirmText={t("restart")}
        cancelText={tc("cancel")}
        variant="warning"
        loading={isRestarting}
      />

      {isDisconnected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] px-4 backdrop-blur-[4px]">
          <div className="anim-rise-in w-full max-w-sm rounded-modal bg-surface p-8 text-center shadow-[var(--shadow-2)]">
            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-error/15 text-error">
              <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                power_off
              </span>
            </div>
            <h2 className="mb-2 text-xl font-semibold text-text-main">{t("serverDisconnected")}</h2>
            <p className="mb-6 text-sm text-text-muted">{t("serverDisconnectedMsg")}</p>
            <Button variant="secondary" onClick={() => globalThis.location.reload()}>
              {t("reloadPage")}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
