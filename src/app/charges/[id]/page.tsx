import Chip from "@/components/Chip";
import StatCard from "@/components/StatCard";
import { notFound } from "next/navigation";
import DataUnavailable from "@/components/DataUnavailable";
import MiniMap from "@/components/LazyMiniMap";
import ChargeCharts from "@/components/charts/ChargeCharts";
import { getCharge } from "@/lib/db/charges";
import { getSettings } from "@/lib/db/settings";
import { safe } from "@/lib/db/pool";
import {
  formatCost, formatCostPerKwh, formatDistance, formatDuration, formatEnergy, formatPct, formatPower, formatTemp, shortPlace,
} from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ChargePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const res = await safe(Promise.all([getCharge(id), getSettings()]));
  if (!res.ok) return <DataUnavailable service="database" detail={res.error} />;
  const [charge, settings] = res.data;
  if (!charge) notFound();

  const currency = process.env.CURRENCY ?? "$";
  const rangeGained =
    charge.startRatedRangeKm !== null && charge.endRatedRangeKm !== null
      ? charge.endRatedRangeKm - charge.startRatedRangeKm
      : null;
  const sessionEff =
    charge.energyUsedKwh !== null && charge.energyAddedKwh !== null && charge.energyUsedKwh > 0
      ? (charge.energyAddedKwh / charge.energyUsedKwh) * 100
      : null;

  const chargeTone = charge.chargeKind === "DC" ? "charge-dc" : "charge-ac";

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">Charge at {shortPlace(charge.location)}</h1>
        <p className="mt-1 flex items-center gap-2 font-[family-name:var(--font-mono)] text-xs text-ink-2">
          {new Date(charge.startDate).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
          {charge.chargeKind && <Chip tone={chargeTone}>{charge.chargeKind}</Chip>}
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard
          tone={chargeTone} icon="bolt" label="Added"
          value={formatEnergy(charge.energyAddedKwh)}
          detail={charge.energyUsedKwh === null ? undefined : `${formatEnergy(charge.energyUsedKwh)} from the wall${sessionEff === null ? "" : ` · ${Math.round(sessionEff)}% efficient`}`}
        />
        <StatCard tone="battery" icon="battery" label="Battery" value={`${formatPct(charge.socStart)} → ${formatPct(charge.socEnd)}`} />
        <StatCard tone={chargeTone} icon="gauge" label="Max power" value={formatPower(charge.maxPowerKw)} />
        <StatCard tone={chargeTone} icon="clock" label="Duration" value={formatDuration(charge.durationMin)} />
        <StatCard
          tone="drive" icon="route" label="Rated range"
          value={
            charge.startRatedRangeKm === null && charge.endRatedRangeKm === null
              ? "–"
              : `${formatDistance(charge.startRatedRangeKm, settings.unitOfLength, 0)} → ${formatDistance(charge.endRatedRangeKm, settings.unitOfLength, 0)}`
          }
          detail={rangeGained === null ? undefined : `${rangeGained >= 0 ? "+" : ""}${formatDistance(rangeGained, settings.unitOfLength, 1)}`}
        />
        <StatCard tone="climate" icon="thermometer" label="Outside" value={formatTemp(charge.outsideTempAvgC, settings.unitOfTemperature)} />
        {charge.cost !== null && (
          <StatCard tone="cost" icon="coin" label="Cost" value={formatCost(charge.cost, currency)} detail={formatCostPerKwh(charge.cost, charge.energyAddedKwh, currency)} />
        )}
      </div>

      {charge.latitude !== null && charge.longitude !== null && (
        <div className="h-56 overflow-hidden rounded-2xl border border-line">
          <MiniMap latitude={charge.latitude} longitude={charge.longitude} />
        </div>
      )}

      <ChargeCharts
        syncId={`charge-${charge.id}`}
        kind={charge.chargeKind}
        powerData={charge.points.map((p) => ({ t: p.t, v: p.power }))}
        socData={charge.points.map((p) => ({ t: p.t, v: p.soc }))}
      />
    </div>
  );
}
