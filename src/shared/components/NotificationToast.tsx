"use client";

/**
 * NotificationToast — FASE-07 UX & Microinteractions
 *
 * Global toast notification component. Renders notifications from the
 * notificationStore as stacked toasts (top right on wide, above the bar on the phone).
 *
 * Usage: Add <NotificationToast /> to your root layout.
 */

import { useNotificationStore } from "@/store/notificationStore";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

const ICONS = {
  success: "check_circle",
  error: "error",
  warning: "warning",
  info: "info",
};

/**
 * Coerce a toast title/message to a string. `message`/`title` are typed as
 * `string`, but callers occasionally pass a raw API error body (an object) —
 * rendering that object directly throws React #31 ("Objects are not valid as a
 * React child") and freezes the whole page. This keeps the toast resilient no
 * matter what a caller hands it.
 */
export function toToastText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (typeof value === "object") {
    const message = (value as { message?: unknown }).message;
    if (typeof message === "string") return message;
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

// Each kind: icon colour, bar colour and the soft ground mixed into the surface.
const COLORS = {
  success: { icon: "text-success-text", bar: "bg-success", ground: "var(--color-success-soft)" },
  error: { icon: "text-error-text", bar: "bg-error", ground: "var(--color-error-soft)" },
  warning: { icon: "text-warning-text", bar: "bg-warning", ground: "var(--color-warning-soft)" },
  info: { icon: "text-info-text", bar: "bg-info", ground: "var(--color-info-soft)" },
};

function Toast({ notification, onDismiss }) {
  const t = useTranslations("common");
  const [isExiting, setIsExiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const remaining = useRef(notification.duration as number);
  const startedAt = useRef(0);

  const handleDismiss = useCallback(() => {
    setIsExiting(true);
    setTimeout(() => onDismiss(notification.id), 180);
  }, [onDismiss, notification.id]);

  // The toast runs its own timer so that hover and focus can pause it.
  useEffect(() => {
    if (!remaining.current || paused) return;
    startedAt.current = Date.now();
    const timer = setTimeout(handleDismiss, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(500, remaining.current - (Date.now() - startedAt.current));
    };
  }, [paused, handleDismiss]);

  const color = COLORS[notification.type] || COLORS.info;
  const isError = notification.type === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      onClick={notification.onClick}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`relative flex w-full items-start gap-3 overflow-hidden rounded-[12px] py-[11px] pe-3.5 ps-[18px] text-text-main shadow-[var(--shadow-2)] ${
        isExiting ? "anim-toast-out" : "anim-toast-in"
      }`}
      style={{
        background: `color-mix(in srgb, var(--color-surface) 45%, ${color.ground})`,
        cursor: notification.onClick ? "pointer" : "default",
      }}
    >
      <span className={`absolute inset-y-0 start-0 w-1 ${color.bar}`} aria-hidden="true" />
      <span
        className={`material-symbols-outlined mt-px shrink-0 text-[18px] ${color.icon}`}
        aria-hidden="true"
      >
        {ICONS[notification.type] || ICONS.info}
      </span>
      <div className="min-w-0 flex-1">
        {notification.title && (
          <div className="mb-0.5 text-[13px] font-semibold text-text-main">
            {toToastText(notification.title)}
          </div>
        )}
        <div className="break-words text-[13px] font-semibold leading-snug text-text-main">
          {toToastText(notification.message)}
        </div>
      </div>
      {notification.action && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            notification.action.run();
            handleDismiss();
          }}
          className="shrink-0 cursor-pointer rounded-control px-2.5 py-1 text-xs font-semibold text-primary-text transition-colors hover:bg-primary-soft"
        >
          {notification.action.label}
        </button>
      )}
      {notification.dismissible && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleDismiss();
          }}
          aria-label={t("dismissNotification")}
          className="-me-1 -mt-0.5 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-control text-text-muted transition-colors hover:bg-surface-2 hover:text-text-main"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            close
          </span>
        </button>
      )}
    </div>
  );
}

// Phone: above the bar, 12 px from each side. Wide: top right, 360 px.
export default function NotificationToast() {
  const { notifications, removeNotification } = useNotificationStore();

  if (notifications.length === 0) return null;

  return (
    <div
      aria-atomic="false"
      className="pointer-events-none fixed z-[9999] flex flex-col gap-2 inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] wide:inset-x-auto wide:bottom-auto wide:end-5 wide:top-[72px] wide:w-[360px]"
    >
      {notifications.map((n) => (
        <div key={n.id} className="pointer-events-auto">
          <Toast notification={n} onDismiss={removeNotification} />
        </div>
      ))}
    </div>
  );
}
