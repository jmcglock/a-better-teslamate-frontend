"use client";

import { Scatter, ScatterChart, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from "recharts";
import { chartColor } from "./useChartColors";
import { kmToUnit, type LengthUnit, type TempUnit } from "@/lib/format";
import { efficiencyTone } from "@/lib/tone";

type Row = { temp: number; wh: number };

export default function EfficiencyTempChart({
  data, unit, tempUnit, medianWhPerKm,
}: {
  data: { tempC: number; whPerKm: number }[];
  unit: LengthUnit;
  tempUnit: TempUnit;
  medianWhPerKm: number | null;
}) {
  const effUnit = `Wh/${unit}`;
  const degrees = `°${tempUnit}`;
  const conv = (whPerKm: number) => whPerKm / kmToUnit(1, unit);
  const groups: Record<"good" | "warn" | "bad", Row[]> = { good: [], warn: [], bad: [] };
  for (const d of data) {
    const tone = efficiencyTone(d.whPerKm, medianWhPerKm);
    const key = tone === "warn" || tone === "bad" ? tone : "good";
    groups[key].push({ temp: tempUnit === "F" ? d.tempC * 1.8 + 32 : d.tempC, wh: conv(d.whPerKm) });
  }
  const temps = [...groups.good, ...groups.warn, ...groups.bad].map((r) => r.temp);
  const step = tempUnit === "F" ? 20 : 10;
  const first = temps.length ? Math.floor(Math.min(...temps) / step) : 0;
  const last = temps.length ? Math.max(Math.ceil(Math.max(...temps) / step), first + 1) : 1;
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
  const legend = [
    { key: "good", label: "At or below your median", color: chartColor.good },
    { key: "warn", label: "Up to 20% above", color: chartColor.warn },
    { key: "bad", label: "More than 20% above", color: chartColor.bad },
  ] as const;
  return (
    <figure className="rounded-2xl border border-line bg-panel p-4">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-sm font-medium">
        <span>Consumption <span className="text-xs text-ink-2">({effUnit}) by outside temperature</span></span>
        <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-normal text-ink-2">
          {legend.map((l) => (
            <span key={l.key}>
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: l.color }} />{l.label}
            </span>
          ))}
        </span>
      </figcaption>
      <ResponsiveContainer width="100%" height={320} debounce={50}>
        <ScatterChart margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
          <CartesianGrid stroke={chartColor.line} />
          <XAxis
            dataKey="temp" type="number" name="Temperature" unit={degrees} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks}
            tick={{ fill: chartColor.ink2, fontSize: 11 }} tickLine={false} axisLine={{ stroke: chartColor.line }}
          />
          <YAxis
            dataKey="wh" type="number" name="Consumption" width={46}
            tick={{ fill: chartColor.ink2, fontSize: 11 }} tickLine={false} axisLine={false}
          />
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            formatter={(v, name) => (name === "Temperature" ? `${Number(v).toFixed(0)} ${degrees}` : `${Math.round(Number(v))} ${effUnit}`)}
            contentStyle={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 6, color: "var(--ink)" }}
          />
          {medianWhPerKm !== null && (
            <ReferenceLine y={conv(medianWhPerKm)} stroke={chartColor.ink2} strokeDasharray="4 4" />
          )}
          {legend.map((l) => (
            <Scatter key={l.key} data={groups[l.key]} fill={l.color} fillOpacity={0.75} isAnimationActive={false} />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
    </figure>
  );
}
