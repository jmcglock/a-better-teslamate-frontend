import StatCard from "@/components/StatCard";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import FilterPills from "@/components/FilterPills";
import PageHeader from "@/components/PageHeader";
import BarPanel from "@/components/charts/BarPanel";
import { getChargingPerformanceInsights } from "@/lib/db/chargingPerformance";
import { listCarIdentities } from "@/lib/db/stats";
import { getSettings } from "@/lib/db/settings";
import { safe } from "@/lib/db/pool";
import {
  HISTORY_RANGES,
  historyHref,
  historyRangeMonths,
  selectCar,
  parseHistoryRange,
} from "@/lib/db/range";
import { formatCost, formatEnergy, shortPlace } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ChargeLabPage({
  searchParams,
}: {
  searchParams: Promise<{ car?: string; range?: string }>;
}) {
  const sp = await searchParams;
  const currency = process.env.CURRENCY ?? "$";

  const carsRes = await safe(listCarIdentities());
  if (!carsRes.ok) return <DataUnavailable service="database" detail={carsRes.error} />;
  const cars = carsRes.data;
  if (cars.length === 0) return <EmptyState title="No cars found" detail="Sign in to TeslaMate first." />;

  const range = parseHistoryRange(sp.range);
  const car = selectCar(cars, sp.car);
  const months = historyRangeMonths(range);

  const res = await safe(Promise.all([getChargingPerformanceInsights(car.id, months), getSettings()]));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [insights, settings] = res.data;
  if (!settings) return <DataUnavailable service="database" detail="No settings" />;

  const hasData = insights.summary.sessions > 0;
  const taperData = insights.socBins.map((b) => ({ label: `${b.binStart}%`, v: b.avgPowerKw ?? 0 }));

  return (
    <div>
      <PageHeader title="Charging performance lab" subtitle="DC taper, time-to-80%, site scorecard, and charging losses.">
        <div className="flex flex-wrap items-center gap-4">
          {cars.length > 1 && (
            <FilterPills
              options={cars.map((c) => ({ key: String(c.id), label: c.name }))}
              active={String(car.id)}
              hrefFor={(id) => historyHref("/charge-lab", { car: Number(id), range })}
            />
          )}
          <FilterPills
            options={HISTORY_RANGES}
            active={range}
            hrefFor={(key) => historyHref("/charge-lab", { car: cars.length > 1 ? car.id : null, range: key })}
          />
        </div>
      </PageHeader>

      {!hasData ? (
        <EmptyState title="No charging sessions" detail="Plug in and TeslaMate will record sessions here." icon="⚡" />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              tone="charge-ac" icon="bolt" label="Sessions"
              value={insights.summary.sessions}
              detail={<>{insights.summary.dcSessions} DC fast</>}
            />
            <StatCard
              tone="charge-dc" icon="gauge" label="Avg peak power"
              value={insights.summary.avgPeakPowerKw === null ? "–" : `${insights.summary.avgPeakPowerKw} kW`}
            />
            <StatCard
              tone="charge-dc" icon="clock" label="Median time to 80%"
              value={insights.summary.medianTimeTo80Min === null ? "–" : `${insights.summary.medianTimeTo80Min} min`}
            />
            <StatCard
              tone="warn" icon="bolt" label="Charging losses"
              value={insights.summary.lossPct === null ? "–" : `${insights.summary.lossPct}%`}
            />
          </div>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <BarPanel title="DC taper by SoC" unit="kW" data={taperData} color="var(--tone-charge-dc)" valueDecimals={0} valueSuffix=" kW" />
            <div className="rounded-2xl border border-line bg-panel p-4">
              <div className="mb-2 text-sm font-medium">Site scorecard</div>
              <ul className="divide-y divide-line">
                {insights.sites.map((site) => (
                  <li key={site.location} className="py-2 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-medium" title={site.location}>{shortPlace(site.location)}</span>
                      <span className="shrink-0 font-medium">{formatEnergy(site.energyAddedKwh)}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-2">
                      {[
                        `${site.sessions} session${site.sessions === 1 ? "" : "s"}`,
                        site.avgPeakPowerKw === null ? null : `${site.avgPeakPowerKw} kW peak`,
                        site.avgTimeTo80Min === null ? null : `${site.avgTimeTo80Min} min to 80%`,
                        site.lossPct === null ? null : `${site.lossPct}% loss`,
                      ].filter(Boolean).join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}