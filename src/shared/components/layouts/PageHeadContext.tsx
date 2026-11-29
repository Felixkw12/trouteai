"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type Override = { title?: string; intro?: string };

type PageHeadState = {
  override: Override;
  setOverride: (value: Override) => void;
  /** The place in the head where a page's one main button is drawn. */
  slot: HTMLElement | null;
  setSlot: (element: HTMLElement | null) => void;
};

const PageHeadContext = createContext<PageHeadState | null>(null);

export function PageHeadProvider({ children }: { children: ReactNode }) {
  const [override, setOverride] = useState<Override>({});
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const value = useMemo(() => ({ override, setOverride, slot, setSlot }), [override, slot]);
  return <PageHeadContext.Provider value={value}>{children}</PageHeadContext.Provider>;
}

export function usePageHeadState(): PageHeadState {
  const state = useContext(PageHeadContext);
  if (!state) throw new Error("PageHeadProvider is missing");
  return state;
}

/** For a page whose title is data (a provider, a combo): sets the head's title and/or intro. */
export function usePageHead({ title, intro }: { title?: string; intro?: string }) {
  const state = useContext(PageHeadContext);
  const setOverride = state?.setOverride;
  useEffect(() => {
    setOverride?.({ title, intro });
    return () => setOverride?.({});
  }, [setOverride, title, intro]);
}

/** A page's one main button (Add account, New combo, New key): drawn in the head, not in the page. */
export function PagePrimary({ children }: { children: ReactNode }) {
  const state = useContext(PageHeadContext);
  const slot = state?.slot ?? null;
  if (!slot) return null;
  return createPortal(
    <span data-easy="primary" className="contents">
      {children}
    </span>,
    slot
  );
}
