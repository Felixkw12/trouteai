"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { copyToClipboard } from "@/shared/utils/clipboard";

/** A value to copy: the label above, the value in a mono box that wraps anywhere, a Copy button
    that says Copied for 1.5 s. */
export default function CopyField({
  label,
  value,
  className = "",
}: {
  label?: React.ReactNode;
  value: string;
  className?: string;
}) {
  const t = useTranslations("easyShell");
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const copy = async () => {
    if (await copyToClipboard(value)) {
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && <span className="text-[12.5px] font-semibold text-text-muted">{label}</span>}
      <div className="flex items-stretch gap-2">
        <code
          data-easy="copyvalue"
          className="min-w-0 flex-1 rounded-control border border-border-strong bg-bg-alt px-3 py-2 font-mono text-[12.5px] text-text-main [overflow-wrap:anywhere]"
        >
          {value}
        </code>
        <button
          type="button"
          onClick={copy}
          className="btn-lift inline-flex min-h-[var(--tap)] shrink-0 cursor-pointer items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-xs font-semibold text-text-main hover:bg-surface-2"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            {copied ? "check" : "content_copy"}
          </span>
          {copied ? t("copied") : t("copy")}
        </button>
      </div>
    </div>
  );
}
