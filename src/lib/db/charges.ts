import { cached } from "@/lib/cache";
import { num } from "@/lib/format";
import { sinceMonthsSql } from "./range";
import { localTs, q } from "./pool";

const CHARGE_TTL_MS = 30_000;

export type ChargeRow = {
  id: number; start_date: Date; end_date: Date | null;
  charge_energy_added: string | null; charge_energy_used: string | null; cost: string | null;
  duration_min: string | number | null; start_battery_level: string | number | null; end_battery_level: string | number | null;
  location: string | null; max_power: string | number | null;
  start_rated_range_km: string | null; end_rated_range_km: string | null;
  outside_temp_avg: string | null;
  max_voltage: string | number | null; fast_charger: boolean | null;
  latitude: string | null; longitude: string | null;
  car_name: string | null;
};

export type ChargeListItem = {
  id: number; startDate: string; endDate: string | null; location: string;
  energyAddedKwh: number | null; energyUsedKwh: number | null; cost: number | null;
  durationMin: number | null; socStart: number | null; socEnd: number | null; maxPowerKw: number | null;
  startRatedRangeKm: number | null; endRatedRangeKm: number | null;
  outsideTempAvgC: number | null;
  maxVoltage: number | null; fastCharger: boolean | null;
  latitude: number | null; longitude: number | null;
  /** DC fast charge heuristic from voltage / power / Tesla flag */
  chargeKind: "DC" | "AC" | null;
  carName: string;
};

export type CurveRow = { date: Date; charger_power: string | number | null; battery_level: string | number | null };
export type CurvePoint = { t: number; power: number | null; soc: number | null };
export type ChargeDetail = ChargeListItem & { points: CurvePoint[] };

export function inferChargeKind(opts: {
  fastCharger: boolean | null;
  maxVoltage: number | null;
  maxPowerKw: number | null;
}): "DC" | "AC" | null {
  if (opts.fastCharger === true) return "DC";
  if (opts.maxVoltage !== null && opts.maxVoltage >= 350) return "DC";
  if (opts.maxPowerKw !== null && opts.maxPowerKw >= 20) return "DC";
  if (opts.maxVoltage !== null || opts.maxPowerKw !== null || opts.fastCharger === false) return "AC";
  return null;
}

export function mapChargeRow(r: ChargeRow): ChargeListItem {
  const maxVoltage = num(r.max_voltage);
  const maxPowerKw = num(r.max_power);
  const fastCharger = r.fast_charger;
  return {
    id: r.id,
    startDate: r.start_date.toISOString(),
    endDate: r.end_date ? r.end_date.toISOString() : null,
    location: r.location ?? "Unknown location",
    energyAddedKwh: num(r.charge_energy_added),
    energyUsedKwh: num(r.charge_energy_used),
    cost: num(r.cost),
    durationMin: num(r.duration_min),
    socStart: num(r.start_battery_level),
    socEnd: num(r.end_battery_level),
    maxPowerKw,
    startRatedRangeKm: num(r.start_rated_range_km),
    endRatedRangeKm: num(r.end_rated_range_km),
    outsideTempAvgC: num(r.outside_temp_avg),
    maxVoltage,
    fastCharger,
    latitude: num(r.latitude),
    longitude: num(r.longitude),
    chargeKind: inferChargeKind({ fastCharger, maxVoltage, maxPowerKw }),
    carName: r.car_name ?? "Car",
  };
}

export function mapCurvePoint(r: CurveRow): CurvePoint {
  return { t: r.date.getTime(), power: num(r.charger_power), soc: num(r.battery_level) };
}

