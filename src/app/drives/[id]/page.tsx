import StatCard from "@/components/StatCard";
import Link from "next/link";
import { notFound } from "next/navigation";
import DataUnavailable from "@/components/DataUnavailable";
import RouteMap from "@/components/LazyRouteMap";
import DriveCharts from "@/components/charts/DriveCharts";
import { efficiencyNote, efficiencyTone } from "@/lib/tone";
import { getDrive, getEfficiencyMedians } from "@/lib/db/drives";
import { getSettings } from "@/lib/db/settings";
import { safe } from "@/lib/db/pool";
import {
  formatDistance, formatDuration, formatEfficiency, formatElevation, formatPower, formatSpeed, formatTemp, kmToUnit, shortPlace,
} from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DrivePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const res = await safe(Promise.all([getDrive(id), getSettings(), getEfficiencyMedians()]));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [drive, settings, medians] = res.data;
  if (!drive) notFound();
  const median = drive.carId === null ? null : medians[drive.carId] ?? null;

  const speedData = drive.points.map((p) => ({
    t: p.t, v: p.speed === null ? null : Math.round(kmToUnit(p.speed, settings.unitOfLength)),
  }));
  const socData = drive.points.map((p) => ({ t: p.t, v: p.soc }));
  const powerData = drive.points.map((p) => ({ t: p.t, v: p.power }));
  const elevationData = drive.points.map((p) => ({
    t: p.t,
    v: p.elevation === null
      ? null
      : settings.unitOfLength === "mi"
        ? Math.round(p.elevation * 3.28084)
        : p.elevation,
  }));
  const hasRoute = drive.points.some((p) => p.lat !== null && p.lon !== null);
  const avgSpeed =
    drive.distanceKm !== null && drive.durationMin ? (drive.distanceKm / drive.durationMin) * 60 : null;
  const rangeGained =
    drive.startRatedRangeKm !== null && drive.endRatedRangeKm !== null
      ? drive.endRatedRangeKm - drive.startRatedRangeKm
      : null;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">
            {shortPlace(drive.startLabel)} → {shortPlace(drive.endLabel)}
          </h1>
          <p className="font-[family-name:var(--font-mono)] text-xs text-ink-2">
            {new Date(drive.startDate).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/drives/compare?a=${drive.id}`}
            className="pressable rounded-full border border-line px-3 py-1 text-sm text-ink-2 hover:text-ink"
          >
            Compare
          </Link>
          {hasRoute && (
            <div className="flex gap-2" role="group" aria-label="Download route">
              <a
                href={`/api/drives/${drive.id}/gpx?format=gpx`}
                download
                className="pressable rounded-full border border-line px-3 py-1 text-sm text-ink-2 hover:text-ink"
              >
                Download GPX
              </a>
              <a
                href={`/api/drives/${drive.id}/gpx?format=geojson`}
                download
                className="pressable rounded-full border border-line px-3 py-1 text-sm text-ink-2 hover:text-ink"
              >
                Download GeoJSON
              </a>
            </div>
          )}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard tone="drive" icon="route" label="Distance" value={formatDistance(drive.distanceKm, settings.unitOfLength)} detail={formatDuration(drive.durationMin)} />
        <StatCard
          tone={efficiencyTone(drive.efficiencyWhPerKm, median) ?? "efficiency"} icon="leaf" label="Efficiency"
          value={formatEfficiency(drive.efficiencyWhPerKm, settings.unitOfLength)}
          detail={efficiencyNote(drive.efficiencyWhPerKm, median)}
        />
        <StatCard tone="drive" icon="gauge" label="Avg speed" value={formatSpeed(avgSpeed, settings.unitOfLength)} detail={`max ${formatSpeed(drive.speedMaxKmh, settings.unitOfLength)}`} />
        <StatCard
          tone="battery" icon="battery" label="Rated range"
          value={
            drive.startRatedRangeKm === null && drive.endRatedRangeKm === null
              ? "–"
              : `${formatDistance(drive.startRatedRangeKm, settings.unitOfLength, 0)} → ${formatDistance(drive.endRatedRangeKm, settings.unitOfLength, 0)}`
          }
          detail={rangeGained === null ? undefined : `${formatDistance(Math.abs(rangeGained), settings.unitOfLength, 1)} ${rangeGained > 0 ? "gained" : "used"}`}
        />
        <StatCard tone="climate" icon="thermometer" label="Outside" value={formatTemp(drive.outsideTempAvgC, settings.unitOfTemperature)} detail={`cabin ${formatTemp(drive.insideTempAvgC, settings.unitOfTemperature)}`} />
        <StatCard tone="efficiency" icon="bolt" label="Peak power" value={formatPower(drive.powerMaxKw)} />
        <StatCard tone="regen" icon="bolt" label="Peak regen" value={formatPower(drive.powerMinKw)} />
        <StatCard tone="climate" icon="chart" label="Ascent" value={formatElevation(drive.ascentM, settings.unitOfLength)} detail={`descent ${formatElevation(drive.descentM, settings.unitOfLength)}`} />
      </div>

      <RouteMap points={drive.points} />

      <DriveCharts
        syncId={`drive-${drive.id}`}
        speedData={speedData}
        socData={socData}
        powerData={powerData}
        elevationData={elevationData}
        speedUnit={settings.unitOfLength === "mi" ? "mph" : "km/h"}
        elevUnit={settings.unitOfLength === "mi" ? "ft" : "m"}
      />
    </div>
  );
}
