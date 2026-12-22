import EmptyState from "@/components/EmptyState";
import StatCard from "@/components/StatCard";
import type { OdometerMilestones as Milestones } from "@/lib/db/cars";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const fmtDist = (v: number, unit: string) => `${Math.round(v).toLocaleString("en-US")} ${unit}`;

export default function OdometerMilestones({ data }: { data: Milestones }) {
  const { unit, next, milestones, odometer } = data;
  const recent = [...milestones].reverse();

  return (
    <section className="mt-8">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-2">
        Odometer milestones
      </h2>
      {odometer === null ? (
        <EmptyState title="No drives yet" detail="Milestones appear once TeslaMate logs drives." icon="◎" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <StatCard
            tone="drive" icon="gauge" label={`Next · ${fmtDist(next.distance, unit)}`}
            value={next.eta ? fmtDate(next.eta) : "–"}
            detail={
              <>
                {fmtDist(next.remaining, unit)} to go
                {next.perDay !== null
                  ? ` · ${next.perDay.toFixed(1)} ${unit}/day over ${next.paceDays} days`
                  : ` · no drives in the last ${next.paceDays || 90} days`}
                <span className="mt-1 block">Odometer {fmtDist(odometer, unit)}</span>
              </>
            }
          />
          {recent.length === 0 ? (
            <EmptyState
              title="No milestones logged yet"
              detail={`Each ${fmtDist(data.step, unit)} crossed while TeslaMate was recording lands here.`}
              icon="◎"
            />
          ) : (
            <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-2xl border border-line bg-panel">
              {recent.map((m) => (
                <li key={m.distance} className="list-row">
                  <span className="min-w-0 flex-1 text-sm font-medium">{fmtDist(m.distance, unit)}</span>
                  <span className="text-sm text-ink-2">{fmtDate(m.crossedAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
