import Chip from "@/components/Chip";
import SectionTabs from "@/components/SectionTabs";
import DataUnavailable from "@/components/DataUnavailable";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/EmptyState";
import { getUpdateImpact } from "@/lib/db/updateImpact";
import { listCarIdentities } from "@/lib/db/stats";
import { safe } from "@/lib/db/pool";
import { selectCar } from "@/lib/db/range";
import { KM_PER_MI, type LengthUnit } from "@/lib/format";
import { getSettings } from "@/lib/db/settings";

export const dynamic = "force-dynamic";

// standbyDrain has no data source yet (always empty), so it is not shown.
const METRICS = ["efficiency", "range", "dcSpeed"] as const;
const MIN_SAMPLES = 5;
const MIN_CHANGE_PCT = 2;
type ShownMetric = (typeof METRICS)[number];

function metricMeta(key: ShownMetric, unit: LengthUnit): { label: string; scale: number; digits: number } {
  switch (key) {
    case "efficiency":
      return unit === "mi"
        ? { label: "Efficiency (Wh/mi)", scale: KM_PER_MI, digits: 0 }
        : { label: "Efficiency (Wh/km)", scale: 1, digits: 0 };
    case "range":
      return unit === "mi"
        ? { label: "Range at 100% (mi)", scale: 1 / KM_PER_MI, digits: 0 }
        : { label: "Range at 100% (km)", scale: 1, digits: 0 };
    case "dcSpeed":
      return { label: "Peak DC power (kW)", scale: 1, digits: 0 };
  }
}

function metricText(value: number | null, scale: number, digits: number): string {
  return value === null ? "–" : (value * scale).toFixed(digits);
}

export default async function UpdateImpactPage({
  searchParams,
}: {
  searchParams: Promise<{ car?: string }>;
}) {
  const sp = await searchParams;
  const carsRes = await safe(listCarIdentities());
  if (!carsRes.ok) return <DataUnavailable service="database" detail={carsRes.error} />;
  const cars = carsRes.data;
  if (cars.length === 0) return <DataUnavailable service="database" detail="No cars found. Sign in to TeslaMate first." />;

  const car = selectCar(cars, sp.car);

  const res = await safe(Promise.all([getUpdateImpact(car.id), getSettings()]));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [impacts, settings] = res.data;
  const unit: LengthUnit = settings.unitOfLength;

  return (
    <div>
      <PageHeader title="Updates" subtitle="Efficiency, range, and DC power before and after each software version." />
      <SectionTabs />

      {impacts.length === 0 ? (
        <EmptyState title="No software updates" detail="Install history from TeslaMate will show up here." icon="↑" />
      ) : (
        <>
          <p className="mb-3 text-xs text-ink-2">
            Green is better, red is worse, grey is under {MIN_CHANGE_PCT}% change or fewer than {MIN_SAMPLES} samples on one side.
            Weather and trip mix also move these numbers.
          </p>
          <div className="overflow-hidden rounded-2xl border border-line bg-panel">
            <div className="hidden grid-cols-[11rem_repeat(3,1fr)] gap-4 border-b border-line px-4 py-2 text-xs text-ink-2 md:grid">
              <span>Version</span>
              {METRICS.map((key) => <span key={key}>{metricMeta(key, unit).label}</span>)}
            </div>
            <ul className="divide-y divide-line">
              {impacts.map((impact) => (
                <li key={impact.id} className="grid grid-cols-3 gap-x-4 gap-y-3 px-4 py-3 md:grid-cols-[11rem_repeat(3,1fr)]">
                  <div className="col-span-3 flex items-baseline justify-between gap-2 md:col-span-1 md:block">
                    <h2 className="font-[family-name:var(--font-cond)] font-semibold tracking-tight">{impact.version}</h2>
                    <p className="text-xs text-ink-2">
                      {new Date(impact.installedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </p>
                  </div>
                  {METRICS.map((key) => {
                    const m = impact.metrics[key];
                    const { label, scale, digits } = metricMeta(key, unit);
                    const pct = m.delta === null || !m.before ? null : (m.delta / m.before) * 100;
                    const few = Math.min(m.beforeSamples, m.afterSamples) < MIN_SAMPLES;
                    const better = pct !== null && (key === "efficiency" ? pct < 0 : pct > 0);
                    const tone = pct === null || few || Math.abs(pct) < MIN_CHANGE_PCT ? null : better ? "good" : "bad";
                    return (
                      <div key={key} className="min-w-0">
                        <p className="text-[11px] text-ink-2 md:hidden">{label}</p>
                        <p className={`text-sm tabular-nums ${few ? "text-ink-2" : ""}`}>
                          {metricText(m.before, scale, digits)} → {metricText(m.after, scale, digits)}
                        </p>
                        {pct !== null && (
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <Chip tone={tone}>{Math.round(pct) > 0 ? "+" : ""}{Math.round(pct) || 0}%</Chip>
                            <span className="text-[11px] text-ink-2">{m.beforeSamples}/{m.afterSamples} samples</span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}