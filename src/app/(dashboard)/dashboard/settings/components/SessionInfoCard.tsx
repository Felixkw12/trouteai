"use client";

/**
 * Session Info Card — P-3
 *
 * Displays current session details and provides session management
 * controls (logout, clear sessions) within the Security settings tab.
 */

import { useState, useEffect } from "react";
import { Button } from "@/shared/components";
import { Rows, GroupHead, StatePill } from "@/shared/components/easy";
import { confirmDialog } from "@/shared/components/ConfirmDialog";
import { useTranslations } from "next-intl";

interface SessionInfo {
  authenticated: boolean;
  loginTime: string | null;
  sessionAge: string;
  ipAddress: string;
  userAgent: string;
}

export default function SessionInfoCard() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const t = useTranslations("settings");

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      // Build session info from client-side data
      const loginTime = sessionStorage.getItem("trouteai_login_time");
      const now = Date.now();

      let sessionAge = t("unknown");
      if (loginTime) {
        const elapsed = now - parseInt(loginTime, 10);
        const hours = Math.floor(elapsed / 3600000);
        const minutes = Math.floor((elapsed % 3600000) / 60000);
        sessionAge = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
      }

      let authenticated = false;
      try {
        const res = await fetch("/api/auth/status", {
          method: "GET",
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          authenticated = data.authenticated === true;
        }
      } catch {
        // Keep unauthenticated fallback on network errors.
      }

      if (cancelled) return;

      setSession({
        authenticated,
        loginTime: loginTime ? new Date(parseInt(loginTime, 10)).toLocaleString() : null,
        sessionAge,
        ipAddress: "—", // Server-side only
        userAgent: navigator.userAgent.split(" ").slice(-2).join(" ") || t("unknown"),
      });
      setLoading(false);
    }

    loadSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      sessionStorage.removeItem("trouteai_login_time");
      window.location.href = "/";
    } catch {
      window.location.href = "/";
    }
  };

  const handleClearStorage = async () => {
    if (await confirmDialog({ message: t("clearLocalDataConfirm") })) {
      localStorage.clear();
      sessionStorage.clear();
      window.location.reload();
    }
  };

  if (loading) {
    return (
      <section>
        <GroupHead title={t("session")} />
        <Rows>
          <div className="h-32 animate-pulse bg-surface-2" />
        </Rows>
      </section>
    );
  }

  const info = (label: string, value: React.ReactNode, mono = false) => (
    <div data-easy="row" className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
      <span className="text-[13.5px] font-[550] text-text-main">{label}</span>
      <span
        className={`min-w-0 break-words text-end text-[12.5px] text-text-muted ${mono ? "font-mono" : ""}`}
      >
        {value}
      </span>
    </div>
  );

  return (
    <section>
      <GroupHead title={t("session")} />
      <Rows>
        {info(
          t("status"),
          <StatePill kind={session?.authenticated ? "ok" : "warn"}>
            {session?.authenticated ? t("authenticated") : t("guest")}
          </StatePill>
        )}
        {session?.loginTime && info(t("loginTime"), session.loginTime, true)}
        {info(t("sessionAge"), session?.sessionAge, true)}
        {info(t("browser"), session?.userAgent, true)}
        <div data-easy="row" className="flex flex-wrap gap-3 px-4 py-3">
          <Button variant="secondary" onClick={handleClearStorage}>
            {t("clearLocalData")}
          </Button>
          {session?.authenticated && (
            <Button variant="danger" onClick={handleLogout}>
              {t("logout")}
            </Button>
          )}
        </div>
      </Rows>
    </section>
  );
}
