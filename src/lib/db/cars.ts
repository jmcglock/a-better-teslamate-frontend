import { cached } from "@/lib/cache";
import { KM_PER_MI, num } from "@/lib/format";
import { q } from "./pool";

export type CarRow = {
  id: number; name: string | null; model: string | null; marketing_name: string | null;
  latitude: string | null; longitude: string | null;
  battery_level: string | number | null; usable_battery_level: string | number | null;
  rated_battery_range_km: string | null; ideal_battery_range_km: string | null;
  odometer: string | number | null; inside_temp: string | null; outside_temp: string | null;
  position_date: Date | null; db_state: string | null;
};

export type CarCard = {
  id: number; name: string; model: string | null; marketingName: string | null;
  state: string; batteryLevel: number | null; usableBatteryLevel: number | null;
  ratedRangeKm: number | null; idealRangeKm: number | null; odometerKm: number | null;
  insideTempC: number | null; outsideTempC: number | null;
  latitude: number | null; longitude: number | null; positionDate: string | null;
};

export function mapCarRow(r: CarRow): CarCard {
  return {
    id: r.id,
    name: r.name ?? `Car ${r.id}`,
    model: r.model,
    marketingName: r.marketing_name,
    state: r.db_state ?? "offline",
    batteryLevel: num(r.battery_level),
    usableBatteryLevel: num(r.usable_battery_level),
    ratedRangeKm: num(r.rated_battery_range_km),
    idealRangeKm: num(r.ideal_battery_range_km),
    odometerKm: num(r.odometer),
    insideTempC: num(r.inside_temp),
    outsideTempC: num(r.outside_temp),
    latitude: num(r.latitude),
    longitude: num(r.longitude),
    positionDate: r.position_date ? r.position_date.toISOString() : null,
  };
}

export async function listCarCards(): Promise<CarCard[]> {
  return cached("carCards", 15_000, async () => {
    const rows = await q<CarRow>(`
      SELECT c.id, c.name, c.model, c.marketing_name,
             p.latitude, p.longitude, p.battery_level, p.usable_battery_level,
             p.rated_battery_range_km, p.ideal_battery_range_km, p.odometer,
             p.inside_temp, p.outside_temp, p.date AS position_date,
             (SELECT s.state FROM states s WHERE s.car_id = c.id ORDER BY s.start_date DESC LIMIT 1) AS db_state
      FROM cars c
      LEFT JOIN LATERAL (
        -- The range predicate matches TeslaMate's partial (car_id, date) index;
        -- without it this scans every position. Streaming-only rows are skipped.
        SELECT * FROM positions p
        WHERE p.car_id = c.id AND p.ideal_battery_range_km IS NOT NULL
        ORDER BY p.date DESC LIMIT 1
      ) p ON true
      ORDER BY c.display_priority NULLS LAST, c.id
    `);
    return rows.map(mapCarRow);
  });
}

const MILESTONES_TTL_MS = 5 * 60_000;
export const MILESTONE_STEP = 10_000;
export const MILESTONE_PACE_DAYS = 90;
const DAY_MS = 86_400_000;

export type OdometerMilestone = { distance: number; crossedAt: string };

export type OdometerMilestones = {
  unit: "km" | "mi";
  step: number;
  odometer: number | null;
  milestones: OdometerMilestone[];
  next: { distance: number; remaining: number; perDay: number | null; eta: string | null; paceDays: number };
};

export type MilestoneCrossingRow = { m: string | number; crossed_at: Date };
export type MilestonePaceRow = {
  odometer_km: string | number | null;
  pace_km: string | number | null;
  pace_days: string | number | null;
};

/**
 * Pure part of getOdometerMilestones: rows are in km, output is in `unit`.
 * The ETA projects the remaining distance at the recent daily pace.
 */
export function buildOdometerMilestones(
  crossings: MilestoneCrossingRow[],
  pace: MilestonePaceRow | undefined,
  unit: "km" | "mi",
  now = new Date(),
  step = MILESTONE_STEP,
): OdometerMilestones {
  const factor = unit === "mi" ? KM_PER_MI : 1;
  const odometerKm = num(pace?.odometer_km);
  const odometer = odometerKm === null ? null : odometerKm / factor;
  const milestones = crossings
    .map((r) => ({ distance: (num(r.m) ?? 0) * step, crossedAt: r.crossed_at.toISOString() }))
    .filter((m) => m.distance > 0);
  const nextDistance = odometer === null ? step : (Math.floor(odometer / step) + 1) * step;
  const remaining = odometer === null ? step : nextDistance - odometer;
  const paceKm = num(pace?.pace_km);
  const paceDays = num(pace?.pace_days);
  const perDay = paceKm !== null && paceDays !== null && paceDays >= 1 && paceKm > 0
    ? paceKm / factor / paceDays
    : null;
  const eta = perDay !== null && odometer !== null
    ? new Date(now.getTime() + (remaining / perDay) * DAY_MS).toISOString()
    : null;
  return {
    unit,
    step,
    odometer,
    milestones,
    next: { distance: nextDistance, remaining, perDay, eta, paceDays: Math.round(paceDays ?? 0) },
  };
}

export async function getOdometerMilestones(
  carId: number,
  unit: "km" | "mi",
): Promise<OdometerMilestones> {
  return cached(`odoMilestones:${carId}:${unit}`, MILESTONES_TTL_MS, async () => {
    const stepKm = MILESTONE_STEP * (unit === "mi" ? KM_PER_MI : 1);
    // A drive crosses milestone m when its start/end odometer straddle m * step.
    const [crossings, paceRows] = await Promise.all([
      q<MilestoneCrossingRow>(`
        SELECT g.m, min(d.end_date) AS crossed_at
        FROM drives d
        CROSS JOIN LATERAL generate_series(
          floor(d.start_km / $2::float8)::int + 1, floor(d.end_km / $2::float8)::int
        ) AS g(m)
        WHERE d.car_id = $1 AND d.start_km IS NOT NULL AND d.end_km > d.start_km AND d.end_date IS NOT NULL
        GROUP BY g.m ORDER BY g.m
      `, [carId, stepKm]),
      // Pace covers the last 90 days, or less when history is younger than that.
      q<MilestonePaceRow>(`
        SELECT (SELECT max(end_km) FROM drives WHERE car_id = $1) AS odometer_km,
               max(end_km) - min(start_km) AS pace_km,
               extract(epoch FROM now() AT TIME ZONE 'UTC' - greatest(
                 (SELECT min(start_date) FROM drives WHERE car_id = $1),
                 now() AT TIME ZONE 'UTC' - $2::int * interval '1 day'
               )) / 86400 AS pace_days
        FROM drives
        WHERE car_id = $1 AND start_date >= now() AT TIME ZONE 'UTC' - $2::int * interval '1 day'
      `, [carId, MILESTONE_PACE_DAYS]),
    ]);
    return buildOdometerMilestones(crossings, paceRows[0], unit);
  });
}
