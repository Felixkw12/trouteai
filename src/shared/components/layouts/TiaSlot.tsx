"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import TiaPanel, { tiaEnabled } from "@/shared/components/tia/TiaPanel";

/** The one slot of the assistant. Off, nothing is drawn: no lane on the right, no row on Home. */
export type TiaSlotState = {
  enabled: boolean;
  open: boolean;
  setOpen: (value: boolean) => void;
  waiting: number;
  setWaiting: (count: number) => void;
  /** Opens her box; with a card id, at that card. */
  openAt: (cardId?: string) => void;
  cardId?: string;
};

const NOOP_STATE: TiaSlotState = {
  enabled: false,
  open: false,
  setOpen: () => {},
  waiting: 0,
  setWaiting: () => {},
  openAt: () => {},
};

const TiaSlotContext = createContext<TiaSlotState>(NOOP_STATE);

export function useTiaSlot(): TiaSlotState {
  return useContext(TiaSlotContext);
}

export function TiaSlotProvider({ children }: { children: ReactNode }) {
  const [enabled] = useState(() => tiaEnabled());
  const [open, setOpenState] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [cardId, setCardId] = useState<string | undefined>();

  const setOpen = useCallback((value: boolean) => setOpenState(value), []);
  const openAt = useCallback((id?: string) => {
    setCardId(id);
    setOpenState(true);
  }, []);

  // Room for the round button, so it never covers a row's button; and the bar hides under her box.
  useEffect(() => {
    document.body.classList.toggle("tia-fab", enabled);
    document.body.classList.toggle("tia-open", enabled && open);
    return () => {
      document.body.classList.remove("tia-fab", "tia-open");
    };
  }, [enabled, open]);

  const value = useMemo<TiaSlotState>(
    () => ({ enabled, open, setOpen, waiting, setWaiting, openAt, cardId }),
    [enabled, open, setOpen, waiting, openAt, cardId]
  );
  return <TiaSlotContext.Provider value={value}>{children}</TiaSlotContext.Provider>;
}

/** The round launcher (wide) and her box (a full-screen sheet on the phone). */
export default function TiaSlot() {
  const { enabled, open, setOpen, waiting } = useTiaSlot();
  const t = useTranslations("easyShell");

  useEffect(() => {
    if (!enabled || !open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [enabled, open, setOpen]);

  if (!enabled) return null;

  return (
    <>
      <button
        type="button"
        data-easy="tia-launch"
        aria-label={t("askTia")}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="tia-launch fixed bottom-6 end-6 z-[60] hidden size-[52px] cursor-pointer items-center justify-center rounded-full bg-primary text-on-primary shadow-[0_6px_16px_color-mix(in_srgb,var(--color-primary)_32%,transparent),var(--shadow-2)] wide:flex"
      >
        <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
          auto_awesome
        </span>
        {waiting > 0 && (
          <span className="absolute end-0 top-0 size-2.5 rounded-full bg-warning" aria-hidden="true" />
        )}
      </button>
      {open && (
        <section
          role="dialog"
          aria-label={t("tia")}
          className="fixed inset-0 z-[70] flex flex-col bg-surface pt-[env(safe-area-inset-top)] wide:inset-auto wide:bottom-[88px] wide:end-6 wide:h-[min(620px,calc(100dvh-120px))] wide:w-[400px] wide:rounded-modal wide:pt-0 wide:shadow-[var(--shadow-2)]"
        >
          <div className="flex min-h-[54px] items-center justify-between gap-2 border-b border-border px-4">
            <span className="text-[15px] font-[650] text-text-main">{t("tia")}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("close")}
              className="easy-iconbtn"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <TiaPanel />
          </div>
        </section>
      )}
    </>
  );
}
