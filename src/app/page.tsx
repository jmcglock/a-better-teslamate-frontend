import { Suspense } from "react";
import ActivityStrip from "@/components/ActivityStrip";
import CarCard from "@/components/CarCard";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import { getDashboardActivity } from "@/lib/db/activity";
import { listCarCards } from "@/lib/db/cars";
import { getSettings, type Settings } from "@/lib/db/settings";
import { safe } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const res = await safe(Promise.all([listCarCards(), getSettings()]));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [cars, settings] = res.data;

  if (cars.length === 0) {
    return <EmptyState title="No cars found" detail="Sign in to TeslaMate first." />;
  }

  const carIds = cars.map((c) => c.id);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-ink-2">Vehicle status</p>
          <h1 className="mt-1 font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight sm:text-3xl">
            Live dashboard
          </h1>
        </div>
        <p className="hidden text-xs text-ink-2 sm:block">Read-only · TeslaMate companion</p>
      </div>
      <div className="grid gap-6">
        {cars.map((car) => (
          <div key={car.id} className="space-y-4">
            <CarCard initial={car} settings={settings} />
            <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl border border-line bg-panel" />}>
              <CarActivity carId={car.id} carIds={carIds} settings={settings} />
            </Suspense>
          </div>
        ))}
      </div>
    </div>
  );
}

async function CarActivity({ carId, carIds, settings }: { carId: number; carIds: number[]; settings: Settings }) {
  const res = await safe(getDashboardActivity(carIds));
  if (!res.ok || !res.data[carId]) return null;
  return <ActivityStrip activity={res.data[carId]} settings={settings} currency={process.env.CURRENCY ?? "$"} />;
}
