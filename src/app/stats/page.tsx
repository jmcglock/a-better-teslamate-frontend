import ChargePlaceSpend from "@/components/ChargePlaceSpend";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import FilterPills from "@/components/FilterPills";
import PageHeader from "@/components/PageHeader";
import OdometerMilestones from "@/components/OdometerMilestones";
import StatsCharts from "@/components/charts/StatsCharts";
import TripInsights from "@/components/charts/TripInsights";
import { getChargeHours } from "@/lib/db/charges";
import { getDriveHours, getTripDistanceHistogram } from "@/lib/db/drives";
import { KM_PER_MI } from "@/lib/format";
import {
  commonTripLength,
  fillDistanceHistogram,
  fillHours,
  peakHour,
  shareOfTripsUnder,
  summarizePeriods,
  tripBucketEdgesKm,
  tripDistanceBuckets,
} from "@/lib/tripInsights";
import { chargeSpendByPlace, summarizePlaceSpend } from "@/lib/db/locations";
import { getOdometerMilestones } from "@/lib/db/cars";
import { historyHref, selectCar } from "@/lib/db/range";
import {
  STATS_RANGES,
  batteryForecastFor,
  getBatteryHealth,
  getMonthlyChargeCost,
  getMonthlyEfficiency,
  getMonthlyMileage,
  getVampireDrain,
  listCarIdentities,
  newCarRatedRangeKm,
  parseStatsRange,
  statsRangeLabel,
  statsRangeMonths,
  summarizeBatteryHealth,
} from "@/lib/db/stats";
import { DEFAULT_FORECAST_TARGET } from "@/lib/batteryForecast";
import { getSettings } from "@/lib/db/settings";
import { safe } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ car?: string; range?: string }>;
}) {
  const sp = await searchParams;
  const range = parseStatsRange(sp.range);

  const [carsRes, settingsRes] = await Promise.all([safe(listCarIdentities()), safe(getSettings())]);
  if (!carsRes.ok) return <DataUnavailable service="database" detail={carsRes.error} />;
  const cars = carsRes.data;
  if (cars.length === 0) {
    return <EmptyState title="No cars found" detail="Sign in to TeslaMate first." />;
  }

  const car = selectCar(cars, sp.car);

  const unit = settingsRes.ok ? settingsRes.data.unitOfLength : "km";
  const months = statsRangeMonths(range);
  const tripBuckets = tripDistanceBuckets(unit);
  const res = await safe(
    Promise.all([
      getMonthlyMileage(car.id, range),
      getMonthlyEfficiency(car.id, range),
      getBatteryHealth(car.id, range),
      getBatteryHealth(car.id, "all"),
      getVampireDrain(car.id, range),
      getMonthlyChargeCost(car.id, range),
      chargeSpendByPlace(car.id, months),
      getOdometerMilestones(car.id, unit),
      getTripDistanceHistogram(car.id, months, tripBucketEdgesKm(tripBuckets)),
      getDriveHours(car.id, months),
      getChargeHours(car.id, months),
    ]),
  );
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [mileage, efficiency, health, healthAll, drain, chargeCost, places, milestones, tripDist, driveHours, chargeHours] = res.data;
  const settings = settingsRes.ok ? settingsRes.data : null;
  if (!settings) return <DataUnavailable service="database" detail={settingsRes.ok ? "No settings" : settingsRes.error} />;
  const newKm = newCarRatedRangeKm({
    model: car.model,
    marketingName: car.marketingName,
    trimBadging: car.trimBadging,
    vin: car.vin,
  });
  const healthSummary = summarizeBatteryHealth(healthAll, {
    newKm,
    efficiency: car.efficiency,
  });
  const now = Date.now();
  const healthForecast = batteryForecastFor(healthAll, healthSummary, DEFAULT_FORECAST_TARGET, now);
  const currency = process.env.CURRENCY ?? "$";
  const carForLinks = cars.length > 1 ? car.id : null;
  const exportRange = range;
  const histogram = fillDistanceHistogram(tripBuckets, tripDist.rows);
  const hours = fillHours(driveHours, chargeHours);
  const shortKm = unit === "mi" ? 5 * KM_PER_MI : 10;

  return (
    <div>
      <PageHeader
        title="Stats"
        titleAction={
          <>
            <a
              href={historyHref("/api/export/all", { car: carForLinks, range: exportRange })}
              className="pressable rounded-full border border-line px-3 py-1 text-sm text-ink-2 hover:text-ink"
            >
              Export all
            </a>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-4">
          {cars.length > 1 && (
            <FilterPills
              options={cars.map((c) => ({ key: String(c.id), label: c.name }))}
              active={String(car.id)}
              hrefFor={(id) => historyHref("/stats", { car: Number(id), range, defaultRange: "12m" })}
            />
          )}
          <FilterPills
            options={STATS_RANGES}
            active={range}
            hrefFor={(key) => historyHref("/stats", { car: carForLinks, range: key, defaultRange: "12m" })}
          />
        </div>
      </PageHeader>
      {cars.length === 1 && (
        <p className="mb-3 text-sm text-ink-2">{car.name}</p>
      )}
      <StatsCharts
        unit={settings.unitOfLength}
        mileage={mileage}
        efficiency={efficiency}
        health={health}
        drain={drain}
        chargeCost={chargeCost}
        currency={currency}
        healthSummary={healthSummary}
        healthForecast={healthForecast}
        now={now}
        spendLabel={statsRangeLabel(range).toLowerCase()}
      />
      <TripInsights
        unit={unit}
        histogram={histogram}
        trips={tripDist.trips}
        medianKm={tripDist.medianKm}
        commonLength={commonTripLength(histogram)}
        shortShare={shareOfTripsUnder(tripBuckets, histogram, shortKm)}
        shortLabel={unit === "mi" ? "5 mi" : "10 km"}
        hours={hours}
        periods={summarizePeriods(hours)}
        peakDriveHour={peakHour(hours, "drives")}
        peakChargeHour={peakHour(hours, "charges")}
      />
      <OdometerMilestones data={milestones} />
      <ChargePlaceSpend rollup={summarizePlaceSpend(places)} currency={currency} />
    </div>
  );
}
