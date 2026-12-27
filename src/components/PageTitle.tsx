"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { sectionTone } from "@/lib/nav";
import { toneVar } from "@/lib/tone";

/** A page's h1, in the color of its menu section. */
export default function PageTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  const tone = sectionTone(usePathname());
  return (
    <h1
      className={`font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight ${className}`}
      style={tone ? { color: toneVar(tone) } : undefined}
    >
      {children}
    </h1>
  );
}
