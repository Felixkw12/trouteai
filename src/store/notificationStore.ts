"use client";

/**
 * Notification Store — FASE-07 UX & Microinteractions
 *
 * Zustand-based global notification system for the dashboard.
 * Replaces ad-hoc feedback patterns with a centralized toast system.
 *
 * @module store/notificationStore
 */

import { create } from "zustand";

let idCounter = 0;

type NotificationType = "success" | "error" | "warning" | "info";

export interface NotificationAction {
  label: string;
  run: () => void;
}

/** The second argument of success/info/warning/error: a title (old calls) or options. */
export type NotifyOptions = { title?: string; action?: NotificationAction; duration?: number };

interface Notification {
  id: number;
  type: NotificationType;
  message: string;
  title?: string | null;
  /** Milliseconds on screen; 0 stays until closed. The toast itself runs the timer so that
      hover and focus can pause it. */
  duration: number;
  dismissible: boolean;
  createdAt: number;
  action?: NotificationAction;
  onClick?: () => void;
}

interface NotificationStore {
  notifications: Notification[];
  addNotification: (notification: {
    type?: NotificationType;
    message: string;
    title?: string;
    duration?: number;
    dismissible?: boolean;
    action?: NotificationAction;
    onClick?: () => void;
  }) => number;
  removeNotification: (id: number) => void;
  clearAll: () => void;
  success: (message: string, options?: string | NotifyOptions) => number;
  error: (message: string, options?: string | NotifyOptions) => number;
  warning: (message: string, options?: string | NotifyOptions) => number;
  info: (message: string, options?: string | NotifyOptions) => number;
}

const MAX_TOASTS = 3;

// Success and info 3.5 s (8 s with an action such as Undo), warning 8 s, error until closed.
function defaultDuration(type: NotificationType, hasAction: boolean): number {
  if (type === "error") return 0;
  if (type === "warning") return 8000;
  return hasAction ? 8000 : 3500;
}

function normalize(options?: string | NotifyOptions): NotifyOptions {
  return typeof options === "string" ? { title: options } : (options ?? {});
}

export const useNotificationStore = create<NotificationStore>((set, get) => ({
  notifications: [],

  addNotification: (notification) => {
    const id = ++idCounter;
    const type = notification.type || "info";
    const entry: Notification = {
      id,
      type,
      message: notification.message,
      title: notification.title || null,
      duration: notification.duration ?? defaultDuration(type, Boolean(notification.action)),
      dismissible: notification.dismissible ?? true,
      createdAt: Date.now(),
      action: notification.action,
      onClick: notification.onClick,
    };

    // At most 3 on screen: the oldest goes first.
    set((s) => ({
      notifications: [...s.notifications, entry].slice(-MAX_TOASTS),
    }));

    return id;
  },

  removeNotification: (id) => {
    set((s) => ({
      notifications: s.notifications.filter((n) => n.id !== id),
    }));
  },

  clearAll: () => set({ notifications: [] }),

  // ─── Convenience Methods ─────────────────

  success: (message, options) =>
    get().addNotification({ type: "success", message, ...normalize(options) }),

  error: (message, options) =>
    get().addNotification({ type: "error", message, ...normalize(options) }),

  warning: (message, options) =>
    get().addNotification({ type: "warning", message, ...normalize(options) }),

  info: (message, options) =>
    get().addNotification({ type: "info", message, ...normalize(options) }),
}));
