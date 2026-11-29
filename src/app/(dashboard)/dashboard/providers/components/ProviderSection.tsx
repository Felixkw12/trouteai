import type { ReactNode } from "react";

interface ProviderSectionProps {
  title: string;
  /** Shown next to the title, for example how many models. */
  count?: number;
  /** A card around the content (Models) or a bare titled block (Options). */
  framed?: boolean;
  children: ReactNode;
  testId?: string;
}

/** A titled part of a page, always open: what the page is made of is shown, not folded away. */
export default function ProviderSection({
  title,
  count,
  framed = false,
  children,
  testId,
}: ProviderSectionProps) {
  return (
    <section
      className={framed ? "rounded-card border border-border bg-surface p-3" : undefined}
      data-testid={testId}
    >
      <h2 className="mb-3 text-base font-semibold text-text-main">
        {title}
        {count !== undefined && <span className="ms-1.5 text-text-muted">({count})</span>}
      </h2>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  );
}
