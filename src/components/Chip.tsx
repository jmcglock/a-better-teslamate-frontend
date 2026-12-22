import type { CSSProperties, ReactNode } from "react";
import { toneVar, type Tone } from "@/lib/tone";

export default function Chip({ tone, title, children }: { tone: Tone | null; title?: string; children: ReactNode }) {
  return (
    <span
      title={title}
      className="tone-tint inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium tabular-nums"
      style={{ "--tone": tone ? toneVar(tone) : "var(--ink-2)" } as CSSProperties}
    >
      {children}
    </span>
  );
}
