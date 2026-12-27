"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "./Icon";
import { activeHref, groups, sectionTone, vehicle } from "@/lib/nav";
import { toneVar, type Tone } from "@/lib/tone";

const bottomLinks: { href: string; label: string; icon: IconName }[] = [
  { href: vehicle.href, label: vehicle.label, icon: "car" },
  { href: "/drives", label: "Drives", icon: "route" },
  { href: "/charges", label: "Charges", icon: "bolt" },
  { href: "/stats", label: "Stats", icon: "chart" },
];

const pill = "pressable shrink-0 rounded-full px-3 py-1.5 text-sm";
const activePill =
  "bg-accent text-white shadow-[0_0_0_1px_color-mix(in_oklab,var(--accent)_40%,transparent)]";
/** Active items in a section: its color as text on its tint. */
const toneStyle = (tone: Tone) => ({ "--tone": toneVar(tone) }) as React.CSSProperties;
const idlePill = "text-ink-2 hover:bg-[color-mix(in_oklab,var(--ink)_8%,transparent)] hover:text-ink";

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path d="M2.5 4.5 6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Nav() {
  const pathname = usePathname();
  const current = activeHref(pathname);
  const currentTone = sectionTone(pathname);
  const [scrolled, setScrolled] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpenGroup(null);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!openGroup && !mobileOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
        setMobileOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenGroup(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [openGroup, mobileOpen]);

  const inBar = bottomLinks.some((l) => l.href === current);
  // The More button takes the section color when the current page is in a section but not in the bar.
  const moreTone = !inBar ? currentTone : null;

  return (
    <div ref={navRef} className="contents">
      <header
        className={`site-header sticky top-0 z-40 border-b border-line bg-[color-mix(in_oklab,var(--bg)_88%,transparent)] backdrop-blur-xl ${
          scrolled ? "is-scrolled" : ""
        }`}
      >
        <nav aria-label="Main" className="relative mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="pressable mr-3 flex shrink-0 items-center gap-2.5 leading-tight">
            <img src="/logo.png" alt="" width={32} height={32} className="brand-logo h-8 w-8 shrink-0" />
            <span className="flex flex-col">
              <span className="font-[family-name:var(--font-cond)] text-sm font-semibold tracking-[0.14em] text-ink">
                A BETTER TESLAMATE
              </span>
              <span className="text-[10px] uppercase tracking-[0.22em] text-ink-2">Dashboard</span>
            </span>
          </Link>

          <div className="ml-auto hidden items-center gap-1.5 md:flex">
            <Link
              href={vehicle.href}
              className={`${pill} ${current === vehicle.href ? activePill : idlePill}`}
              aria-current={current === vehicle.href ? "page" : undefined}
            >
              {vehicle.label}
            </Link>
            {groups.map((group) => {
              const groupActive = group.links.some((l) => l.href === current);
              const open = openGroup === group.label;
              return (
                <div key={group.label} className="relative">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-haspopup="menu"
                    onClick={() => setOpenGroup(open ? null : group.label)}
                    style={groupActive ? toneStyle(group.tone) : undefined}
                    className={`${pill} inline-flex items-center gap-1.5 ${groupActive ? "tone-tint font-medium" : idlePill}`}
                  >
                    {group.label}
                    <Chevron open={open} />
                  </button>
                  {open && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full z-50 mt-2 min-w-44 rounded-2xl border border-line bg-panel p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.35)]"
                    >
                      {group.links.map(({ href, label }) => {
                        const active = href === current;
                        return (
                          <Link
                            key={href}
                            href={href}
                            role="menuitem"
                            aria-current={active ? "page" : undefined}
                            style={active ? toneStyle(group.tone) : undefined}
                            className={`pressable block rounded-xl px-3 py-2 text-sm ${
                              active ? "tone-tint font-medium" : idlePill
                            }`}
                          >
                            {label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </nav>
      </header>

      {mobileOpen && (
        <div
          id="mobile-menu"
          className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 max-h-[calc(100dvh-8rem)] overflow-y-auto rounded-t-2xl border-t border-line bg-panel px-4 pb-5 pt-4 shadow-[0_-12px_32px_rgba(0,0,0,0.35)] md:hidden"
        >
          <div className="grid grid-cols-2 gap-x-3 gap-y-4">
            {groups.map((group) => (
              <div key={group.label}>
                <div className="px-3 pb-1 text-xs font-medium" style={{ color: toneVar(group.tone) }}>
                  {group.label}
                </div>
                {group.links.map(({ href, label }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={href === current ? "page" : undefined}
                    style={href === current ? toneStyle(group.tone) : undefined}
                    className={`pressable flex min-h-11 items-center rounded-xl px-3 text-sm ${
                      href === current ? "tone-tint font-medium" : idlePill
                    }`}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {bottomLinks.map(({ href, label, icon }) => {
          const on = href === current && !mobileOpen;
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileOpen(false)}
              aria-current={href === current ? "page" : undefined}
              className={`flex h-14 flex-col items-center justify-center gap-1 text-[11px] ${on ? "font-medium text-ink" : "text-ink-2"}`}
            >
              <span
                className={on && !currentTone ? "text-accent" : undefined}
                style={on && currentTone ? { color: toneVar(currentTone) } : undefined}
              ><Icon name={icon} className="h-5 w-5" /></span>
              {label}
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          onClick={() => setMobileOpen((v) => !v)}
          style={moreTone ? { color: toneVar(moreTone) } : undefined}
          className={`flex h-14 flex-col items-center justify-center gap-1 text-[11px] ${
            moreTone ? "font-medium" : mobileOpen || !inBar ? "font-medium text-ink" : "text-ink-2"
          }`}
        >
          <Icon name={mobileOpen ? "close" : "menu"} className="h-5 w-5" />
          {mobileOpen ? "Close" : "More"}
        </button>
      </nav>
    </div>
  );
}
