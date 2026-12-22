import EmptyState from "@/components/EmptyState";
import StatCard from "@/components/StatCard";
import { formatCost, formatEnergy } from "@/lib/format";
import type { PlaceSpendRollup } from "@/lib/db/locations";

export default function ChargePlaceSpend({
  rollup,
  currency,
}: {
  rollup: PlaceSpendRollup;
  currency: string;
}) {
  const rows = rollup.other ? [...rollup.ranked, rollup.other] : rollup.ranked;
  const priced = rows.some((place) => (place.cost ?? 0) > 0);

  return (
    <section className="mt-8">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-2">
        {priced ? "Charge spend by place" : "Charging by place"}
      </h2>
      {rollup.home && (
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <StatCard
            tone={priced ? "cost" : "charge-ac"} icon="pin" label="Home"
            value={priced ? formatCost(rollup.home.cost, currency) : formatEnergy(rollup.home.energyKwh)}
            detail={`${priced ? `${formatEnergy(rollup.home.energyKwh)} · ` : ""}${rollup.home.visits}×`}
          />
          <StatCard
            tone={priced ? "cost" : "charge-ac"} icon="route" label="Away"
            value={priced ? formatCost(rollup.away.cost, currency) : formatEnergy(rollup.away.energyKwh)}
            detail={`${priced ? `${formatEnergy(rollup.away.energyKwh)} · ` : ""}${rollup.away.visits}×`}
          />
        </div>
      )}
      {rows.length === 0 ? (
        <EmptyState
          title="No charge locations in this range"
          detail="Sessions in the selected window will rank here."
          icon="⌁"
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
          {rows.map((place) => (
            <li key={place.location} className="list-row">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{place.location}</span>
              <span className="text-sm text-ink-2">{place.visits}×</span>
              <span className="text-sm">{formatEnergy(place.energyKwh)}</span>
              {priced && <span className="text-sm">{formatCost(place.cost, currency)}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
