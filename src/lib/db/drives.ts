import { cached } from "@/lib/cache";
import { num } from "@/lib/format";
import { sinceMonthsSql } from "./range";
import type { DistanceBucketRow } from "@/lib/tripInsights";
import { localTs, q } from "./pool";

const DRIVE_TTL_MS = 30_000;

export type DriveRow = {
  id: number; start_date: Date; end_date: Date | null;
  distance: string | number | null; duration_min: string | number | null; speed_max: string | number | null;
  range_used_km: string | null; start_label: string | null; end_label: string | null;
  outside_temp_avg: string | null; inside_temp_avg: string | null;
  power_max: string | number | null; power_min: string | number | null;
  ascent: string | number | null; descent: string | number | null;
  start_rated_range_km: string | null; end_rated_range_km: string | null;
  efficiency: string | number | null;
  car_id?: number; car_name: string | null;
};

export type DriveListItem = {
  id: number; startDate: string; endDate: string | null;
  distanceKm: number | null; durationMin: number | null; speedMaxKmh: number | null;
  rangeUsedKm: number | null; startLabel: string; endLabel: string;
  outsideTempAvgC: number | null; insideTempAvgC: number | null;
  powerMaxKw: number | null; powerMinKw: number | null;
  ascentM: number | null; descentM: number | null;
  startRatedRangeKm: number | null; endRatedRangeKm: number | null;
  /** Wh/km when computable, else null */
  efficiencyWhPerKm: number | null;
  carId: number | null;
  carName: string;
};

export type PointRow = {
  date: Date; speed: string | number | null; battery_level: string | number | null;
  latitude: string; longitude: string;
  elevation: string | number | null; power: string | number | null;
  outside_temp?: string | number | null;
};

export type DrivePoint = {
  t: number; speed: number | null; soc: number | null;
  lat: number | null; lon: number | null;
  elevation: number | null; power: number | null;
  outsideTemp: number | null;
};

export type DriveDetail = DriveListItem & { points: DrivePoint[] };

/** Same cutoff as the drives list. Shorter hops stay off the list and out of the totals. */
export const MIN_LISTED_DRIVE_KM = 0.1;

export type DriveFilterInput = {
  carId: number;
  startDate: Date;
  distanceKm: number | null;
  durationMin: number | null;
};

export type DriveTotals = {
  count: number;
  distanceKm: number;
  durationMin: number;
};

export type DriveTotalsRow = {
  count: string | number | null;
  distance_km: string | number | null;
  duration_min: string | number | null;
};

/** Rows that pass the drives-list filters: distance, optional car, optional window start. */
export function drivesMatchingFilter<T extends DriveFilterInput>(
  drives: readonly T[],
  filter: { carId?: number | null; since?: Date | null },
): T[] {
  return drives.filter((drive) => {
    if (drive.distanceKm === null || !(drive.distanceKm > MIN_LISTED_DRIVE_KM)) return false;
    if (filter.carId != null && drive.carId !== filter.carId) return false;
    if (filter.since != null && drive.startDate < filter.since) return false;
    return true;
  });
}

export function summarizeDrives(drives: readonly DriveFilterInput[]): DriveTotals {
  let distanceKm = 0;
  let durationMin = 0;
  for (const drive of drives) {
    distanceKm += drive.distanceKm ?? 0;
    durationMin += drive.durationMin ?? 0;
  }
  return { count: drives.length, distanceKm, durationMin };
}

export function mapDriveTotals(row: DriveTotalsRow | undefined): DriveTotals {
  return {
    count: num(row?.count) ?? 0,
    distanceKm: num(row?.distance_km) ?? 0,
    durationMin: num(row?.duration_min) ?? 0,
  };
}

