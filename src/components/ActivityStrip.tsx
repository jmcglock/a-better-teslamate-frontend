import Link from "next/link";
import Chip from "@/components/Chip";
import Icon, { type IconName } from "@/components/Icon";
import { toneVar, type Tone } from "@/lib/tone";
import type { CarActivity } from "@/lib/db/activity";
import type { Settings } from "@/lib/db/settings";
import { formatCost, formatDistance, formatEnergy, formatDuration, shortPlace } from "@/lib/format";

function Total({ tone, icon, label, value, detail }: { tone: Tone; icon: IconName; label: string; value: string; detail?: string }) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs" style={{ color: toneVar(tone) }}>
        <Icon name={icon} className="h-3.5 w-3.5" />
        {label}
      </p>
      <p className="mt-0.5 font-[family-name:var(--font-cond)] text-lg font-semibold tabular-nums">{value}</p>
      {detail && <p className="text-[11px] text-ink-2">{detail}</p>}
    </div>
  );
}

function TotalsCard({
  title, distanceKm, energyKwh, cost, driveCount, chargeCount, settings, currency,
}: {
  title: string;
  distanceKm: number;
  energyKwh: number;
  cost: number | null;
  driveCount: number;
  chargeCount: number;
  settings: Settings;
  currency: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <p className="text-[11px] uppercase tracking-[0.14em] text-ink-2">{title}</p>
      <div className={`mt-3 grid gap-3 ${cost ? "grid-cols-3" : "grid-cols-2"}`}>
        <Total tone="drive" icon="route" label="Driven" value={formatDistance(distanceKm, settings.unitOfLength, 1)} detail={`${driveCount} drive${driveCount === 1 ? "" : "s"}`} />
        <Total tone="charge-ac" icon="bolt" label="Charged" value={formatEnergy(energyKwh)} detail={`${chargeCount} session${chargeCount === 1 ? "" : "s"}`} />
        {cost ? <Total tone="cost" icon="coin" label="Spend" value={formatCost(cost, currency)} /> : null}
      </div>
    </div>
  );
}

export default function ActivityStrip({
  activity, settings, currency = "$",
}: {
  activity: CarActivity;
  settings: Settings;
  currency?: string;
}) {
  const { lastDrive: d, lastCharge: c, today, week } = activity;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <TotalsCard
          title="Today"
          distanceKm={today.distanceKm}
          energyKwh={today.energyAddedKwh}
          cost={today.cost}
          driveCount={today.driveCount}
          chargeCount={today.chargeCount}
          settings={settings}
          currency={currency}
        />
        <TotalsCard
          title="This week"
          distanceKm={week.distanceKm}
          energyKwh={week.energyAddedKwh}
          cost={week.cost}
          driveCount={week.driveCount}
          chargeCount={week.chargeCount}
          settings={settings}
          currency={currency}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-panel p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] uppercase tracking-[0.14em] text-ink-2">Last drive</p>
            {d && (
              <Link href={`/drives/${d.id}`} className="text-xs text-ink-2 hover:text-ink">
                Details →
              </Link>
            )}
          </div>
          {d ? (
            <>
              <p className="mt-2 truncate text-sm font-medium">
                {shortPlace(d.startLabel)} → {shortPlace(d.endLabel)}
              </p>
              <p className="mt-1 font-[family-name:var(--font-mono)] text-xs text-ink-2">
                {new Date(d.startDate).toLocaleString("en-US", {
                  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
                })}
                {" · "}
                {formatDistance(d.distanceKm, settings.unitOfLength)}
                {" · "}
                {formatDuration(d.durationMin)}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-2">No drives yet</p>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-panel p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] uppercase tracking-[0.14em] text-ink-2">Last charge</p>
            {c && (
              <Link href={`/charges/${c.id}`} className="text-xs text-ink-2 hover:text-ink">
                Details →
              </Link>
            )}
          </div>
          {c ? (
            <>
              <p className="mt-2 truncate text-sm font-medium">{shortPlace(c.location)}</p>
              <p className="mt-1 font-[family-name:var(--font-mono)] text-xs text-ink-2">
                {new Date(c.startDate).toLocaleString("en-US", {
                  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
                })}
                {" · "}
                {formatEnergy(c.energyAddedKwh)}
                {c.cost !== null && ` · ${formatCost(c.cost, currency)}`}
                {c.chargeKind && <> <Chip tone={c.chargeKind === "DC" ? "charge-dc" : "charge-ac"}>{c.chargeKind}</Chip></>}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-2">No charges yet</p>
          )}
        </div>
      </div>
    </div>
  );
}
