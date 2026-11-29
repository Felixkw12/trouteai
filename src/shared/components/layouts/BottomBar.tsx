"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useNeedsStore } from "@/store/needsStore";
import { BAR_ITEMS, MORE_HREF, isMenuActive, isMoreActive } from "./pageModel";

/** The phone bar: five tabs and More, the page that lists every other page. Hidden while a sheet or her box is open and while the keyboard is up. */
export default function BottomBar() {
  const pathname = usePathname();
  const t = useTranslations("sidebar");
  const te = useTranslations("easyShell");
  const needs = useNeedsStore((state) => state.count);
  const [keyboard, setKeyboard] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setKeyboard(viewport.height < window.innerHeight * 0.8);
    viewport.addEventListener("resize", update);
    return () => viewport.removeEventListener("resize", update);
  }, []);

  if (keyboard) return null;
  return (
    <nav
      data-easy="bar"
      aria-label={te("mainMenu")}
      className="bottombar fixed inset-x-0 bottom-0 z-30 flex justify-center border-t border-border bg-[color-mix(in_srgb,var(--color-surface)_96%,transparent)] pb-[env(safe-area-inset-bottom)] backdrop-blur-[10px] wide:hidden"
    >
      {BAR_ITEMS.map((item) => {
        const active = isMenuActive(item.id, pathname);
        return (
          <Link
            key={item.id}
            href={item.href}
            prefetch={false}
            data-easy="tab"
            aria-current={active ? "page" : undefined}
          >
            <span className="relative">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {item.icon}
              </span>
              {item.id === "home" && needs > 0 && (
                <span className="nav-badge absolute -end-2.5 -top-1.5">{needs}</span>
              )}
            </span>
            <span>{t(item.i18nKey)}</span>
          </Link>
        );
      })}
      <Link
        href={MORE_HREF}
        prefetch={false}
        data-easy="tab"
        aria-current={isMoreActive(pathname) ? "page" : undefined}
      >
        <span className="relative">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            menu
          </span>
        </span>
        <span>{te("moreTab")}</span>
      </Link>
    </nav>
  );
}