export function driveEfficiencyWhPerKm(
  rangeUsedKm: number | null,
  distanceKm: number | null,
  efficiency: number | null,
): number | null {
  if (rangeUsedKm === null || distanceKm === null || efficiency === null) return null;
  if (distanceKm <= 0 || rangeUsedKm <= 0 || efficiency <= 0) return null;
  return (rangeUsedKm * efficiency * 1000) / distanceKm;
}

export function mapDriveRow(r: DriveRow): DriveListItem {
  const rangeUsedKm = num(r.range_used_km);
  const distanceKm = num(r.distance);
  const carEff = num(r.efficiency);
  return {
    id: r.id,
    startDate: r.start_date.toISOString(),
    endDate: r.end_date ? r.end_date.toISOString() : null,
    distanceKm,
    durationMin: num(r.duration_min),
    speedMaxKmh: num(r.speed_max),
    rangeUsedKm,
    startLabel: r.start_label ?? "Unknown location",
    endLabel: r.end_label ?? "Unknown location",
    outsideTempAvgC: num(r.outside_temp_avg),
    insideTempAvgC: num(r.inside_temp_avg),
    powerMaxKw: num(r.power_max),
    powerMinKw: num(r.power_min),
    ascentM: num(r.ascent),
    descentM: num(r.descent),
    startRatedRangeKm: num(r.start_rated_range_km),
    endRatedRangeKm: num(r.end_rated_range_km),
    efficiencyWhPerKm: driveEfficiencyWhPerKm(rangeUsedKm, distanceKm, carEff),
    carId: r.car_id ?? null,
    carName: r.car_name ?? "Car",
  };
}

export function mapDrivePoint(r: PointRow): DrivePoint {
  return {
    t: r.date.getTime(),
    speed: num(r.speed),
    soc: num(r.battery_level),
    lat: num(r.latitude),
    lon: num(r.longitude),
    elevation: num(r.elevation),
    power: num(r.power),
    outsideTemp: num(r.outside_temp),
  };
}

const DRIVE_SELECT = `
  SELECT d.id, d.start_date, d.end_date, d.distance, d.duration_min, d.speed_max,
         (d.start_rated_range_km - d.end_rated_range_km) AS range_used_km,
         d.outside_temp_avg, d.inside_temp_avg, d.power_max, d.power_min,
         d.ascent, d.descent, d.start_rated_range_km, d.end_rated_range_km,
         c.efficiency, d.car_id, c.name AS car_name,
         COALESCE(gs.name, sa.city, sa.display_name) AS start_label,
         COALESCE(ge.name, ea.city, ea.display_name) AS end_label
  FROM drives d
  JOIN cars c ON c.id = d.car_id
  LEFT JOIN addresses sa ON sa.id = d.start_address_id
  LEFT JOIN addresses ea ON ea.id = d.end_address_id
  LEFT JOIN geofences gs ON gs.id = d.start_geofence_id
  LEFT JOIN geofences ge ON ge.id = d.end_geofence_id
`;

type DriveListOpts = { carId?: number | null; months?: number | null };

function driveListWhere(opts: DriveListOpts, params: unknown[]): string {
  const where = [`d.distance > ${MIN_LISTED_DRIVE_KM}`];
  if (opts.carId != null) {
    params.push(opts.carId);
    where.push(`d.car_id = $${params.length}`);
  }
  return `${where.join(" AND ")}${sinceMonthsSql("d.start_date", opts.months ?? null, params)}`;
}

export async function listDrives(
  page: number,
  opts: DriveListOpts & { pageSize?: number } = {},
): Promise<{ items: DriveListItem[]; hasMore: boolean }> {
  const pageSize = opts.pageSize ?? 50;
  const key = `drives:${page}:${pageSize}:${opts.carId ?? "all"}:${opts.months ?? "all"}`;
  return cached(key, DRIVE_TTL_MS, async () => {
    const params: unknown[] = [pageSize + 1, (page - 1) * pageSize];
    const rows = await q<DriveRow>(
      `${DRIVE_SELECT} WHERE ${driveListWhere(opts, params)} ORDER BY d.start_date DESC LIMIT $1 OFFSET $2`,
      params,
    );
    return { items: rows.slice(0, pageSize).map(mapDriveRow), hasMore: rows.length > pageSize };
  });
}

