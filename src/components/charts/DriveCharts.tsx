"use client";

import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import TimeSeriesPanel from "./TimeSeriesPanel";
import { chartColor } from "./useChartColors";

type Point = { t: number; v: number | null };

export default function DriveCharts({
  syncId, speedData, socData, powerData, elevationData, speedUnit, elevUnit,
}: {
  syncId: string;
  speedData: Point[];
  socData: Point[];
  powerData?: Point[];
  elevationData?: Point[];
  speedUnit: string;
  elevUnit?: string;
}) {
  const hasPower = powerData && powerData.some((p) => p.v !== null);
  const hasElev = elevationData && elevationData.some((p) => p.v !== null);
  return (
    <div className="space-y-4">
      <TimeSeriesPanel title="Speed" unit={speedUnit} data={speedData} color={chartColor.drive} syncId={syncId} />
      <TimeSeriesPanel title="Battery" unit="%" data={socData} color={chartColor.battery} syncId={syncId} yDomain={[0, 100]} />
      {hasPower && powerData && (
        <TimeSeriesPanel title="Power" unit="kW" data={powerData} color={chartColor.efficiency} syncId={syncId} />
      )}
      {hasElev && elevationData && (
        <TimeSeriesPanel
          title="Elevation"
          unit={elevUnit ?? "m"}
          data={elevationData}
          color={chartColor.climate}
          syncId={syncId}
        />
      )}
    </div>
  );
}

type OverlayRow = { m: number; a?: number | null; b?: number | null };

export type CompareSeries = { title: string; unit: string; data: OverlayRow[]; digits?: number };

function fmtElapsed(m: number): string {
  const total = Math.round(m);
  return total < 60 ? `${total}m` : `${Math.floor(total / 60)}h${String(total % 60).padStart(2, "0")}`;
}

function OverlayPanel({
  series, labelA, labelB, syncId,
}: { series: CompareSeries; labelA: string; labelB: string; syncId: string }) {
  const fmt = (v: number) => `${v.toFixed(series.digits ?? 0)} ${series.unit}`;
  return (
    <figure className="rounded-2xl border border-line bg-panel p-4">
      <figcaption className="mb-2 text-sm font-medium">
        {series.title} <span className="text-xs text-ink-2">({series.unit})</span>
      </figcaption>
      <ResponsiveContainer width="100%" height={200} debounce={50}>
        <LineChart data={series.data} syncId={syncId} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={chartColor.line} vertical={false} />
          <XAxis
            dataKey="m" type="number" domain={[0, "dataMax"]}
            tickFormatter={fmtElapsed} minTickGap={32} tick={{ fill: chartColor.ink2, fontSize: 11 }} tickLine={false} axisLine={{ stroke: chartColor.line }}
          />
          <YAxis domain={["auto", "auto"]} tick={{ fill: chartColor.ink2, fontSize: 11 }} tickLine={false} axisLine={false} width={46} />
          <Tooltip
            labelFormatter={(m) => `+${fmtElapsed(Number(m))}`}
            formatter={(v, name) => [fmt(Number(v)), name === "a" ? labelA : labelB]}
            contentStyle={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 6, color: "var(--ink)" }}
          />
          <Line type="monotone" dataKey="a" stroke={chartColor.drive} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
          <Line type="monotone" dataKey="b" stroke={chartColor.dc} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

/** Two drives on a shared elapsed-time axis: A in blue, B in amber. */
export function DriveCompareCharts({
  series, labelA, labelB, syncId,
}: { series: CompareSeries[]; labelA: string; labelB: string; syncId: string }) {
  return (
    <div className="space-y-4">
      <p className="flex flex-wrap gap-4 text-xs text-ink-2">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: chartColor.drive }} />A · {labelA}</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: chartColor.dc }} />B · {labelB}</span>
        <span>x-axis: time since start</span>
      </p>
      {series.map((s) => (
        <OverlayPanel key={s.title} series={s} labelA={labelA} labelB={labelB} syncId={syncId} />
      ))}
    </div>
  );
}
