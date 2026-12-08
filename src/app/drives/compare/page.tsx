import Link from "next/link";
import DataUnavailable from "@/components/DataUnavailable";
import EmptyState from "@/components/EmptyState";
import { DriveCompareCharts, type CompareSeries } from "@/components/charts/DriveCharts";
import {
  compareDriveMetrics, getDriveComparison, hasOverlayData, listDrives, overlaySeries, parseDriveId,
  type CompareMetric, type DriveListItem,
} from "@/lib/db/drives";
import { getSettings } from "@/lib/db/settings";
import { safe } from "@/lib/db/pool";
import {
  formatDistance, formatDuration, formatEfficiency, formatElevation, formatSpeed, formatTemp, kmToUnit,
  type LengthUnit, type TempUnit,
} from "@/lib/format";

export const dynamic = "force-dynamic";

const PICKER_DRIVES = 100;

function driveOptionLabel(d: DriveListItem, unit: LengthUnit): string {
  const when = new Date(d.startDate).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  return `${when} · ${d.startLabel} → ${d.endLabel} · ${formatDistance(d.distanceKm, unit)}`;
}

function formatMetric(kind: CompareMetric["kind"], v: number | null, length: LengthUnit, temp: TempUnit): string {
  switch (kind) {
    case "distance": return formatDistance(v, length);
    case "duration": return formatDuration(v);
    case "efficiency": return formatEfficiency(v, length);
    case "speed": return formatSpeed(v, length);
    case "elevation": return formatElevation(v, length);
    case "temp": return formatTemp(v, temp);
  }
}

function formatDelta(m: CompareMetric, length: LengthUnit, temp: TempUnit): string {
  if (m.delta === null) return "–";
  const sign = m.delta > 0 ? "+" : m.delta < 0 ? "−" : "±";
  const abs = Math.abs(m.delta);
  if (m.kind === "temp") return `${sign}${(temp === "F" ? abs * 1.8 : abs).toFixed(1)} °${temp}`;
  return `${sign}${formatMetric(m.kind, abs, length, temp)}`;
}