/** Median Wh/km per car over the last 12 months, the yardstick for grading single drives. */
export async function getEfficiencyMedians(): Promise<Record<number, number>> {
  return cached("driveEfficiencyMedians", 60 * 60_000, async () => {
    const rows = await q<{ car_id: number; median: string | number | null }>(
      `SELECT d.car_id,
              percentile_cont(0.5) WITHIN GROUP (
                ORDER BY (d.start_rated_range_km - d.end_rated_range_km) * c.efficiency * 1000 / d.distance
              ) AS median
       FROM drives d
       JOIN cars c ON c.id = d.car_id
       WHERE d.distance > 1
         AND d.start_rated_range_km > d.end_rated_range_km
         AND c.efficiency > 0
         AND d.start_date > (now() AT TIME ZONE 'UTC') - interval '12 months'
       GROUP BY d.car_id`,
    );
    return Object.fromEntries(rows.flatMap((r) => {
      const median = num(r.median);
      return median === null ? [] : [[r.car_id, median]];
    }));
  });
}

/** Count, distance, and driving time for the same car and calendar window as the drives list. */
export async function getDriveTotals(opts: DriveListOpts = {}): Promise<DriveTotals> {
  const key = `driveTotals:${opts.carId ?? "all"}:${opts.months ?? "all"}`;
  return cached(key, DRIVE_TTL_MS, async () => {
    const params: unknown[] = [];
    const rows = await q<DriveTotalsRow>(
      `SELECT count(*)::int AS count,
              coalesce(sum(d.distance), 0) AS distance_km,
              coalesce(sum(d.duration_min), 0) AS duration_min
       FROM drives d
       WHERE ${driveListWhere(opts, params)}`,
      params,
    );
    return mapDriveTotals(rows[0]);
  });
}

export type RoutePointRow = {
  date: Date;
  latitude: string | number | null;
  longitude: string | number | null;
  elevation: string | number | null;
  speed: string | number | null;
};

export type RoutePoint = {
  t: number; lat: number; lon: number;
  elevation: number | null; speed: number | null;
};

export type DriveRoute = {
  id: number; startDate: string; startLabel: string; endLabel: string;
  carName: string; points: RoutePoint[];
};

/** Hard cap on exported track points. Long drives are thinned evenly, keeping both ends. */
export const MAX_ROUTE_POINTS = 20_000;

export function mapRoutePoint(r: RoutePointRow): RoutePoint | null {
  const lat = num(r.latitude);
  const lon = num(r.longitude);
  if (lat === null || lon === null) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { t: r.date.getTime(), lat, lon, elevation: num(r.elevation), speed: num(r.speed) };
}

/** Full-resolution GPS track for export, thinned to at most MAX_ROUTE_POINTS. */
export async function getDriveRoute(id: number): Promise<DriveRoute | null> {
  return cached(`driveRoute:${id}`, DRIVE_TTL_MS, async () => {
    const rows = await q<DriveRow>(`${DRIVE_SELECT} WHERE d.id = $1`, [id]);
    if (rows.length === 0) return null;
    const points = await q<RoutePointRow>(
      `WITH stats AS (
         SELECT count(*)::int AS total, min(date) AS first_date, max(date) AS last_date
         FROM positions WHERE drive_id = $1
       )
       SELECT p.date, p.latitude, p.longitude, p.elevation, p.speed
       FROM positions p
       CROSS JOIN stats s
       WHERE p.drive_id = $1
         AND s.total > 0
         AND (
           p.date = s.first_date
           OR p.date = s.last_date
           OR p.id % GREATEST(1, ceil(s.total::numeric / $2)::int) = 0
         )
       ORDER BY p.date`,
      [id, MAX_ROUTE_POINTS],
    );
    const drive = mapDriveRow(rows[0]);
    return {
      id: drive.id,
      startDate: drive.startDate,
      startLabel: drive.startLabel,
      endLabel: drive.endLabel,
      carName: drive.carName,
      points: points.map(mapRoutePoint).filter((p): p is RoutePoint => p !== null),
    };
  });
}