export const CHARGE_SELECT = `
  SELECT cp.id, cp.start_date, cp.end_date, cp.charge_energy_added, cp.charge_energy_used,
         cp.cost, cp.duration_min, cp.start_battery_level, cp.end_battery_level,
         cp.start_rated_range_km, cp.end_rated_range_km, cp.outside_temp_avg,
         COALESCE(g.name, a.city, a.display_name) AS location,
         chagg.max_power, chagg.max_voltage, chagg.fast_charger,
         pos.latitude AS latitude, pos.longitude AS longitude,
         c.name AS car_name
  FROM charging_processes cp
  JOIN cars c ON c.id = cp.car_id
  LEFT JOIN addresses a ON a.id = cp.address_id
  LEFT JOIN geofences g ON g.id = cp.geofence_id
  LEFT JOIN positions pos ON pos.id = cp.position_id
  LEFT JOIN LATERAL (
    SELECT max(ch.charger_power) AS max_power,
           max(ch.charger_voltage) AS max_voltage,
           bool_or(ch.fast_charger_present) AS fast_charger
    FROM charges ch
    WHERE ch.charging_process_id = cp.id
  ) chagg ON true
`;

export async function listCharges(
  page: number,
  opts: { pageSize?: number; carId?: number | null; months?: number | null } = {},
): Promise<{ items: ChargeListItem[]; hasMore: boolean }> {
  const pageSize = opts.pageSize ?? 50;
  const key = `charges:${page}:${pageSize}:${opts.carId ?? "all"}:${opts.months ?? "all"}`;
  return cached(key, CHARGE_TTL_MS, async () => {
    const params: unknown[] = [pageSize + 1, (page - 1) * pageSize];
    const where = ["cp.charge_energy_added > 0.1"];
    if (opts.carId != null) {
      params.push(opts.carId);
      where.push(`cp.car_id = $${params.length}`);
    }
    const rows = await q<ChargeRow>(
      `${CHARGE_SELECT} WHERE ${where.join(" AND ")}${sinceMonthsSql("cp.start_date", opts.months ?? null, params)} ORDER BY cp.start_date DESC LIMIT $1 OFFSET $2`,
      params,
    );
    return { items: rows.slice(0, pageSize).map(mapChargeRow), hasMore: rows.length > pageSize };
  });
}

export type ChargeTotals = {
  sessions: number;
  energyKwh: number;
  cost: number;
  /** Cost divided by energy of priced sessions only; null when none are priced. */
  avgCostPerKwh: number | null;
};

type ChargeTotalsRow = {
  sessions: number;
  energy_kwh: string | number;
  cost: string | number;
  priced_energy_kwh: string | number;
};

export async function getChargeTotals(
  opts: { carId?: number | null; months?: number | null } = {},
): Promise<ChargeTotals> {
  const key = `chargeTotals:${opts.carId ?? "all"}:${opts.months ?? "all"}`;
  return cached(key, CHARGE_TTL_MS, async () => {
    const params: unknown[] = [];
    const where = ["cp.charge_energy_added > 0.1"];
    if (opts.carId != null) {
      params.push(opts.carId);
      where.push(`cp.car_id = $${params.length}`);
    }
    const rows = await q<ChargeTotalsRow>(
      `SELECT count(*)::int AS sessions,
              coalesce(sum(cp.charge_energy_added), 0) AS energy_kwh,
              coalesce(sum(cp.cost), 0) AS cost,
              coalesce(sum(cp.charge_energy_added) FILTER (WHERE cp.cost IS NOT NULL), 0) AS priced_energy_kwh
       FROM charging_processes cp
       WHERE ${where.join(" AND ")}${sinceMonthsSql("cp.start_date", opts.months ?? null, params)}`,
      params,
    );
    const r = rows[0];
    const cost = Number(r?.cost ?? 0);
    const pricedEnergy = Number(r?.priced_energy_kwh ?? 0);
    return {
      sessions: r?.sessions ?? 0,
      energyKwh: Number(r?.energy_kwh ?? 0),
      cost,
      avgCostPerKwh: pricedEnergy > 0 ? cost / pricedEnergy : null,
    };
  });
}

export type ChargeLocationSummary = {
  location: string;
  count: number;
  energyKwh: number;
  cost: number;
  lastCharged: string;
};

