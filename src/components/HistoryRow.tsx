import Link from "next/link";
import type { ReactNode } from "react";

/** Two-line history row: time, title and main figure on top, details and a chip below. */
export default function HistoryRow({
  href, startDate, title, value, details, chip,
}: {
  href: string;
  startDate: string;
  title: ReactNode;
  value: ReactNode;
  details: (string | null)[];
  chip?: ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="history-row flex gap-3 px-4 py-3">
        <span className="w-10 shrink-0 pt-0.5 font-[family-name:var(--font-mono)] text-xs text-ink-2">
          {new Date(startDate).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="line-clamp-2 min-w-0 text-sm font-medium">{title}</span>
            <span className="shrink-0 text-sm font-semibold tabular-nums">{value}</span>
          </span>
          <span className="mt-1 flex items-center justify-between gap-3">
            <span className="min-w-0 text-xs tabular-nums text-ink-2">{details.filter(Boolean).join(" · ")}</span>
            {chip}
          </span>
        </span>
      </Link>
    </li>
  );
}
