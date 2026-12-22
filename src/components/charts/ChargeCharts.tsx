"use client";

import TimeSeriesPanel from "./TimeSeriesPanel";
import { chartColor } from "./useChartColors";

type Point = { t: number; v: number | null };

export default function ChargeCharts({
  syncId, powerData, socData, kind,
}: { syncId: string; kind: string | null; powerData: Point[]; socData: Point[] }) {
  const power = kind === "DC" ? chartColor.dc : chartColor.ac;
  return (
    <div className="space-y-4">
      <TimeSeriesPanel title="Charging power" unit="kW" data={powerData} color={power} syncId={syncId} />
      <TimeSeriesPanel title="Battery" unit="%" data={socData} color={chartColor.battery} syncId={syncId} yDomain={[0, 100]} />
    </div>
  );
}
