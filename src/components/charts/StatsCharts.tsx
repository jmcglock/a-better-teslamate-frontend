"use client";

import Link from "next/link";
import StatCard from "@/components/StatCard";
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
      <div className="stat-grid grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
        <StatCard
          tone="battery" icon="battery" label="Battery health"
          value={healthSummary.healthPct === null ? "–" : `${Math.round(healthSummary.healthPct)}%`}
          detail={
            healthSummary.baseline === "new"
              ? "of new EPA rated range"
              : healthSummary.baseline === "peak"
                ? "of peak observed (new baseline unknown)"
                : "–"
          }
        />
        <StatCard
          tone="battery" icon="chart" label="Degradation"
          value={healthSummary.degradationPct === null ? "–" : `${Math.round(healthSummary.degradationPct)}%`}
          detail={`${fmtKwh(healthSummary.currentKwh)}${healthSummary.newKwh !== null ? ` / ${fmtKwh(healthSummary.newKwh)} new` : ""}`}
        />
        {projection && healthForecast && (
          <StatCard
            tone="battery" icon="clock" label={`Years to ${healthForecast.targetPct}% health`}
            value={projection.value}
            detail={<>{projection.detail} · <Link href="/battery" className="underline hover:text-ink">details</Link></>}
          />
        )}
        <StatCard
          tone="drive" icon="gauge" label="Current full range"
          value={formatDistance(healthSummary.currentKm, unit, 0)}
          detail="projected at 100% SoC"
        />
        {totalCost > 0 && (
          <StatCard
            tone="cost" icon="coin" label={`Charge spend (${spendLabel})`}
            value={`${currency}${totalCost.toFixed(0)}`}
            detail={totalEnergy > 0 ? `${totalEnergy.toFixed(0)} kWh charged` : undefined}
          />
        )}
        {totalCost === 0 && totalEnergy > 0 && (
          <StatCard
            tone="charge-ac" icon="bolt" label={`Energy charged (${spendLabel})`}
            value={`${totalEnergy.toFixed(0)} kWh`}
          />
        )}
      </div>

      <div className="chart-grid grid gap-4 lg:grid-cols-2">
        <BarPanel
          title="Distance driven" unit={distUnit} color={chartColor.drive}
          data={mileage.map((m) => ({ label: m.label, v: toUnit(m.v) }))}
        />
        <BarPanel
          title="Consumption" unit={effUnit} color={chartColor.efficiency}
          data={efficiency.map((m) => ({ label: m.label, v: Math.round(unit === "mi" ? m.v * 1.609344 : m.v) }))}
        />
        <BatteryHealthChart
          title="Battery health · full-pack range" unit={distUnit} color={chartColor.battery}
          data={health.map((h) => ({ t: h.t, v: h.v === null ? null : toUnit(h.v) }))}
          forecast={healthOverlay}
        />
        <BarPanel
          title="Standby drain" unit="%/day" color={chartColor.sleep}
          data={drain.map((d) => ({ label: d.label, v: Number(d.v.toFixed(2)) }))}
          formatValue={(v) => `${v.toFixed(2)} %/day`}
        />
        {chargeCost && totalCost > 0 && (
          <BarPanel
            title="Charge cost" unit={currency} color={chartColor.cost}
            data={chargeCost.map((m) => ({ label: m.label, v: Number(m.cost.toFixed(2)) }))}
            formatValue={(v) => `${currency}${v.toFixed(0)}`}
          />
        )}
        {chargeCost && chargeCost.length > 0 && (
          <BarPanel
            title="Energy charged" unit="kWh" color={chartColor.ac}
            data={chargeCost.map((m) => ({ label: m.label, v: Number(m.energyKwh.toFixed(1)) }))}
            formatValue={(v) => `${v.toFixed(0)} kWh`}
          />
        )}
      </div>
    </div>
  );
}
