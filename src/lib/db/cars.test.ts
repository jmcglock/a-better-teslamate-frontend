import { describe, expect, it } from "vitest";
import { buildOdometerMilestones, mapCarRow, type CarRow } from "@/lib/db/cars";

const row: CarRow = {
  id: 1, name: "Panther", model: "3", marketing_name: "LR AWD",
  latitude: "37.4", longitude: "-122.1", battery_level: 72, usable_battery_level: 71,
  rated_battery_range_km: "312.5", ideal_battery_range_km: "330.1", odometer: 34567.2,
  inside_temp: "21.5", outside_temp: "18.0",
  position_date: new Date("2026-07-10T15:00:00Z"), db_state: "online",
};

describe("mapCarRow", () => {
  it("converts decimal strings and dates", () => {
    const c = mapCarRow(row);
    expect(c.ratedRangeKm).toBeCloseTo(312.5);
    expect(c.latitude).toBeCloseTo(37.4);
    expect(c.positionDate).toBe("2026-07-10T15:00:00.000Z");
    expect(c.state).toBe("online");
    expect(c.batteryLevel).toBe(72);
    expect(c.usableBatteryLevel).toBe(71);
    expect(c.idealRangeKm).toBeCloseTo(330.1);
    expect(c.longitude).toBeCloseTo(-122.1);
    expect(c.odometerKm).toBe(34567.2);
    expect(c.model).toBe("3");
    expect(c.marketingName).toBe("LR AWD");
    expect(c.outsideTempC).toBeCloseTo(18.0);
  });
  it("nulls survive", () => {
    const c = mapCarRow({ ...row, inside_temp: null, position_date: null, db_state: null });
    expect(c.insideTempC).toBeNull();
    expect(c.positionDate).toBeNull();
    expect(c.state).toBe("offline");
  });
  it("name null falls back to Car 1", () => {
    const c = mapCarRow({ ...row, name: null });
    expect(c.name).toBe("Car 1");
  });
  it("coerces numeric strings from node-pg", () => {
    const c = mapCarRow({
      ...row,
      battery_level: "72",
      usable_battery_level: "0",
      odometer: "34567.2",
    });
    expect(c.batteryLevel).toBe(72);
    expect(c.usableBatteryLevel).toBe(0);
    expect(c.odometerKm).toBe(34567.2);
  });
});

describe("buildOdometerMilestones", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  const crossings = [
    { m: "1", crossed_at: new Date("2024-03-01T12:00:00Z") },
    { m: 2, crossed_at: new Date("2025-01-15T08:00:00Z") },
  ];

  it("lists crossed milestones and projects the next one from pace", () => {
    const r = buildOdometerMilestones(crossings, { odometer_km: "25000", pace_km: "4500", pace_days: "90" }, "km", now);
    expect(r.milestones).toEqual([
      { distance: 10000, crossedAt: "2024-03-01T12:00:00.000Z" },
      { distance: 20000, crossedAt: "2025-01-15T08:00:00.000Z" },
    ]);
    expect(r.odometer).toBe(25000);
    expect(r.next.distance).toBe(30000);
    expect(r.next.remaining).toBe(5000);
    expect(r.next.perDay).toBeCloseTo(50);
    expect(r.next.eta).toBe("2027-03-11T00:00:00.000Z");
    expect(r.next.paceDays).toBe(90);
  });

  it("converts km to miles", () => {
    const r = buildOdometerMilestones([], { odometer_km: 16093.44, pace_km: 1609.344, pace_days: 100 }, "mi", now);
    expect(r.odometer).toBeCloseTo(10000);
    expect(r.next.distance).toBe(20000);
    expect(r.next.remaining).toBeCloseTo(10000);
    expect(r.next.perDay).toBeCloseTo(10);
  });

  it("has no ETA without recent driving", () => {
    const r = buildOdometerMilestones(crossings, { odometer_km: 25000, pace_km: null, pace_days: 90 }, "km", now);
    expect(r.next.perDay).toBeNull();
    expect(r.next.eta).toBeNull();
  });

  it("ignores pace windows shorter than a day", () => {
    const r = buildOdometerMilestones([], { odometer_km: 500, pace_km: 50, pace_days: 0.2 }, "km", now);
    expect(r.next.perDay).toBeNull();
  });

  it("handles a car with no drives", () => {
    const r = buildOdometerMilestones([], undefined, "km", now);
    expect(r.odometer).toBeNull();
    expect(r.milestones).toEqual([]);
    expect(r.next.eta).toBeNull();
  });
});
