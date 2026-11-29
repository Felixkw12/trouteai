"use client";

import { useTranslations } from "next-intl";
import Fold from "./Fold";

/** A failure in the page: the words, ONE way out, and the raw text behind a Details fold. */
export default function ErrorBox({
  words,
  way,
  details,
  className = "",
}: {
  words: React.ReactNode;
  way?: { label: React.ReactNode; onClick: () => void };
  details?: string;
  className?: string;
}) {
  const t = useTranslations("easyShell");
  return (
    <div
      role="alert"
      className={`relative overflow-hidden rounded-[12px] bg-error-soft py-3 pe-4 ps-5 ${className}`}
    >
      <span className="absolute inset-y-0 start-0 w-1 bg-error" aria-hidden="true" />
      <div className="flex items-start gap-2.5">
        <span
          className="material-symbols-outlined mt-px shrink-0 text-[18px] text-error-text"
          aria-hidden="true"
        >
          error
        </span>
        <p className="min-w-0 flex-1 text-[13px] font-medium text-text-main">{words}</p>
      </div>
      {way && (
        <button
          type="button"
          onClick={way.onClick}
          className="btn-lift mt-2.5 inline-flex min-h-[var(--tap)] cursor-pointer items-center justify-center rounded-control border border-border-strong bg-surface px-3.5 text-xs font-semibold text-text-main hover:bg-surface-2"
        >
          {way.label}
        </button>
      )}
      {details && (
        <Fold title={t("details")} className="!mt-2.5 !shadow-none">
          <pre className="whitespace-pre-wrap break-words font-mono text-xs text-text-muted">
            {details}
          </pre>
        </Fold>
      )}
    </div>
  );
}
