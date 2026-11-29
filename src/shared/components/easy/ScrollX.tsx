"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

/** A wide table or row that scrolls sideways inside its own box: the edge that has more fades, so a cut
    column is never mistaken for the end. The page itself never scrolls sideways. */
export default function ScrollX({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState<string | undefined>(undefined);
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const start = el.scrollLeft > 4;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    const next = start && end ? "both" : start ? "start" : end ? "end" : undefined;
    setFade((f) => (f === next ? f : next));
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  });
  return (
    <div
      ref={ref}
      onScroll={measure}
      data-easy="scrollx"
      data-fade={fade}
      className={cn("max-w-full overflow-x-auto overscroll-x-contain", className)}
    >
      {children}
    </div>
  );
}
