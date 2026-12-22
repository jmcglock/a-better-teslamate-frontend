import { groupByDay, sumOf } from "@/lib/dayGroups";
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
import { getChargeTotals, listCharges, listTopChargeLocations } from "@/lib/db/charges";
import { listCarIdentities } from "@/lib/db/stats";
import { safe } from "@/lib/db/pool";
import {
  HISTORY_RANGES,
  historyHref,
  historyRangeMonths,
  parseCarId,
  parseHistoryRange,
} from "@/lib/db/range";
import { formatCost, formatDuration, formatEnergy, formatPct, shortPlace } from "@/lib/format";
import { HISTORY_PAGE_SIZE, pageInfo, pageRangeLabel } from "@/lib/pagination";

export const dynamic = "force-dynamic";

export default async function ChargesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; car?: string; range?: string }>;
}) {
  const sp = await searchParams;
  const rawPage = Number(sp.page);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.trunc(rawPage) : 1;
  const range = parseHistoryRange(sp.range);
  const currency = process.env.CURRENCY ?? "$";

  const carsRes = await safe(listCarIdentities());
  if (!carsRes.ok) return <DataUnavailable service="database" detail={carsRes.error} />;
  const cars = carsRes.data;
  const carId = parseCarId(sp.car, cars.map((car) => car.id));

  const months = historyRangeMonths(range);
  const chargesPromise = listCharges(page, { carId, months, pageSize: HISTORY_PAGE_SIZE });
  const totalsPromise = getChargeTotals({ carId, months });
  const locationsPromise = listTopChargeLocations({ carId, months, limit: 8 });
  const res = await safe(chargesPromise);
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const { items: charges, hasMore } = res.data;
  const totalsRes = await safe(totalsPromise);
  if (!totalsRes.ok) return <DataUnavailable service="database" detail={totalsRes.error} />;
  const summary = totalsRes.data;
  const priced = summary.avgCostPerKwh !== null;
  const locationsRes = await safe(locationsPromise);
  const topLocations = locationsRes.ok ? locationsRes.data : [];
  const filtered = carId !== null || range !== "all";
  const href = (nextPage: number) => historyHref("/charges", { car: carId, range, page: nextPage });
  const info = pageInfo(page, HISTORY_PAGE_SIZE, summary.sessions, charges.length);

  return (
    <div>
      <PageHeader
        title="Charges"
        titleAction={
          <>
            <ExportCsvLink path="/api/charges/export" car={carId} range={range} />
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-4">
          {cars.length > 1 && (
            <FilterPills
              options={[{ key: "all", label: "All cars" }, ...cars.map((car) => ({ key: String(car.id), label: car.name }))]}
              active={carId === null ? "all" : String(carId)}
              hrefFor={(key) => historyHref("/charges", { car: key === "all" ? null : Number(key), range })}
            />
          )}
          <FilterPills
            options={HISTORY_RANGES}
            active={range}
            hrefFor={(key) => historyHref("/charges", { car: carId, range: key })}
          />
        </div>
      </PageHeader>
      {charges.length > 0 || info.pastEnd ? (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard tone="charge-ac" icon="bolt" label="Sessions" value={summary.sessions.toLocaleString("en-US")} />
          <StatCard tone="charge-ac" icon="battery" label="Energy" value={formatEnergy(summary.energyKwh)} />
          {priced && <StatCard tone="cost" icon="coin" label="Cost" value={formatCost(summary.cost, currency)} />}
          {priced && <StatCard tone="cost" icon="coin" label="Avg cost/kWh" value={formatCost(summary.avgCostPerKwh, currency)} />}
        </div>
      ) : null}
      {info.pastEnd ? (
        <EmptyState
          title="No charges on this page"
          detail={info.totalPages > 0 ? `This view has ${info.totalPages} ${info.totalPages === 1 ? "page" : "pages"}.` : undefined}
          icon="⚡"
          action={{ href: href(1), label: "Back to newest" }}
        />
      ) : charges.length === 0 ? (
        <EmptyState
          title={filtered ? "No charges in this view" : "No charging sessions"}
          detail={filtered ? "Widen the range or pick another car." : "Plug in and TeslaMate will record sessions here."}
          icon="⚡"
        />
      ) : (
        <div className="space-y-5">
          {groupByDay(charges, { page, hasMore }).map((group) => (
            <DayList
              key={group.day}
              day={group.day}
              summary={group.complete && `${group.items.length} ${group.items.length === 1 ? "session" : "sessions"} · ${formatEnergy(sumOf(group.items, (c) => c.energyAddedKwh))}`}
            >
              {group.items.map((c) => (
                <HistoryRow
                  key={c.id}
                  href={`/charges/${c.id}`}
                  startDate={c.startDate}
                  title={shortPlace(c.location)}
                  value={formatEnergy(c.energyAddedKwh)}
                  details={[
                    `${formatPct(c.socStart)} → ${formatPct(c.socEnd)}`,
                    formatDuration(c.durationMin),
                    c.cost !== null ? formatCost(c.cost, currency) : null,
                    cars.length > 1 ? c.carName : null,
                  ]}
                  chip={c.chargeKind && <Chip tone={c.chargeKind === "DC" ? "charge-dc" : "charge-ac"}>{c.chargeKind}</Chip>}
                />
              ))}
            </DayList>
          ))}
        </div>
      )}
      {topLocations.length > 0 ? (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-2">Top charging locations</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
            {topLocations.map((loc) => (
              <li key={loc.location} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1 truncate">{shortPlace(loc.location)}</span>
                <span className="text-ink-2">{loc.count} sessions</span>
                <span>{formatEnergy(loc.energyKwh)}</span>
                {priced && <span className="text-ink-2">{formatCost(loc.cost, currency)}</span>}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Pagination page={page} hasMore={hasMore} label={pageRangeLabel(info, "charges")} hrefFor={href} />
    </div>
  );
}
