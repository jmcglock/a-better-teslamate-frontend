import Chip from "@/components/Chip";
import DayList from "@/components/DayList";
import HistoryRow from "@/components/HistoryRow";
import StatCard from "@/components/StatCard";
import Link from "next/link";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import ExportCsvLink from "@/components/ExportCsvLink";
import FilterPills from "@/components/FilterPills";
import PageHeader from "@/components/PageHeader";
import Pagination from "@/components/Pagination";
import { groupByDay, sumOf } from "@/lib/dayGroups";
import { efficiencyNote, efficiencyTone } from "@/lib/tone";
import { getDriveTotals, getEfficiencyMedians, listDrives } from "@/lib/db/drives";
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
import { formatDistance, formatDriveCount, formatDuration, formatEfficiency, formatSpeed, shortPlace } from "@/lib/format";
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
    getEfficiencyMedians(),
  ]));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [{ items: drives, hasMore }, totals, settings, medians] = res.data;
  const unit = settings.unitOfLength;
  const filtered = carId !== null || range !== "all";
  const href = (nextPage: number) => historyHref("/drives", { car: carId, range, page: nextPage });
  const info = pageInfo(page, HISTORY_PAGE_SIZE, totals.count, drives.length);

  return (
    <div>
      <PageHeader
        title="Drives"
        titleAction={
          <>
            <ExportCsvLink path="/api/drives/export" car={carId} range={range} />
            <a
              href={historyHref("/api/export/all", { car: carId, range })}
              className="pressable whitespace-nowrap rounded-full border border-line px-3 py-1 text-sm text-ink-2 hover:text-ink"
            >
              Export all
            </a>
            <Link
              href="/drives/compare"
              className="pressable whitespace-nowrap rounded-full border border-line px-3 py-1 text-sm text-ink-2 hover:text-ink"
            >
              Compare
            </Link>
          </>
        }
      >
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
      </PageHeader>
      <section aria-label="Drive totals" className="stat-grid mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard tone="drive" icon="car" label="Drives" value={Math.round(totals.count).toLocaleString("en-US")} />
        <StatCard tone="drive" icon="route" label="Distance" value={formatDistance(totals.distanceKm, unit)} />
        <StatCard tone="drive" icon="clock" label="Driving time" value={formatDuration(totals.durationMin)} />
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
        <div className="space-y-5">
          <p className="text-xs text-ink-2">
            Efficiency color compares each drive with the car&apos;s 12-month median: green at or below, amber up to 20% above, red beyond that.
          </p>
          {groupByDay(drives, { page, hasMore }).map((group) => (
            <DayList
              key={group.day}
              day={group.day}
              summary={group.complete && `${formatDriveCount(group.items.length)} · ${formatDistance(sumOf(group.items, (d) => d.distanceKm), unit)}`}
            >
              {group.items.map((d) => {
                const median = d.carId === null ? null : medians[d.carId] ?? null;
                const note = efficiencyNote(d.efficiencyWhPerKm, median);
                return (
                  <HistoryRow
                    key={d.id}
                    href={`/drives/${d.id}`}
                    startDate={d.startDate}
                    title={`${shortPlace(d.startLabel)} → ${shortPlace(d.endLabel)}`}
                    value={formatDistance(d.distanceKm, unit)}
                    details={[
                      formatDuration(d.durationMin),
                      `max ${formatSpeed(d.speedMaxKmh, unit)}`,
                      cars.length > 1 ? d.carName : null,
                    ]}
                    chip={d.efficiencyWhPerKm !== null && (
                      <Chip tone={efficiencyTone(d.efficiencyWhPerKm, median)} title={note ?? undefined}>
                        {formatEfficiency(d.efficiencyWhPerKm, unit)}
                        {note && <span className="sr-only">, {note}</span>}
                      </Chip>
                    )}
                  />
                );
              })}
            </DayList>
          ))}
        </div>
      )}
      <Pagination page={page} hasMore={hasMore} label={pageRangeLabel(info, "drives")} hrefFor={href} />
    </div>
  );
}