export default async function CompareDrivesPage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const sp = await searchParams;
  const idA = parseDriveId(sp.a);
  const idB = parseDriveId(sp.b);

  const res = await safe(Promise.all([
    listDrives(1, { pageSize: PICKER_DRIVES }),
    getSettings(),
    idA !== null && idB !== null ? getDriveComparison(idA, idB) : Promise.resolve(null),
  ]));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [{ items: recent }, settings, comparison] = res.data;
  const length = settings.unitOfLength;
  const temp = settings.unitOfTemperature;

  const options = [...recent];
  for (const d of comparison ? [comparison.a, comparison.b] : []) {
    if (!options.some((o) => o.id === d.id)) options.unshift(d);
  }

  const selectClass = "w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none";

  let body: React.ReactNode;
  if (idA === null || idB === null) {
    body = (
      <EmptyState
        title="Pick two drives"
        detail="Choose drive A and drive B above to compare stats and overlay their curves."
        icon="⇄"
      />
    );
  } else if (!comparison) {
    body = (
      <EmptyState
        title="Drive not found"
        detail="One of the selected drives no longer exists."
        icon="⇄"
        action={{ href: "/drives/compare", label: "Start over" }}
      />
    );
  } else {
    const { a, b } = comparison;
    const metrics = compareDriveMetrics(a, b);
    const toFt = (m: number) => (length === "mi" ? m * 3.28084 : m);
    const toTemp = (c: number) => (temp === "F" ? c * 1.8 + 32 : c);
    const series: CompareSeries[] = [
      { title: "Speed", unit: length === "mi" ? "mph" : "km/h", data: overlaySeries(a.points, b.points, (p) => p.speed === null ? null : kmToUnit(p.speed, length)) },
      { title: "Battery", unit: "%", data: overlaySeries(a.points, b.points, (p) => p.soc) },
      { title: "Power", unit: "kW", data: overlaySeries(a.points, b.points, (p) => p.power) },
      { title: "Elevation", unit: length === "mi" ? "ft" : "m", data: overlaySeries(a.points, b.points, (p) => p.elevation === null ? null : toFt(p.elevation)) },
      { title: "Outside temp", unit: `°${temp}`, digits: 1, data: overlaySeries(a.points, b.points, (p) => p.outsideTemp === null ? null : toTemp(p.outsideTemp)) },
    ].filter((s) => hasOverlayData(s.data));

    body = (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {([["A", a, "var(--chart-blue)"], ["B", b, "var(--chart-orange)"]] as const).map(([tag, d, color]) => (
            <Link
              key={tag}
              href={`/drives/${d.id}`}
              className="pressable block rounded-2xl border border-line bg-panel p-4"
              style={{ borderLeft: `4px solid ${color}` }}
            >
              <p className="text-[11px] uppercase tracking-[0.14em] text-ink-2">Drive {tag} · {d.carName}</p>
              <p className="mt-1 truncate font-[family-name:var(--font-cond)] text-lg font-semibold">{d.startLabel} → {d.endLabel}</p>
              <p className="font-[family-name:var(--font-mono)] text-xs text-ink-2">
                {new Date(d.startDate).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </Link>
          ))}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-2">
                <th className="px-4 py-2 font-medium">Metric</th>
                <th className="px-4 py-2 text-right font-medium">A</th>
                <th className="px-4 py-2 text-right font-medium">B</th>
                <th className="px-4 py-2 text-right font-medium">B vs A</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {metrics.map((m) => (
                <tr key={m.key}>
                  <td className="px-4 py-2 text-ink-2">{m.label}</td>
                  <td className="px-4 py-2 text-right">{formatMetric(m.kind, m.a, length, temp)}</td>
                  <td className="px-4 py-2 text-right">{formatMetric(m.kind, m.b, length, temp)}</td>
                  <td className="px-4 py-2 text-right font-[family-name:var(--font-mono)] text-xs text-ink-2">{formatDelta(m, length, temp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {series.length > 0 ? (
          <DriveCompareCharts
            series={series}
            labelA={`${a.startLabel} → ${a.endLabel}`}
            labelB={`${b.startLabel} → ${b.endLabel}`}
            syncId={`compare-${a.id}-${b.id}`}
          />
        ) : (
          <EmptyState title="No position samples" detail="TeslaMate logged no curve data for these drives." icon="⇄" />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">Compare drives</h1>
        <Link href="/drives" className="text-sm text-ink-2 hover:text-ink">← All drives</Link>
      </div>

      <form method="get" action="/drives/compare" className="grid gap-3 rounded-2xl border border-line bg-panel p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="block text-xs text-ink-2">
          Drive A
          <select name="a" defaultValue={idA ?? ""} className={`mt-1 ${selectClass}`} required>
            <option value="" disabled>Select a drive</option>
            {options.map((d) => <option key={d.id} value={d.id}>{driveOptionLabel(d, length)}</option>)}
          </select>
        </label>
        <label className="block text-xs text-ink-2">
          Drive B
          <select name="b" defaultValue={idB ?? ""} className={`mt-1 ${selectClass}`} required>
            <option value="" disabled>Select a drive</option>
            {options.map((d) => <option key={d.id} value={d.id}>{driveOptionLabel(d, length)}</option>)}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="submit" className="pressable rounded-full border border-line px-4 py-2 text-sm">Compare</button>
          {idA !== null && idB !== null && (
            <Link
              href={`/drives/compare?a=${idB}&b=${idA}`}
              className="pressable rounded-full border border-line px-4 py-2 text-sm text-ink-2 hover:text-ink"
            >
              Swap
            </Link>
          )}
        </div>
      </form>

      {body}
    </div>
  );
}
