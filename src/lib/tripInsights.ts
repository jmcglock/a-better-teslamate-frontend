import { KM_PER_MI, type LengthUnit } from "@/lib/format";

/** Upper bucket edges in display units; the last bucket is open-ended. */
const DISTANCE_EDGES: Record<LengthUnit, number[]> = {
  km: [5, 10, 25, 50, 100, 200],
  mi: [3, 5, 10, 25, 50, 100],
};

export type DistanceBucketDef = { label: string; minKm: number; maxKm: number | null };

/** Trip length buckets with round edges in the display unit, expressed in km for SQL. */
export function tripDistanceBuckets(unit: LengthUnit): DistanceBucketDef[] {
  const edges = DISTANCE_EDGES[unit] ?? DISTANCE_EDGES.km;
  const toKm = (v: number) => (unit === "mi" ? v * KM_PER_MI : v);
  const out: DistanceBucketDef[] = [];
  let prev = 0;
  for (const edge of edges) {
    out.push({ label: `${prev}–${edge}`, minKm: toKm(prev), maxKm: toKm(edge) });
    prev = edge;
  }
  out.push({ label: `${prev}+`, minKm: toKm(prev), maxKm: null });
  return out;
}

/** Lower edges (km) for Postgres `width_bucket(distance, edges)`; bucket n maps to index n-1. */
export function tripBucketEdgesKm(buckets: readonly DistanceBucketDef[]): number[] {
  return buckets.map((b) => b.minKm);
}

export type DistanceBucketRow = { bucket: number; trips: number; distanceKm: number };
export type DistanceHistogramBar = { label: string; trips: number; distanceKm: number };

/** Every bucket in order, zero-filled, from sparse `width_bucket` rows. */
export function fillDistanceHistogram(
  buckets: readonly DistanceBucketDef[],
  rows: readonly DistanceBucketRow[],
): DistanceHistogramBar[] {
  const bars = buckets.map((b) => ({ label: b.label, trips: 0, distanceKm: 0 }));
  for (const r of rows) {
    const i = Math.min(Math.max(r.bucket, 1), bars.length) - 1;
    bars[i].trips += r.trips;
    bars[i].distanceKm += r.distanceKm;
  }
  return bars;
}

export type HourRow = { hour: number; drives: number; driveMin: number; charges: number; energyKwh: number };
export type HourBar = HourRow & { label: string };

export function hourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? "a" : "p";
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}${suffix}`;
}

/** Merge per-hour drive and charge rows into 24 zero-filled slots. */
export function fillHours(
  drives: readonly { hour: number; drives: number; driveMin: number }[],
  charges: readonly { hour: number; charges: number; energyKwh: number }[],
): HourBar[] {
  const out: HourBar[] = Array.from({ length: 24 }, (_, hour) => ({
    hour, label: hourLabel(hour), drives: 0, driveMin: 0, charges: 0, energyKwh: 0,
  }));
  for (const d of drives) {
    if (d.hour < 0 || d.hour > 23) continue;
    out[d.hour].drives += d.drives;
    out[d.hour].driveMin += d.driveMin;
  }
  for (const c of charges) {
    if (c.hour < 0 || c.hour > 23) continue;
    out[c.hour].charges += c.charges;
    out[c.hour].energyKwh += c.energyKwh;
  }
  return out;
}

export const DAY_PERIODS = [
  { key: "night", label: "Night", from: 0, to: 6 },
  { key: "morning", label: "Morning", from: 6, to: 12 },
  { key: "afternoon", label: "Afternoon", from: 12, to: 18 },
  { key: "evening", label: "Evening", from: 18, to: 24 },
] as const;

export type PeriodShare = {
  key: (typeof DAY_PERIODS)[number]["key"];
  label: string;
  hours: string;
  drives: number;
  drivePct: number;
  charges: number;
  chargePct: number;
  energyKwh: number;
};

export function summarizePeriods(hours: readonly HourRow[]): PeriodShare[] {
  const totalDrives = hours.reduce((s, h) => s + h.drives, 0);
  const totalCharges = hours.reduce((s, h) => s + h.charges, 0);
  return DAY_PERIODS.map((p) => {
    const slice = hours.filter((h) => h.hour >= p.from && h.hour < p.to);
    const drives = slice.reduce((s, h) => s + h.drives, 0);
    const charges = slice.reduce((s, h) => s + h.charges, 0);
    return {
      key: p.key,
      label: p.label,
      hours: `${hourLabel(p.from)}–${hourLabel(p.to)}`,
      drives,
      drivePct: totalDrives > 0 ? (drives / totalDrives) * 100 : 0,
      charges,
      chargePct: totalCharges > 0 ? (charges / totalCharges) * 100 : 0,
      energyKwh: slice.reduce((s, h) => s + h.energyKwh, 0),
    };
  });
}

/** Hour with the most events; ties go to the earliest hour. Null when empty. */
export function peakHour(hours: readonly HourRow[], key: "drives" | "charges"): number | null {
  let best: number | null = null;
  let max = 0;
  for (const h of hours) {
    if (h[key] > max) {
      max = h[key];
      best = h.hour;
    }
  }
  return best;
}

/** Most frequent bucket label, or null when there are no trips. */
export function commonTripLength(bars: readonly DistanceHistogramBar[]): string | null {
  let best: DistanceHistogramBar | null = null;
  for (const b of bars) if (b.trips > 0 && (!best || b.trips > best.trips)) best = b;
  return best?.label ?? null;
}

/** Share of trips (0-100) shorter than `km`, counting only whole buckets below it. */
export function shareOfTripsUnder(
  buckets: readonly DistanceBucketDef[],
  bars: readonly DistanceHistogramBar[],
  km: number,
): number | null {
  const total = bars.reduce((s, b) => s + b.trips, 0);
  if (total === 0) return null;
  let under = 0;
  buckets.forEach((b, i) => {
    if (b.maxKm !== null && b.maxKm <= km + 1e-9) under += bars[i]?.trips ?? 0;
  });
  return (under / total) * 100;
}
