"use client";

import { Suspense, useEffect, useInsertionEffect, useState } from "react";
import Sidebar from "../Sidebar";
import PageHead from "./PageHead";
import BottomBar from "./BottomBar";
import TiaSlot, { TiaSlotProvider } from "./TiaSlot";
import { PageHeadProvider } from "./PageHeadContext";
import NotificationToast from "../NotificationToast";
import MaintenanceBanner from "../MaintenanceBanner";
import PageTabs from "../PageTabs";
import CommandPalette from "../CommandPalette";
import NavigationProgress from "../NavigationProgress";
import { ConfirmDialogHost } from "../ConfirmDialog";
import {
  installDashboardCsrfFetch,
  prefetchDashboardCsrfToken,
} from "@/shared/utils/dashboardCsrf";
import { installBasePathFetch } from "@/shared/utils/basePathFetch";

const isE2EMode = process.env.NEXT_PUBLIC_TROUTEAI_E2E_MODE === "1";

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName ?? "")
  );
}

// The shell: the menu of ten (wide) or the bar of six (phone), the tab bar of a host page, one head, the page, the one slot of
// the assistant, toasts and confirmations. The page itself scrolls (the document), the head sticks.
export default function DashboardLayout({ children }) {
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  useInsertionEffect(() => {
    // basePath rewrite must wrap native fetch first so CSRF's originalFetch
    // chain (and bare `fetch("/api/...")` call sites) hit the subpath.
    const uninstallBasePathFetch = installBasePathFetch();
    const uninstallDashboardCsrfFetch = installDashboardCsrfFetch();
    void prefetchDashboardCsrfToken();
    return () => {
      uninstallDashboardCsrfFetch();
      uninstallBasePathFetch();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (e.key === "/" && !e.metaKey && !e.ctrlKey && !isTyping(e.target)) {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <PageHeadProvider>
      <TiaSlotProvider>
        <div className="flex min-h-dvh w-full bg-bg">
          <Suspense fallback={null}>
            <NavigationProgress />
          </Suspense>
          <Sidebar />
          <div className="min-w-0 flex-1">
            <PageHead onSearch={() => setCommandPaletteOpen(true)} />
            {!isE2EMode && <MaintenanceBanner />}
            <main id="main-content" data-easy="page">
              <Suspense fallback={null}>
                <PageTabs />
              </Suspense>
              {children}
            </main>
          </div>
          <BottomBar />
        </div>

        <TiaSlot />
        <NotificationToast />
        <ConfirmDialogHost />
        <CommandPalette isOpen={commandPaletteOpen} onClose={() => setCommandPaletteOpen(false)} />
      </TiaSlotProvider>
    </PageHeadProvider>
  );
}
