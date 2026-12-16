"use client";

import Link from "next/link";
import BarPanel from "./BarPanel";
import BatteryHealthChart from "./BatteryHealthChart";
import { chartColor } from "./useChartColors";
import { formatDistance, kmToUnit, type LengthUnit } from "@/lib/format";
import { clipBand, yearsToTarget, type BatteryForecast } from "@/lib/batteryForecast";

export default function StatsCharts({
  unit, mileage, efficiency, health, drain, healthSummary, chargeCost, currency = "$",
  spendLabel = "12 mo", healthForecast, now,
}: {
  unit: LengthUnit;
  mileage: { label: string; v: number }[];
  efficiency: { label: string; v: number }[];
  health: { t: number; v: number | null }[];
  drain: { label: string; v: number }[];
  chargeCost?: { label: string; cost: number; energyKwh: number }[];
  currency?: string;
  spendLabel?: string;
  healthForecast?: BatteryForecast | null;
  now?: number;
  healthSummary: {
    currentKm: number | null;
    peakKm: number | null;
    newKm: number | null;
    healthPct: number | null;
    degradationPct: number | null;
    currentKwh: number | null;
    newKwh: number | null;
    baseline: "new" | "peak" | null;
  };
}) {
  const distUnit = unit === "mi" ? "mi" : "km";
  const effUnit = unit === "mi" ? "Wh/mi" : "Wh/km";
  const toUnit = (km: number) => Math.round(kmToUnit(km, unit));
  const fmtKwh = (v: number | null) => (v === null ? "–" : `${v.toFixed(1)} kWh`);

  const toUnitExact = (km: number) => kmToUnit(km, unit);
  const healthStart = health.find((h) => h.v !== null)?.t ?? null;
  const projection = healthForecast && now !== undefined ? yearsToTarget(healthForecast, now) : null;
  const overlayBand = healthForecast ? clipBand(healthForecast.band, healthStart) : [];
  const healthOverlay = healthForecast && healthForecast.targetKm !== null && overlayBand.length > 0 ? {
    band: overlayBand.map((b) => ({ t: b.t, fit: toUnitExact(b.fit), lo: toUnitExact(b.lo), hi: toUnitExact(b.hi) })),
    target: toUnitExact(healthForecast.targetKm),
    targetLabel: `${healthForecast.targetPct}% health`,
    projectedAt: healthForecast.projectedAt,
  } : null;

  const totalCost = chargeCost?.reduce((s, m) => s + m.cost, 0) ?? 0;
  const totalEnergy = chargeCost?.reduce((s, m) => s + m.energyKwh, 0) ?? 0;

  return (
    <div className="space-y-4">
      <div className={`grid gap-3 sm:grid-cols-2 ${projection ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        <div className="rounded-2xl border border-line bg-panel px-4 py-3">
          <p className="text-xs uppercase tracking-wide text-ink-2">Battery health</p>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">
            {healthSummary.healthPct === null ? "–" : `${Math.round(healthSummary.healthPct)}%`}
          </p>
          <p className="mt-1 text-xs text-ink-2">
            {healthSummary.baseline === "new"
              ? "of new EPA rated range"
              : healthSummary.baseline === "peak"
                ? "of peak observed (new baseline unknown)"
                : "–"}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-panel px-4 py-3">
          <p className="text-xs uppercase tracking-wide text-ink-2">Degradation</p>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">
            {healthSummary.degradationPct === null ? "–" : `${Math.round(healthSummary.degradationPct)}%`}
          </p>
          <p className="mt-1 text-xs text-ink-2">
            {fmtKwh(healthSummary.currentKwh)}
            {healthSummary.newKwh !== null ? ` / ${fmtKwh(healthSummary.newKwh)} new` : ""}
          </p>
        </div>
        {projection && healthForecast && (
          <div className="rounded-2xl border border-line bg-panel px-4 py-3">
            <p className="text-xs uppercase tracking-wide text-ink-2">Years to {healthForecast.targetPct}% health</p>
            <p className="mt-1 font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">
              {projection.value}
            </p>
            <p className="mt-1 text-xs text-ink-2">
              {projection.detail} · <Link href="/battery" className="underline hover:text-ink">details</Link>
            </p>
          </div>
        )}
        <div className="rounded-2xl border border-line bg-panel px-4 py-3">
          <p className="text-xs uppercase tracking-wide text-ink-2">Current full range</p>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">
            {formatDistance(healthSummary.currentKm, unit, 0)}
          </p>
          <p className="mt-1 text-xs text-ink-2">projected at 100% SoC</p>
        </div>
        <div className="rounded-2xl border border-line bg-panel px-4 py-3">
          <p className="text-xs uppercase tracking-wide text-ink-2">Charge spend ({spendLabel})</p>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">
            {currency}{totalCost.toFixed(0)}
          </p>
          <p className="mt-1 text-xs text-ink-2">
            {totalEnergy > 0 ? `${totalEnergy.toFixed(0)} kWh charged` : "no cost data"}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <BarPanel
          title="Distance driven" unit={distUnit} color={chartColor.blue}
          data={mileage.map((m) => ({ label: m.label, v: toUnit(m.v) }))}
        />
        <BarPanel
          title="Consumption" unit={effUnit} color={chartColor.violet}
          data={efficiency.map((m) => ({ label: m.label, v: Math.round(unit === "mi" ? m.v * 1.609344 : m.v) }))}
        />
        <BatteryHealthChart
          title="Battery health · full-pack range" unit={distUnit} color={chartColor.green}
          data={health.map((h) => ({ t: h.t, v: h.v === null ? null : toUnit(h.v) }))}
          forecast={healthOverlay}
        />
        <BarPanel
          title="Standby drain" unit="%/day" color={chartColor.orange}
          data={drain.map((d) => ({ label: d.label, v: Number(d.v.toFixed(2)) }))}
          formatValue={(v) => `${v.toFixed(2)} %/day`}
        />
        {chargeCost && chargeCost.length > 0 && (
          <BarPanel
            title="Charge cost" unit={currency} color={chartColor.orange}
            data={chargeCost.map((m) => ({ label: m.label, v: Number(m.cost.toFixed(2)) }))}
            formatValue={(v) => `${currency}${v.toFixed(0)}`}
          />
        )}
        {chargeCost && chargeCost.length > 0 && (
          <BarPanel
            title="Energy charged" unit="kWh" color={chartColor.green}
            data={chargeCost.map((m) => ({ label: m.label, v: Number(m.energyKwh.toFixed(1)) }))}
            formatValue={(v) => `${v.toFixed(0)} kWh`}
          />
        )}
      </div>
    </div>
  );
}
