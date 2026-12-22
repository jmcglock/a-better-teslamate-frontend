import { describe, expect, it } from "vitest";
import { dayLabel, groupByDay, sumOf } from "./dayGroups";
import { shortPlace } from "./format";

const at = (y: number, m: number, d: number, h: number) => ({ startDate: new Date(y, m - 1, d, h).toISOString() });

describe("groupByDay", () => {
  const items = [at(2026, 7, 20, 18), at(2026, 7, 20, 8), at(2026, 7, 19, 23)];

  it("splits by local day in order", () => {
    const groups = groupByDay(items, { page: 1, hasMore: false });
    expect(groups.map((g) => [g.day, g.items.length, g.complete])).toEqual([
      ["2026-07-20", 2, true],
      ["2026-07-19", 1, true],
    ]);
  });

  it("marks days that may continue on another page", () => {
    const flags = (page: number, hasMore: boolean) => groupByDay(items, { page, hasMore }).map((g) => g.complete);
    expect(flags(1, true)).toEqual([true, false]);
    expect(flags(2, false)).toEqual([false, true]);
    expect(groupByDay([], { page: 2, hasMore: true })).toEqual([]);
  });
});

describe("dayLabel", () => {
  const now = new Date(2026, 6, 20, 9);
  it("names recent days and dates the rest", () => {
    expect(dayLabel("2026-07-20", now)).toBe("Today");
    expect(dayLabel("2026-07-19", now)).toBe("Yesterday");
    expect(dayLabel("2026-07-04", now)).toBe("Sat, Jul 4");
    expect(dayLabel("2025-07-04", now)).toBe("Fri, Jul 4, 2025");
  });
});

describe("sumOf", () => {
  it("skips missing values", () => {
    expect(sumOf([{ v: 1 }, { v: null }, { v: 2 }], (i) => i.v)).toBe(3);
  });
});

describe("shortPlace", () => {
  it("shortens full addresses and keeps short labels", () => {
    expect(shortPlace("Home")).toBe("Home");
    expect(shortPlace("Austin, TX")).toBe("Austin, TX");
    expect(shortPlace("12, Main Street, Town, County, State, 12345, United States")).toBe("12 Main Street, Town");
    expect(shortPlace("Main Street, Town, County, State")).toBe("Main Street, Town");
  });
});
