import StatCard from "@/components/StatCard";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import FilterPills from "@/components/FilterPills";
import PageHeader from "@/components/PageHeader";
import BarPanel from "@/components/charts/BarPanel";
import { buildEnergyBudget } from "@/lib/energyBudget";
import { getEnergyChargeMonths, getEnergyDriveMonths } from "@/lib/db/energyBudget";
import { listCarIdentities } from "@/lib/db/stats";
import { getSettings } from "@/lib/db/settings";
import { safe } from "@/lib/db/pool";
import { HISTORY_RANGES, historyHref, historyRangeMonths, selectCar, parseHistoryRange } from "@/lib/db/range";
import { formatCost, formatEnergy } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function EnergyPage({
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

  const res = await safe(Promise.all([getEnergyChargeMonths(car.id, months), getEnergyDriveMonths(car.id, months), getSettings()]));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [chargeMonths, driveMonths, settings] = res.data;
  if (!settings) return <DataUnavailable service="database" detail="No settings" />;

  const insights = buildEnergyBudget(chargeMonths, driveMonths, car.efficiency === null ? null : car.efficiency * 1000);
  const hasData = insights.summary.wallKwh > 0;

  const wallData = insights.monthly.map((m) => ({ label: m.label, v: m.wallKwh }));
  const lossData = insights.monthly.map((m) => ({ label: m.label, v: m.chargingLossKwh }));

  return (
    <div>
      <PageHeader title="Energy budget" subtitle="Where your charging energy goes: wall, pack, driving, losses, and unaccounted.">
        <div className="flex flex-wrap items-center gap-4">
          {cars.length > 1 && (
            <FilterPills
              options={cars.map((c) => ({ key: String(c.id), label: c.name }))}
              active={String(car.id)}
              hrefFor={(id) => historyHref("/energy", { car: Number(id), range })}
            />
          )}
          <FilterPills
            options={HISTORY_RANGES}
            active={range}
            hrefFor={(key) => historyHref("/energy", { car: cars.length > 1 ? car.id : null, range: key })}
          />
        </div>
      </PageHeader>

      {!hasData ? (
        <EmptyState title="No charging sessions" detail="Plug in and TeslaMate will record sessions here." icon="⚡" />
      ) : (
        <>
          <div className="stat-grid mb-4 grid grid-cols-2 gap-3 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none">
            <StatCard
              tone="charge-ac" icon="bolt" label="Wall energy"
              value={formatEnergy(insights.summary.wallKwh)}
            />
            <StatCard
              tone="battery" icon="battery" label="Pack added"
              value={formatEnergy(insights.summary.packKwh)}
              detail={<>{insights.summary.chargingLossPct === null ? "–" : `${insights.summary.chargingLossPct}%`} charging loss</>}
            />
            <StatCard
              tone="drive" icon="car" label="Driving energy"
              value={insights.summary.drivingKwh === null ? "–" : formatEnergy(insights.summary.drivingKwh)}
              detail={<>rated-range based</>}
            />
            {insights.summary.cost > 0 && (
              <StatCard
                tone="cost" icon="coin" label="Cost / useful kWh"
                value={insights.summary.costPerUsefulKwh === null ? "–" : formatCost(insights.summary.costPerUsefulKwh, currency)}
                detail={<>total {formatCost(insights.summary.cost, currency)}</>}
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <BarPanel title="Monthly wall energy" unit="kWh" data={wallData} color="var(--tone-charge-ac)" valueDecimals={0} valueSuffix=" kWh" />
            <BarPanel title="Charging losses" unit="kWh" data={lossData} color="var(--tone-warn)" valueDecimals={1} valueSuffix=" kWh" />
          </div>

          <section className="mt-6">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-2">Monthly balance</h2>
            <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
              <table className="w-full text-sm">
                <thead className="text-right text-xs text-ink-2">
                  <tr>
                    <th scope="col" className="px-4 py-2 text-left font-medium">Month</th>
                    <th scope="col" className="px-4 py-2 font-medium">Wall</th>
                    <th scope="col" className="px-4 py-2 font-medium">Pack</th>
                    <th scope="col" className="px-4 py-2 font-medium">Driving</th>
                    <th scope="col" className="px-4 py-2 font-medium">Unaccounted</th>
                  </tr>
                </thead>
                <tbody>
                  {insights.monthly.map((m) => (
                    <tr key={m.month} className="whitespace-nowrap border-t border-line text-right tabular-nums">
                      <th scope="row" className="px-4 py-2 text-left font-medium">{m.label}</th>
                      <td className="px-4 py-2 text-charge-ac">{formatEnergy(m.wallKwh)}</td>
                      <td className="px-4 py-2 text-battery">{formatEnergy(m.packKwh)}</td>
                      <td className="px-4 py-2 text-drive">{formatEnergy(m.drivingKwh)}</td>
                      <td className="px-4 py-2 text-ink-2">{formatEnergy(m.unaccountedKwh)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}