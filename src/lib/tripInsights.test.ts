import { describe, expect, it } from "vitest";
import { KM_PER_MI } from "@/lib/format";
import {
  commonTripLength,
  fillDistanceHistogram,
  fillHours,
  hourLabel,
  peakHour,
  shareOfTripsUnder,
  summarizePeriods,
  tripBucketEdgesKm,
  tripDistanceBuckets,
} from "@/lib/tripInsights";

describe("tripDistanceBuckets", () => {
  it("uses round km edges with an open last bucket", () => {
    const b = tripDistanceBuckets("km");
    expect(b.map((x) => x.label)).toEqual(["0–5", "5–10", "10–25", "25–50", "50–100", "100–200", "200+"]);
    expect(b[0].minKm).toBe(0);
    expect(b.at(-1)?.maxKm).toBeNull();
    expect(tripBucketEdgesKm(b)).toEqual([0, 5, 10, 25, 50, 100, 200]);
  });

  it("converts mile edges to km for SQL", () => {
    const b = tripDistanceBuckets("mi");
    expect(b[0].label).toBe("0–3");
    expect(b[1].minKm).toBeCloseTo(3 * KM_PER_MI);
    expect(b.at(-1)?.label).toBe("100+");
  });
});

describe("fillDistanceHistogram", () => {
  const buckets = tripDistanceBuckets("km");

  it("zero-fills and maps width_bucket indexes", () => {
    const bars = fillDistanceHistogram(buckets, [
      { bucket: 1, trips: 4, distanceKm: 10 },
      { bucket: 3, trips: 2, distanceKm: 30 },
      { bucket: 7, trips: 1, distanceKm: 250 },
    ]);
    expect(bars).toHaveLength(7);
    expect(bars.map((b) => b.trips)).toEqual([4, 0, 2, 0, 0, 0, 1]);
    expect(bars[6].distanceKm).toBe(250);
  });

  it("clamps out-of-range buckets", () => {
    const bars = fillDistanceHistogram(buckets, [
      { bucket: 0, trips: 1, distanceKm: 0 },
      { bucket: 9, trips: 2, distanceKm: 900 },
    ]);
    expect(bars[0].trips).toBe(1);
    expect(bars[6].trips).toBe(2);
  });

  it("finds the most common length and short-trip share", () => {
    const bars = fillDistanceHistogram(buckets, [
      { bucket: 1, trips: 3, distanceKm: 6 },
      { bucket: 2, trips: 5, distanceKm: 35 },
      { bucket: 4, trips: 2, distanceKm: 80 },
    ]);
    expect(commonTripLength(bars)).toBe("5–10");
    expect(shareOfTripsUnder(buckets, bars, 10)).toBeCloseTo(80);
  });

  it("returns null summaries when empty", () => {
    const bars = fillDistanceHistogram(buckets, []);
    expect(commonTripLength(bars)).toBeNull();
    expect(shareOfTripsUnder(buckets, bars, 10)).toBeNull();
  });
});

describe("hours", () => {
  it("labels 12-hour clock", () => {
    expect(hourLabel(0)).toBe("12a");
    expect(hourLabel(9)).toBe("9a");
    expect(hourLabel(12)).toBe("12p");
    expect(hourLabel(23)).toBe("11p");
    expect(hourLabel(24)).toBe("12a");
  });

  it("merges drive and charge rows into 24 slots", () => {
    const hours = fillHours(
      [{ hour: 8, drives: 3, driveMin: 60 }, { hour: 17, drives: 4, driveMin: 90 }, { hour: 30, drives: 9, driveMin: 1 }],
      [{ hour: 23, charges: 5, energyKwh: 120 }, { hour: 8, charges: 1, energyKwh: 10 }],
    );
    expect(hours).toHaveLength(24);
    expect(hours[8]).toMatchObject({ label: "8a", drives: 3, driveMin: 60, charges: 1, energyKwh: 10 });
    expect(hours[23].charges).toBe(5);
    expect(hours.reduce((s, h) => s + h.drives, 0)).toBe(7);
    expect(peakHour(hours, "drives")).toBe(17);
    expect(peakHour(hours, "charges")).toBe(23);
  });

  it("summarizes periods with shares", () => {
    const hours = fillHours(
      [{ hour: 7, drives: 2, driveMin: 30 }, { hour: 13, drives: 1, driveMin: 10 }, { hour: 19, drives: 1, driveMin: 10 }],
      [{ hour: 2, charges: 3, energyKwh: 90 }, { hour: 20, charges: 1, energyKwh: 20 }],
    );
    const p = summarizePeriods(hours);
    expect(p.map((x) => x.key)).toEqual(["night", "morning", "afternoon", "evening"]);
    expect(p[1]).toMatchObject({ drives: 2, drivePct: 50, hours: "6a–12p" });
    expect(p[0]).toMatchObject({ charges: 3, chargePct: 75, energyKwh: 90 });
    expect(p[3].hours).toBe("6p–12a");
  });

  it("handles no data", () => {
    const hours = fillHours([], []);
    expect(peakHour(hours, "drives")).toBeNull();
    expect(summarizePeriods(hours).every((p) => p.drivePct === 0 && p.chargePct === 0)).toBe(true);
  });
});
