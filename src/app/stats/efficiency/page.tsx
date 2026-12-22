import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import FilterPills from "@/components/FilterPills";
import PageHeader from "@/components/PageHeader";
import SectionTabs from "@/components/SectionTabs";
import EfficiencyTempChart from "@/components/charts/EfficiencyTempChart";
import { listCarIdentities } from "@/lib/db/stats";
import { getEfficiencyByTemp } from "@/lib/db/stats";
import { getEfficiencyMedians } from "@/lib/db/drives";
import { getSettings } from "@/lib/db/settings";
import { safe } from "@/lib/db/pool";
import { historyHref, selectCar } from "@/lib/db/range";
import { STATS_RANGES, parseStatsRange, statsRangeLabel } from "@/lib/db/stats";

export const dynamic = "force-dynamic";

export default async function EfficiencyPage({ searchParams }: { searchParams: Promise<{ car?: string; range?: string }> }) {
  const sp = await searchParams;
  const range = parseStatsRange(sp.range);

  const carsRes = await safe(listCarIdentities());
  if (!carsRes.ok) return <DataUnavailable service="database" detail={carsRes.error} />;
  const cars = carsRes.data;
  if (cars.length === 0) return <EmptyState title="No cars found" detail="Sign in to TeslaMate first." />;

  const car = selectCar(cars, sp.car);

  const res = await safe(Promise.all([getEfficiencyByTemp(car.id, range), getSettings(), getEfficiencyMedians()]));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [series, settings, medians] = res.data;
  const carForLinks = cars.length > 1 ? car.id : null;

  return (
    <div>
      <PageHeader title="Stats">
        <div className="flex flex-wrap items-center gap-4">
          {cars.length > 1 && (
            <FilterPills options={cars.map((c) => ({ key: String(c.id), label: c.name }))} active={String(car.id)} hrefFor={(id) => historyHref("/stats/efficiency", { car: Number(id), range })} />
          )}
          <FilterPills options={STATS_RANGES} active={range} hrefFor={(key) => historyHref("/stats/efficiency", { car: carForLinks, range: key })} />
        </div>
      </PageHeader>
      <SectionTabs />
      {cars.length === 1 && <p className="mb-3 text-sm text-ink-2">{car.name} · {statsRangeLabel(range)}</p>}
      {series.points.length === 0 ? <EmptyState title="No data yet" detail="No drives with temperature data in this range." /> : (
        <>
          <p className="mb-3 text-sm text-ink-2">{series.driveCount} drives</p>
          <EfficiencyTempChart
            data={series.points}
            unit={settings.unitOfLength}
            tempUnit={settings.unitOfTemperature}
            medianWhPerKm={medians[car.id] ?? null}
          />
        </>
      )}
    </div>
  );
}
