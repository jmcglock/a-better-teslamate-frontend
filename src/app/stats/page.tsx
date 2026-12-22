import { Suspense } from "react";
import ChargePlaceSpend from "@/components/ChargePlaceSpend";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import FilterPills from "@/components/FilterPills";
import PageHeader from "@/components/PageHeader";
import SectionTabs from "@/components/SectionTabs";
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
  type CarIdentity,
  type StatsRangeKey,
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

  if (!settingsRes.ok) return <DataUnavailable service="database" detail={settingsRes.error} />;
  const unit = settingsRes.data.unitOfLength;
  const months = statsRangeMonths(range);
  const currency = process.env.CURRENCY ?? "$";
  const carForLinks = cars.length > 1 ? car.id : null;
  const exportRange = range;

  return (
    <div>
      <PageHeader
        title="Stats"
        titleAction={
          <>
            <a
              href={historyHref("/api/export/all", { car: carForLinks, range: exportRange })}
              className="pressable whitespace-nowrap rounded-full border border-line px-3 py-1 text-sm text-ink-2 hover:text-ink"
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
      <SectionTabs />
      {cars.length === 1 && (
        <p className="mb-3 text-sm text-ink-2">{car.name}</p>
      )}
      <Suspense key={`charts:${car.id}:${range}`} fallback={<SectionSkeleton className="h-[32rem]" />}>
        <ChartsSection car={car} range={range} unit={unit} currency={currency} />
      </Suspense>
      <Suspense key={`trips:${car.id}:${range}`} fallback={<SectionSkeleton className="h-72" />}>
        <TripsSection carId={car.id} months={months} unit={unit} />
      </Suspense>
      <Suspense fallback={<SectionSkeleton className="h-40" />}>
        <MilestonesSection carId={car.id} unit={unit} />
      </Suspense>
      <Suspense key={`spend:${car.id}:${range}`} fallback={<SectionSkeleton className="h-40" />}>
        <SpendSection carId={car.id} months={months} currency={currency} />
      </Suspense>
    </div>
  );
}

function SectionSkeleton({ className }: { className: string }) {
  return <div className={`mt-6 animate-pulse rounded-2xl border border-line bg-panel ${className}`} />;
}

function SectionError({ name, detail }: { name: string; detail: string }) {
  return (
    <div role="alert" className="mt-6 rounded-2xl border border-line bg-panel px-4 py-3 text-sm">
      <p className="font-medium">Could not load {name}</p>
      <p className="text-ink-2">{detail}</p>
    </div>
  );
}

async function ChartsSection({
  car, range, unit, currency,
}: { car: CarIdentity; range: StatsRangeKey; unit: "km" | "mi"; currency: string }) {
  const res = await safe(
    Promise.all([
      getMonthlyMileage(car.id, range),
      getMonthlyEfficiency(car.id, range),
      getBatteryHealth(car.id, range),
      getBatteryHealth(car.id, "all"),
      getVampireDrain(car.id, range),
      getMonthlyChargeCost(car.id, range),
    ]),
  );
  if (!res.ok) return <SectionError name="charts" detail={res.error} />;
  const [mileage, efficiency, health, healthAll, drain, chargeCost] = res.data;
  const newKm = newCarRatedRangeKm({
    model: car.model,
    marketingName: car.marketingName,
    trimBadging: car.trimBadging,
    vin: car.vin,
  });
  const healthSummary = summarizeBatteryHealth(healthAll, { newKm, efficiency: car.efficiency });
  const now = Date.now();
  return (
    <StatsCharts
      unit={unit}
      mileage={mileage}
      efficiency={efficiency}
      health={health}
      drain={drain}
      chargeCost={chargeCost}
      currency={currency}
      healthSummary={healthSummary}
      healthForecast={batteryForecastFor(healthAll, healthSummary, DEFAULT_FORECAST_TARGET, now)}
      now={now}
      spendLabel={statsRangeLabel(range).toLowerCase()}
    />
  );
}

async function TripsSection({ carId, months, unit }: { carId: number; months: number | null; unit: "km" | "mi" }) {
  const tripBuckets = tripDistanceBuckets(unit);
  const res = await safe(
    Promise.all([
      getTripDistanceHistogram(carId, months, tripBucketEdgesKm(tripBuckets)),
      getDriveHours(carId, months),
      getChargeHours(carId, months),
    ]),
  );
  if (!res.ok) return <SectionError name="trip insights" detail={res.error} />;
  const [tripDist, driveHours, chargeHours] = res.data;
  const histogram = fillDistanceHistogram(tripBuckets, tripDist.rows);
  const hours = fillHours(driveHours, chargeHours);
  const shortKm = unit === "mi" ? 5 * KM_PER_MI : 10;
  return (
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
  );
}

async function MilestonesSection({ carId, unit }: { carId: number; unit: "km" | "mi" }) {
  const res = await safe(getOdometerMilestones(carId, unit));
  if (!res.ok) return <SectionError name="odometer milestones" detail={res.error} />;
  return <OdometerMilestones data={res.data} />;
}

async function SpendSection({ carId, months, currency }: { carId: number; months: number | null; currency: string }) {
  const res = await safe(chargeSpendByPlace(carId, months));
  if (!res.ok) return <SectionError name="charging spend" detail={res.error} />;
  return <ChargePlaceSpend rollup={summarizePlaceSpend(res.data)} currency={currency} />;
}
