"use client";

import {
  Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import BarPanel from "./BarPanel";
import { chartColor } from "./useChartColors";
import { formatDistance, formatEnergy, type LengthUnit } from "@/lib/format";
import { hourLabel, type DistanceHistogramBar, type HourBar, type PeriodShare } from "@/lib/tripInsights";

const tooltipStyle = { background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 6, color: "var(--ink)" };

function Card({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-line bg-panel px-4 py-3">
      <p className="text-xs uppercase tracking-wide text-ink-2">{title}</p>
      <p className="mt-1 font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-ink-2">{detail}</p>
    </div>
  );
}

export default function TripInsights({
  unit, histogram, trips, medianKm, commonLength, shortShare, shortLabel,
  hours, periods, peakDriveHour, peakChargeHour,
}: {
  unit: LengthUnit;
  histogram: DistanceHistogramBar[];
  trips: number;
  medianKm: number | null;
  commonLength: string | null;
  shortShare: number | null;
  shortLabel: string;
  hours: HourBar[];
  periods: PeriodShare[];
  peakDriveHour: number | null;
  peakChargeHour: number | null;
}) {
  const distUnit = unit === "mi" ? "mi" : "km";
  const totalCharges = periods.reduce((s, p) => s + p.charges, 0);

  return (
    <section className="mt-8">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-2">Trip insights</h2>
      {trips === 0 && totalCharges === 0 ? (
        <p className="rounded-2xl border border-line bg-panel px-4 py-3 text-sm text-ink-2">
          No drives or charges in this range.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card
              title="Median trip"
              value={formatDistance(medianKm, unit)}
              detail={`${trips.toLocaleString("en-US")} trips`}
            />
            <Card
              title="Most common"
              value={commonLength ? `${commonLength} ${distUnit}` : "–"}
              detail={shortShare === null ? "–" : `${Math.round(shortShare)}% under ${shortLabel}`}
            />
            <Card
              title="Busiest driving hour"
              value={peakDriveHour === null ? "–" : hourLabel(peakDriveHour)}
              detail="by trip start time"
            />
            <Card
              title="Typical charge start"
              value={peakChargeHour === null ? "–" : hourLabel(peakChargeHour)}
              detail={`${totalCharges.toLocaleString("en-US")} sessions`}
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <BarPanel
              title="Trip length"
              unit="trips"
              data={histogram.map((b) => ({ label: b.label, v: b.trips }))}
              color={chartColor.blue}
              formatValue={(v) => `${Math.round(v)} trips`}
            />
            <figure className="rounded-2xl border border-line bg-panel p-4">
              <figcaption className="mb-2 text-sm font-medium">
                Time of day <span className="text-xs text-ink-2">(sessions by start hour)</span>
              </figcaption>
              <ResponsiveContainer width="100%" height={200} debounce={50}>
                <BarChart data={hours} margin={{ top: 4, right: 8, bottom: 0, left: -12 }} barCategoryGap="15%">
                  <CartesianGrid stroke={chartColor.line} vertical={false} />
                  <XAxis dataKey="label" interval={2} tick={{ fill: chartColor.ink2, fontSize: 11 }} tickLine={false} axisLine={{ stroke: chartColor.line }} />
                  <YAxis allowDecimals={false} tick={{ fill: chartColor.ink2, fontSize: 11 }} tickLine={false} axisLine={false} width={46} />
                  <Tooltip
                    cursor={{ fill: "color-mix(in oklab, var(--ink) 8%, transparent)" }}
                    contentStyle={tooltipStyle}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="drives" name="Drives" fill={chartColor.blue} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="charges" name="Charges" fill={chartColor.green} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </figure>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-ink-2">
                <tr>
                  <th className="px-4 py-2 font-medium">Period</th>
                  <th className="px-4 py-2 text-right font-medium">Drives</th>
                  <th className="px-4 py-2 text-right font-medium">Charges</th>
                  <th className="px-4 py-2 text-right font-medium">Energy added</th>
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p.key} className="border-t border-line">
                    <td className="px-4 py-2">
                      {p.label} <span className="text-xs text-ink-2">{p.hours}</span>
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {p.drives} <span className="text-xs text-ink-2">({Math.round(p.drivePct)}%)</span>
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {p.charges} <span className="text-xs text-ink-2">({Math.round(p.chargePct)}%)</span>
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{formatEnergy(p.energyKwh)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
