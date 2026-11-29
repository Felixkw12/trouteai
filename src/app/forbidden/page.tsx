"use client";

import { useTranslations } from "next-intl";

/**
 * 403 Forbidden Page — Phase 8.1
 *
 * Displayed when access is denied due to:
 * - Invalid API key
 * - IP not in allowlist
 * - Rate limit exceeded
 */

import Link from "next/link";

export default function ForbiddenPage() {
  const t = useTranslations("auth");
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-bg text-text-main text-center">
      <div className="mb-2 text-[96px] font-extrabold leading-none text-primary-text">403</div>
      <h1 className="text-2xl font-semibold mb-2">{t("accessDenied")}</h1>
      <p className="text-[15px] text-text-muted max-w-[400px] leading-relaxed mb-8">
        {t("accessDeniedDescription")}
      </p>
      <Link
        href="/home"
        className="btn-lift btn-lift-primary inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-6 text-[13px] font-semibold text-on-primary no-underline hover:bg-primary-hover"
      >
        {t("goToDashboard")}
      </Link>
    </div>
  );
}
