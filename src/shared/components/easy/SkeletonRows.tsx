"use client";

/** The loading look of a page: n rows of 72 px with a tile and two bars. The head is never a skeleton. */
export default function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <div
      data-easy="skeleton"
      aria-hidden="true"
      className="overflow-hidden rounded-card bg-surface shadow-[var(--shadow-1)] [&>*+*]:border-t [&>*+*]:border-border"
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex h-[72px] items-center gap-3 px-4">
          <div className="animate-pulse size-[34px] shrink-0 rounded-control bg-bg-alt" />
          <div className="flex-1 space-y-2">
            <div className="animate-pulse h-2.5 w-2/5 rounded-[5px] bg-bg-alt" />
            <div className="animate-pulse h-2.5 w-[26%] rounded-[5px] bg-bg-alt" />
          </div>
        </div>
      ))}
    </div>
  );
}
