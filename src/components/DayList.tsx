import type { ReactNode } from "react";
import { dayLabel } from "@/lib/dayGroups";

/** One day of history: a heading with the day's totals over a panel of rows. */
export default function DayList({ day, summary, children }: { day: string; summary: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-sm font-semibold">{dayLabel(day)}</h2>
        {summary && <p className="text-xs tabular-nums text-ink-2">{summary}</p>}
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">{children}</ul>
    </section>
  );
}
