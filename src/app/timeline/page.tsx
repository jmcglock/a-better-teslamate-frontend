import PageHeader from "@/components/PageHeader";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import Pagination from "@/components/Pagination";
import StateBadge from "@/components/StateBadge";
import { listCarIdentities } from "@/lib/db/stats";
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
  const [res, carsRes] = await Promise.all([safe(listStates(page)), safe(listCarIdentities())]);
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const { items, hasMore } = res.data;
  const showCar = !carsRes.ok || carsRes.data.length > 1;

  return (
    <div>
      <PageHeader title="Timeline" subtitle="Vehicle logger states (online / asleep / offline) from TeslaMate." />
      {items.length === 0 ? (
        <EmptyState title="No state history" detail="TeslaMate will log online / asleep / offline here." icon="◷" />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
          {items.map((s) => (
            <li key={s.id} className="list-row">
              <span className="w-28 shrink-0 font-[family-name:var(--font-mono)] text-xs text-ink-2">
                {new Date(s.startDate).toLocaleString("en-US", {
                  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
                })}
              </span>
              <StateBadge state={s.state} />
              {showCar && <span className="min-w-0 truncate text-sm text-ink-2">{s.carName}</span>}
              <span className="ml-auto text-sm text-ink-2">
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
