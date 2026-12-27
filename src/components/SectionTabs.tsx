"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import LinkPending from "./LinkPending";
import { sectionTone, tabsFor } from "@/lib/nav";
import { toneVar } from "@/lib/tone";

/** Tabs between pages that share one menu entry. Keeps the chosen car and range. */
export default function SectionTabs() {
  const pathname = usePathname();
  const params = useSearchParams();
  const tabs = tabsFor(pathname);
  const tone = sectionTone(pathname);
  if (!tabs) return null;
  const kept = new URLSearchParams();
  for (const key of ["car", "range"]) {
    const value = params.get(key);
    if (value) kept.set(key, value);
  }
  const query = kept.size > 0 ? `?${kept}` : "";
  return (
    <nav aria-label="Section" className="mb-5 flex gap-5 border-b border-line">
      {tabs.map((tab) => {
        const on = tab.href === pathname;
        return (
          <Link
            key={tab.href}
            href={`${tab.href}${query}`}
            aria-current={on ? "page" : undefined}
            className={`pressable relative -mb-px border-b-2 py-2.5 pr-3 text-sm font-medium ${
              on ? "text-ink" : "border-transparent text-ink-2 hover:text-ink"
            }`}
            style={on ? { borderColor: tone ? toneVar(tone) : "var(--accent)" } : undefined}
          >
            {tab.label}
            <LinkPending />
          </Link>
        );
      })}
    </nav>
  );
}
