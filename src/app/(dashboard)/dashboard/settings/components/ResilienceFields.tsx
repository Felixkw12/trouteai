"use client";

// Shared primitive form fields for the Resilience settings tab. Extracted out
// of ResilienceTab.tsx (DRY, keeps ResilienceTab.tsx under the frozen
// file-size cap) — no behavior change from the extraction itself.

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/shared/components";
import { FieldBlock, SwitchRow } from "@/shared/components/easy";

export function NumberField({
  label,
  value,
  suffix,
  min = 0,
  max,
  onChange,
}: {
  label: string;
  value: number;
  suffix?: string;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  return (
    <FieldBlock title={label}>
      <div className="flex items-center gap-2">
        <input
          type="number"
          aria-label={label}
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(event) => {
            if (event.target.value === "") return;
            const nextValue = Number(event.target.value);
            if (Number.isFinite(nextValue)) {
              // Clamp before propagating so out-of-range typed values can never
              // reach the Save handler — the HTML min/max/step attributes above
              // are advisory only and do not block onChange.
              const clamped = Math.max(min, Math.min(max ?? nextValue, nextValue));
              onChange(clamped);
            }
          }}
          className="min-h-[var(--tap)] w-full rounded-control border border-border-strong bg-surface px-3 text-[16px] text-text-main focus:border-primary focus:outline-none sm:text-sm"
        />
        {suffix ? <span className="text-xs text-text-muted">{suffix}</span> : null}
      </div>
    </FieldBlock>
  );
}

export function BooleanField({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return <SwitchRow title={label} sub={description} checked={checked} onChange={onChange} />;
}

/** The plain line at the top of a section. */
export function SectionIntro({ children }: { children: ReactNode }) {
  return (
    <p data-easy="row" className="px-4 py-3 text-[12.5px] leading-snug text-text-muted">
      {children}
    </p>
  );
}

/** The one Save at the end of a section: enabled only when something changed; Cancel (undo)
    appears with the first change. */
export function SaveRow({
  dirty,
  saving,
  onSave,
  onCancel,
}: {
  dirty: boolean;
  saving: boolean;
  onSave: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const tc = useTranslations("common");
  return (
    <div data-easy="row" className="flex flex-wrap items-center justify-end gap-2 px-4 py-3">
      {dirty && (
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          {tc("cancel")}
        </Button>
      )}
      <Button
        variant="primary"
        icon="save"
        onClick={async () => {
          try {
            await onSave();
          } catch {
            // The failure is already shown by the caller; the edits stay.
          }
        }}
        disabled={!dirty || saving}
      >
        {tc("save")}
      </Button>
    </div>
  );
}

export function isChanged(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) !== JSON.stringify(b);
}
