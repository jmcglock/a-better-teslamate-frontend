import Chip from "@/components/Chip";
import StatCard from "@/components/StatCard";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import FilterPills from "@/components/FilterPills";
import PageHeader from "@/components/PageHeader";
import { getRecurringRoutes } from "@/lib/db/recurringRoutes";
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
import {
  formatCost,
  formatDistance,
  formatDuration,
  formatEfficiency,
  formatPct,
  shortPlace,
  type LengthUnit,
} from "@/lib/format";
import type { RouteOutlier, RouteOutlierMetric } from "@/lib/recurringRoutes";

export const dynamic = "force-dynamic";

const METRIC_LABELS: Record<RouteOutlierMetric, string> = {
  distance: "Distance",
  duration: "Duration",
  efficiency: "Efficiency",
  cost: "Cost",
};

function formatMetric(
  metric: RouteOutlierMetric,
  value: number,
  unit: LengthUnit,
  currency: string,
): string {
  switch (metric) {
    case "distance":
      return formatDistance(value, unit);
    case "duration":
      return formatDuration(value);
    case "efficiency":
      return formatEfficiency(value, unit);
    case "cost":
      return formatCost(value, currency);
  }
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function OutlierRow({
  outlier,
  unit,
  currency,
}: {
  outlier: RouteOutlier;
  unit: LengthUnit;
  currency: string;
}) {
  const tone = outlier.direction === "high" ? "warn" : "drive";
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <Chip tone={tone}>
        {outlier.direction === "high" ? "▲" : "▼"} {outlier.deviationPct}%
      </Chip>
      <span className="font-medium">{METRIC_LABELS[outlier.metric]}</span>
      <span>{formatMetric(outlier.metric, outlier.value, unit, currency)}</span>
      <span className="text-ink-2">
        vs route median {formatMetric(outlier.metric, outlier.expected, unit, currency)}
      </span>
      <span className="ml-auto text-xs text-ink-2">{shortDate(outlier.startDate)}</span>
    </li>
  );
}

export default async function RecurringRoutesPage({
  searchParams,
}: {
  searchParams: Promise<{ car?: string; range?: string }>;
}) {
  const sp = await searchParams;
  const currency = process.env.CURRENCY ?? "$";

  const carsRes = await safe(listCarIdentities());
  if (!carsRes.ok) return <DataUnavailable service="database" detail={carsRes.error} />;
  const cars = carsRes.data;
  if (cars.length === 0) {
    return <EmptyState title="No cars found" detail="Sign in to TeslaMate first." />;
  }

  const range = parseHistoryRange(sp.range);
  const car = selectCar(cars, sp.car);
  const months = historyRangeMonths(range);

  const res = await safe(
    Promise.all([getRecurringRoutes(car.id, months), getSettings()]),
  );
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [routes, settings] = res.data;

  return (
    <div>
      <PageHeader title="Recurring routes" subtitle="Repeated start/end pairs, commute candidates, and drives that break the pattern.">
        <div className="flex flex-wrap items-center gap-4">
          {cars.length > 1 && (
            <FilterPills
              options={cars.map((c) => ({ key: String(c.id), label: c.name }))}
              active={String(car.id)}
              hrefFor={(id) => historyHref("/routes", { car: Number(id), range })}
            />
          )}
          <FilterPills
            options={HISTORY_RANGES}
            active={range}
            hrefFor={(key) =>
              historyHref("/routes", { car: cars.length > 1 ? car.id : null, range: key })
            }
          />
        </div>
      </PageHeader>

      {routes.summary.routes === 0 ? (
        <EmptyState
          title="No recurring routes yet"
          detail={
            routes.summary.drives > 0
              ? "Routes need at least 3 drives on the same start/end pair. Widen the range or keep driving."
              : "Take a few trips between the same places and they will appear here."
          }
          icon="⇄"
        />
      ) : (
        <>
          <div className="stat-grid mb-4 grid grid-cols-2 gap-3 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none">
            <StatCard
              tone="drive" icon="route" label="Recurring routes"
              value={routes.summary.routes}
              detail={<>{routes.summary.matchedDrives} of {routes.summary.drives} drives</>}
            />
            <StatCard
              tone="drive" icon="car" label="Commute candidates"
              value={routes.summary.commuteRoutes}
              detail={<>mostly weekday routes</>}
            />
            <StatCard
              tone="warn" icon="chart" label="Outlier drives"
              value={routes.summary.outlierDrives}
              detail={<>{formatPct(routes.summary.outlierSharePct ?? 0)} of recurring drives</>}
            />
            {routes.costRate !== null && (
              <StatCard
                tone="cost" icon="coin" label="Cost basis"
                value={formatCost(routes.costRate, currency)}
                detail="avg charging rate / kWh"
              />
            )}
          </div>

          <ul className="space-y-4">
            {routes.routes.map((route) => (
              <li key={route.key} className="rounded-2xl border border-line bg-panel px-4 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="w-full text-base font-semibold sm:w-auto sm:min-w-0 sm:flex-1">
                    {shortPlace(route.startLabel)} → {shortPlace(route.endLabel)}
                  </h2>
                  {route.isCommute && (
                    <Chip tone="drive">Commute</Chip>
                  )}
                  <span className="text-sm text-ink-2">{route.count} drives</span>
                  <span className="text-xs text-ink-2">last {shortDate(route.lastDriveAt)}</span>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-ink-2">Avg distance</dt>
                    <dd className="font-medium">{formatDistance(route.avgDistanceKm, settings.unitOfLength)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-ink-2">Avg duration</dt>
                    <dd className="font-medium">{formatDuration(route.avgDurationMin)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-ink-2">Avg efficiency</dt>
                    <dd className="font-medium">
                      {formatEfficiency(route.avgEfficiencyWhPerKm, settings.unitOfLength)}
                    </dd>
                  </div>
                  {routes.costRate !== null && (
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-ink-2">Avg cost / drive</dt>
                      <dd className="font-medium">
                        {route.avgCost === null ? "–" : formatCost(route.avgCost, currency)}
                      </dd>
                    </div>
                  )}
                </dl>

                <p className="mt-2 text-xs text-ink-2">
                  {route.distinctDays} day{route.distinctDays === 1 ? "" : "s"} ·{" "}
                  {formatPct(route.weekdayShare * 100)} weekday ·{" "}
                  {formatDistance(route.totalDistanceKm, settings.unitOfLength)} total
                  {route.totalCost !== null && ` · ${formatCost(route.totalCost, currency)} total`}
                </p>

                <div className="mt-3 border-t border-line pt-3">
                  {route.outliers.length === 0 ? (
                    <p className="text-xs text-ink-2">No outliers — this route is consistent.</p>
                  ) : (
                    <details>
                      <summary className="cursor-pointer py-1.5 text-sm font-medium text-ink-2 hover:text-ink">
                        Flagged drives ({route.outlierDrives})
                      </summary>
                      <ul className="mt-2 space-y-1.5">
                        {route.outliers.map((outlier) => (
                          <OutlierRow
                            key={`${outlier.driveId}-${outlier.metric}`}
                            outlier={outlier}
                            unit={settings.unitOfLength}
                            currency={currency}
                          />
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-3 text-xs text-ink-2">
            {routes.costRate === null
              ? "Cost comparison needs charging costs. Add them in TeslaMate to estimate route spend."
              : `Drive costs are estimated from energy used at the ${formatCost(routes.costRate, currency)}/kWh average charging rate for this window.`}
          </p>
        </>
      )}
    </div>
  );
}