export async function getDrive(id: number): Promise<DriveDetail | null> {
  return cached(`drive:${id}`, DRIVE_TTL_MS, async () => {
    const rows = await q<DriveRow>(`${DRIVE_SELECT} WHERE d.id = $1`, [id]);
    if (rows.length === 0) return null;
    const points = await q<PointRow>(
      `WITH stats AS (
         SELECT count(*)::int AS total, min(date) AS first_date, max(date) AS last_date
         FROM positions WHERE drive_id = $1
       )
       SELECT p.date, p.speed, p.battery_level, p.latitude, p.longitude, p.elevation, p.power, p.outside_temp
       FROM positions p
       CROSS JOIN stats s
       WHERE p.drive_id = $1
         AND s.total > 0
         AND (
           p.date = s.first_date
           OR p.date = s.last_date
           OR p.id % GREATEST(1, ceil(s.total::numeric / 500)::int) = 0
         )
       ORDER BY p.date`,
      [id],
    );
    return { ...mapDriveRow(rows[0]), points: points.map(mapDrivePoint) };
  });
}

export type CompareMetricKind = "distance" | "duration" | "efficiency" | "speed" | "elevation" | "temp";

export type CompareMetric = {
  key: string;
  label: string;
  kind: CompareMetricKind;
  a: number | null;
  b: number | null;
  /** b − a, null when either side is missing */
  delta: number | null;
};

/** Elapsed-minute overlay row; each row carries one drive's sample, the other side is left undefined. */
export type OverlayRow = { m: number; a?: number | null; b?: number | null };

export type DriveComparison = { a: DriveDetail; b: DriveDetail };

/** Positive integer drive id from a query param, else null. */
export function parseDriveId(raw: string | string[] | undefined): number | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (v === undefined || !/^\d+$/.test(v)) return null;
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function driveAvgSpeedKmh(d: Pick<DriveListItem, "distanceKm" | "durationMin">): number | null {
  if (d.distanceKm === null || !d.durationMin || d.durationMin <= 0) return null;
  return (d.distanceKm / d.durationMin) * 60;
}

export function compareDriveMetrics(a: DriveListItem, b: DriveListItem): CompareMetric[] {
  const rows: [string, string, CompareMetricKind, (d: DriveListItem) => number | null][] = [
    ["distance", "Distance", "distance", (d) => d.distanceKm],
    ["duration", "Duration", "duration", (d) => d.durationMin],
    ["efficiency", "Efficiency", "efficiency", (d) => d.efficiencyWhPerKm],
    ["rangeUsed", "Rated range used", "distance", (d) => d.rangeUsedKm],
    ["avgSpeed", "Avg speed", "speed", driveAvgSpeedKmh],
    ["maxSpeed", "Max speed", "speed", (d) => d.speedMaxKmh],
    ["ascent", "Ascent", "elevation", (d) => d.ascentM],
    ["descent", "Descent", "elevation", (d) => d.descentM],
    ["outsideTemp", "Outside temp", "temp", (d) => d.outsideTempAvgC],
    ["cabinTemp", "Cabin temp", "temp", (d) => d.insideTempAvgC],
  ];
  return rows.map(([key, label, kind, pick]) => {
    const va = pick(a);
    const vb = pick(b);
    return { key, label, kind, a: va, b: vb, delta: va === null || vb === null ? null : vb - va };
  });
}

/**
 * Merge two drives' samples onto a shared elapsed-minutes axis so their curves overlay.
 * `pick` converts each point to the plotted value (unit conversion happens there).
 */
