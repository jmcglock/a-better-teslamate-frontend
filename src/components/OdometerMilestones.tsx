import EmptyState from "@/components/EmptyState";
import type { OdometerMilestones as Milestones } from "@/lib/db/cars";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const fmtDist = (v: number, unit: string) => `${Math.round(v).toLocaleString("en-US")} ${unit}`;

export default function OdometerMilestones({ data }: { data: Milestones }) {
  const { unit, next, milestones, odometer } = data;
  const recent = [...milestones].reverse();

  return (
    <section className="mt-8">
      <h2 className="mb-3 text-sm font-medium uppercase tracking-[0.14em] text-ink-2">
        Odometer milestones
      </h2>
      {odometer === null ? (
        <EmptyState title="No drives yet" detail="Milestones appear once TeslaMate logs drives." icon="◎" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-5">
            <p className="text-[11px] uppercase tracking-[0.16em] text-ink-2">Next · {fmtDist(next.distance, unit)}</p>
            <p className="mt-2 font-[family-name:var(--font-cond)] text-3xl font-semibold tracking-tight">
              {next.eta ? fmtDate(next.eta) : "—"}
            </p>
            <p className="mt-1 text-xs text-ink-2">
              {fmtDist(next.remaining, unit)} to go
              {next.perDay !== null
                ? ` · ${next.perDay.toFixed(1)} ${unit}/day over ${next.paceDays} days`
                : ` · no drives in the last ${next.paceDays || 90} days`}
            </p>
            <p className="mt-1 text-xs text-ink-2">Odometer {fmtDist(odometer, unit)}</p>
          </div>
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
