import type { CSSProperties, ReactNode } from "react";
import Icon, { type IconName } from "./Icon";
import { toneVar, type Tone } from "@/lib/tone";

export default function StatCard({
  label, value, detail, tone, icon,
}: {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  tone?: Tone;
  icon?: IconName;
}) {
  return (
    <div className="rounded-2xl border border-line bg-panel px-4 py-3">
      <div className="flex items-center gap-2">
        {icon && (
          <span
            className="tone-tint grid h-6 w-6 shrink-0 place-items-center rounded-lg"
            style={{ "--tone": tone ? toneVar(tone) : "var(--ink-2)" } as CSSProperties}
          >
            <Icon name={icon} className="h-3.5 w-3.5" />
          </span>
        )}
        <p className="min-w-0 text-xs text-ink-2">{label}</p>
      </div>
      <p className="mt-1.5 font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {detail && <p className="mt-0.5 text-xs text-ink-2">{detail}</p>}
    </div>
  );
}