export function overlaySeries(
  a: readonly DrivePoint[],
  b: readonly DrivePoint[],
  pick: (p: DrivePoint) => number | null,
): OverlayRow[] {
  const rows: OverlayRow[] = [];
  const add = (points: readonly DrivePoint[], side: "a" | "b") => {
    if (points.length === 0) return;
    const t0 = points[0].t;
    for (const p of points) {
      const v = pick(p);
      if (v === null) continue;
      rows.push({ m: Math.round(((p.t - t0) / 60_000) * 100) / 100, [side]: v });
    }
  };
  add(a, "a");
  add(b, "b");
  return rows.sort((x, y) => x.m - y.m);
}

export function hasOverlayData(rows: readonly OverlayRow[]): boolean {
  return rows.some((r) => r.a != null || r.b != null);
}

export async function getDriveComparison(idA: number, idB: number): Promise<DriveComparison | null> {
  const [a, b] = await Promise.all([getDrive(idA), getDrive(idB)]);
  return a && b ? { a, b } : null;
}

export type TripDistanceSummary = {
  rows: DistanceBucketRow[];
  trips: number;
  medianKm: number | null;
};

/** Trip counts per distance bucket (lower edges in km) plus the median trip length. */
export async function getTripDistanceHistogram(
  carId: number,
  months: number | null,
  edgesKm: readonly number[],
): Promise<TripDistanceSummary> {
  const key = `tripHistogram:${carId}:${months ?? "all"}:${edgesKm.map((e) => e.toFixed(2)).join(",")}`;
  return cached(key, DRIVE_TTL_MS, async () => {
    const params: unknown[] = [edgesKm];
    const where = driveListWhere({ carId, months }, params);
    // Postgres rejects a bound parameter the query never references, so the median query gets its own list.
    const statParams: unknown[] = [];
    const statWhere = driveListWhere({ carId, months }, statParams);
    const [bucketRows, statRows] = await Promise.all([
      q<{ bucket: number; trips: number; distance_km: string | number | null }>(
        `SELECT width_bucket(d.distance::float8, $1::float8[]) AS bucket,
                count(*)::int AS trips,
                sum(d.distance) AS distance_km
         FROM drives d
         WHERE ${where}
         GROUP BY 1 ORDER BY 1`,
        params,
      ),
      q<{ trips: number; median_km: string | number | null }>(
        `SELECT count(*)::int AS trips,
                percentile_cont(0.5) WITHIN GROUP (ORDER BY d.distance) AS median_km
         FROM drives d
         WHERE ${statWhere}`,
        statParams,
      ),
    ]);
    return {
      rows: bucketRows.map((r) => ({ bucket: Number(r.bucket), trips: r.trips, distanceKm: num(r.distance_km) ?? 0 })),
      trips: statRows[0]?.trips ?? 0,
      medianKm: num(statRows[0]?.median_km),
    };
  });
}

/** Drive count and minutes by local start hour (0-23). */
export async function getDriveHours(
  carId: number,
  months: number | null,
): Promise<{ hour: number; drives: number; driveMin: number }[]> {
  return cached(`driveHours:${carId}:${months ?? "all"}`, DRIVE_TTL_MS, async () => {
    const params: unknown[] = [];
    const rows = await q<{ hour: number; drives: number; drive_min: string | number | null }>(
      `SELECT extract(hour FROM ${localTs("d.start_date")})::int AS hour,
              count(*)::int AS drives,
              coalesce(sum(d.duration_min), 0) AS drive_min
       FROM drives d
       WHERE ${driveListWhere({ carId, months }, params)}
       GROUP BY 1 ORDER BY 1`,
      params,
    );
    return rows.map((r) => ({ hour: Number(r.hour), drives: r.drives, driveMin: num(r.drive_min) ?? 0 }));
  });
}