export async function listTopChargeLocations(
  opts: { carId?: number | null; months?: number | null; limit?: number } = {},
): Promise<ChargeLocationSummary[]> {
  const limit = Math.max(1, Math.min(opts.limit ?? 8, 50));
  const key = `topChargeLocs:${opts.carId ?? "all"}:${opts.months ?? "all"}:${limit}`;
  return cached(key, CHARGE_TTL_MS, () => loadTopChargeLocations(opts, limit));
}

async function loadTopChargeLocations(
  opts: { carId?: number | null; months?: number | null },
  limit: number,
): Promise<ChargeLocationSummary[]> {
  const params: unknown[] = [];
  const where = ["cp.charge_energy_added > 0.1"];
  if (opts.carId != null) {
    params.push(opts.carId);
    where.push(`cp.car_id = $${params.length}`);
  }
  const monthSql = sinceMonthsSql("cp.start_date", opts.months ?? null, params);
  const locationSql = "COALESCE(g.name, a.city, a.display_name)";
  const rows = await q<{
    location: string | null;
    count: string | number;
    energy: string | number | null;
    cost: string | number | null;
    last_charged: Date;
  }>(
    `SELECT ${locationSql} AS location, COUNT(*) AS count,
            COALESCE(SUM(cp.charge_energy_added), 0) AS energy,
            COALESCE(SUM(cp.cost), 0) AS cost,
            MAX(cp.start_date) AS last_charged
     FROM charging_processes cp
     JOIN cars c ON c.id = cp.car_id
     LEFT JOIN addresses a ON a.id = cp.address_id
     LEFT JOIN geofences g ON g.id = cp.geofence_id
     WHERE ${where.join(" AND ")}${monthSql}
     GROUP BY ${locationSql}
     ORDER BY count DESC, energy DESC
     LIMIT $${params.length + 1}`,
    [...params, limit],
  );
  return rows.map((r) => ({
    location: r.location ?? "Unknown location",
    count: Number(r.count),
    energyKwh: Number(r.energy ?? 0),
    cost: Number(r.cost ?? 0),
    lastCharged: r.last_charged.toISOString(),
  }));
}

export async function getCharge(id: number): Promise<ChargeDetail | null> {
  return cached(`charge:${id}`, CHARGE_TTL_MS, async () => {
    const rows = await q<ChargeRow>(`${CHARGE_SELECT} WHERE cp.id = $1`, [id]);
    if (rows.length === 0) return null;
    const points = await q<CurveRow>(
      `WITH stats AS (
         SELECT count(*)::int AS total, min(date) AS first_date, max(date) AS last_date
         FROM charges WHERE charging_process_id = $1
       )
       SELECT ch.date, ch.charger_power, ch.battery_level
       FROM charges ch
       CROSS JOIN stats s
       WHERE ch.charging_process_id = $1
         AND s.total > 0
         AND (
           ch.date = s.first_date
           OR ch.date = s.last_date
           OR ch.id % GREATEST(1, ceil(s.total::numeric / 500)::int) = 0
         )
       ORDER BY ch.date`,
      [id],
    );
    return { ...mapChargeRow(rows[0]), points: points.map(mapCurvePoint) };
  });
}

/** Charging session count and energy added by local start hour (0-23). */
export async function getChargeHours(
  carId: number,
  months: number | null,
): Promise<{ hour: number; charges: number; energyKwh: number }[]> {
  return cached(`chargeHours:${carId}:${months ?? "all"}`, CHARGE_TTL_MS, async () => {
    const params: unknown[] = [carId];
    const rows = await q<{ hour: number; charges: number; energy_kwh: string | number | null }>(
      `SELECT extract(hour FROM ${localTs("cp.start_date")})::int AS hour,
              count(*)::int AS charges,
              coalesce(sum(cp.charge_energy_added), 0) AS energy_kwh
       FROM charging_processes cp
       WHERE cp.car_id = $1 AND cp.charge_energy_added > 0.1${sinceMonthsSql("cp.start_date", months, params)}
       GROUP BY 1 ORDER BY 1`,
      params,
    );
    return rows.map((r) => ({ hour: Number(r.hour), charges: r.charges, energyKwh: num(r.energy_kwh) ?? 0 }));
  });
}
