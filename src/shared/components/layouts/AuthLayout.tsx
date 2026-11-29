"use client";

import type { ReactNode } from "react";
import BrandMark from "./BrandMark";
import { APP_CONFIG } from "@/shared/constants/appConfig";

type AuthLayoutProps = {
  children: ReactNode;
};

// The sign-in pages: the grey page with two soft colour glows, one 370 px card, no menu, no assistant.
export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="auth-mesh relative flex min-h-dvh flex-col overflow-x-hidden selection:bg-primary/20">
      <main className="z-10 flex w-full flex-1 flex-col items-center px-4 pb-8 pt-[12vh] wide:justify-center wide:pt-8">
        <div className="w-full max-w-[370px] rounded-modal bg-surface p-6 shadow-[var(--shadow-2)] sm:p-8">
          <div className="mb-5 flex items-center gap-3">
            <BrandMark size={44} />
            <span className="text-[19px] font-bold tracking-[-0.01em] text-text-main">
              {APP_CONFIG.name}
            </span>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
