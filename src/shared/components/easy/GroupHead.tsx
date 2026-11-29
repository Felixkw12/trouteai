"use client";

/** A group label above a list of rows. Draws nothing when its count is 0. */
export default function GroupHead({
  title,
  count,
  id,
}: {
  title: React.ReactNode;
  count?: number;
  /** Names the group for the guard (data-group), for example needs. */
  id?: string;
}) {
  if (count === 0) return null;
  return (
    <h2
      data-easy="group"
      data-group={id}
      data-count={count}
      className="mx-0.5 mb-2.5 mt-[22px] flex items-center gap-2 text-xs font-[650] uppercase tracking-[0.06em] text-text-muted"
    >
      {title}
      {count != null && (
        <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-surface-2 px-1.5 text-[11px] font-bold normal-case tracking-normal">
          {count}
        </span>
      )}
    </h2>
  );
}
