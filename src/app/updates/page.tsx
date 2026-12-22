import SectionTabs from "@/components/SectionTabs";
import PageHeader from "@/components/PageHeader";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import Pagination from "@/components/Pagination";
import { listCarIdentities } from "@/lib/db/stats";
import { listUpdates } from "@/lib/db/updates";
import { safe } from "@/lib/db/pool";
import { formatDuration } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function UpdatesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const rawPage = Number((await searchParams).page);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.trunc(rawPage) : 1;
  const [res, carsRes] = await Promise.all([safe(listUpdates(page)), safe(listCarIdentities())]);
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const { items, hasMore } = res.data;
  const showCar = !carsRes.ok || carsRes.data.length > 1;

  return (
    <div>
      <PageHeader title="Updates" subtitle="Software install history logged by TeslaMate." />
      <SectionTabs />
      {items.length === 0 ? (
        <EmptyState title="No software updates" detail="Install history from TeslaMate will show up here." icon="↑" />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
          {items.map((u) => (
            <li key={u.id} className="list-row">
              <span className="w-36 shrink-0 font-[family-name:var(--font-mono)] text-xs text-ink-2">
                {new Date(u.startDate).toLocaleString("en-US", {
                  month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
                })}
              </span>
              <span className="shrink-0 grow font-[family-name:var(--font-cond)] text-sm font-semibold tracking-tight">
                {u.version}
              </span>
              {showCar && <span className="text-sm text-ink-2">{u.carName}</span>}
              <span className="text-sm text-ink-2">
                {u.durationMin === null ? "in progress" : formatDuration(u.durationMin)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} hasMore={hasMore} label={null} hrefFor={(p) => `/updates?page=${p}`} />
    </div>
  );
}
