import Link from "next/link";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import ExportCsvLink from "@/components/ExportCsvLink";
import FilterPills from "@/components/FilterPills";
import Pagination from "@/components/Pagination";
import { getDriveTotals, listDrives } from "@/lib/db/drives";
import { listCarIdentities } from "@/lib/db/stats";
import { getSettings } from "@/lib/db/settings";
import { safe } from "@/lib/db/pool";
import {
  HISTORY_RANGES,
  historyHref,
  historyRangeMonths,
  parseCarId,
  parseHistoryRange,
} from "@/lib/db/range";
import { formatDistance, formatDriveCount, formatDuration, formatEfficiency, formatSpeed } from "@/lib/format";
import { HISTORY_PAGE_SIZE, pageInfo, pageRangeLabel } from "@/lib/pagination";

export const dynamic = "force-dynamic";

export default async function DrivesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; car?: string; range?: string }>;
}) {
  const sp = await searchParams;
  const rawPage = Number(sp.page);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.trunc(rawPage) : 1;
  const range = parseHistoryRange(sp.range);

  const carsRes = await safe(listCarIdentities());
  if (!carsRes.ok) return <DataUnavailable service="database" detail={carsRes.error} />;
  const cars = carsRes.data;
  const carId = parseCarId(sp.car, cars.map((car) => car.id));

  const months = historyRangeMonths(range);
  const res = await safe(Promise.all([
    listDrives(page, { carId, months, pageSize: HISTORY_PAGE_SIZE }),
    getDriveTotals({ carId, months }),
    getSettings(),
  ]));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [{ items: drives, hasMore }, totals, settings] = res.data;
  const filtered = carId !== null || range !== "all";
  const href = (nextPage: number) => historyHref("/drives", { car: carId, range, page: nextPage });
  const info = pageInfo(page, HISTORY_PAGE_SIZE, totals.count, drives.length);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">Drives</h1>
          <ExportCsvLink path="/api/drives/export" car={carId} range={range} />
          <a
            href={historyHref("/api/export/all", { car: carId, range })}
            className="pressable rounded-full border border-line px-3 py-1 text-sm text-ink-2 hover:text-ink"
          >
            Export all
          </a>
          <Link
            href="/drives/compare"
            className="pressable rounded-full border border-line px-3 py-1 text-sm text-ink-2 hover:text-ink"
          >
            Compare
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {cars.length > 1 && (
            <FilterPills
              options={[{ key: "all", label: "All cars" }, ...cars.map((car) => ({ key: String(car.id), label: car.name }))]}
              active={carId === null ? "all" : String(carId)}
              hrefFor={(key) => historyHref("/drives", { car: key === "all" ? null : Number(key), range })}
            />
          )}
          <FilterPills
            options={HISTORY_RANGES}
            active={range}
            hrefFor={(key) => historyHref("/drives", { car: carId, range: key })}
          />
        </div>
      </div>
      <section aria-label="Drive totals" className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-line bg-panel px-4 py-3 sm:grid-cols-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-ink-2">Drives</p>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-lg font-semibold">{formatDriveCount(totals.count)}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-ink-2">Distance</p>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-lg font-semibold">{formatDistance(totals.distanceKm, settings.unitOfLength)}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-ink-2">Driving time</p>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-lg font-semibold">{formatDuration(totals.durationMin)}</p>
        </div>
      </section>
      {info.pastEnd ? (
        <EmptyState
          title="No drives on this page"
          detail={info.totalPages > 0 ? `This view has ${info.totalPages} ${info.totalPages === 1 ? "page" : "pages"}.` : undefined}
          icon="→"
          action={{ href: href(1), label: "Back to newest" }}
        />
      ) : drives.length === 0 ? (
        <EmptyState
          title={filtered ? "No drives in this view" : "No drives on this page"}
          detail={filtered ? "Widen the range or pick another car." : "Take a trip and TeslaMate will log it here."}
          icon="→"
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
          {drives.map((d) => (
            <li key={d.id}>
              <Link href={`/drives/${d.id}`} className="list-row">
                <span className="w-40 font-[family-name:var(--font-mono)] text-xs text-ink-2">
                  {new Date(d.startDate).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}
                </span>
                {cars.length > 1 && <span className="text-xs text-ink-2">{d.carName}</span>}
                <span className="min-w-0 flex-1 truncate text-sm">{d.startLabel} → {d.endLabel}</span>
                <span className="text-sm">{formatDistance(d.distanceKm, settings.unitOfLength)}</span>
                <span className="text-sm text-ink-2">{formatDuration(d.durationMin)}</span>
                <span className="text-sm text-ink-2">{formatEfficiency(d.efficiencyWhPerKm, settings.unitOfLength)}</span>
                <span className="text-sm text-ink-2">max {formatSpeed(d.speedMaxKmh, settings.unitOfLength)}</span>
                <span className="list-row-chevron text-sm" aria-hidden>→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} hasMore={hasMore} label={pageRangeLabel(info, "drives")} hrefFor={href} />
    </div>
  );
}
