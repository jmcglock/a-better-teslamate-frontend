import PageHeader from "@/components/PageHeader";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import Pagination from "@/components/Pagination";
import StateBadge from "@/components/StateBadge";
import { listStates } from "@/lib/db/timeline";
import { safe } from "@/lib/db/pool";
import { formatDuration } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TimelinePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const rawPage = Number((await searchParams).page);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.trunc(rawPage) : 1;
  const res = await safe(listStates(page));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const { items, hasMore } = res.data;

  return (
    <div>
      <PageHeader title="Timeline" subtitle="Vehicle logger states (online / asleep / offline) from TeslaMate." />
      {items.length === 0 ? (
        <EmptyState title="No state history" detail="TeslaMate will log online / asleep / offline here." icon="◷" />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
          {items.map((s) => (
            <li key={s.id} className="list-row">
              <span className="w-40 font-[family-name:var(--font-mono)] text-xs text-ink-2">
                {new Date(s.startDate).toLocaleString("en-US", {
                  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
                })}
              </span>
              <StateBadge state={s.state} />
              <span className="min-w-0 flex-1 truncate text-sm text-ink-2">{s.carName}</span>
              <span className="text-sm text-ink-2">
                {s.durationMin === null ? "ongoing" : formatDuration(s.durationMin)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} hasMore={hasMore} label={null} hrefFor={(p) => `/timeline?page=${p}`} />
    </div>
  );
}
