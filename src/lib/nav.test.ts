import { describe, expect, it } from "vitest";
import { activeHref, tabsFor } from "./nav";

describe("activeHref", () => {
  it("matches the dashboard only on /", () => {
    expect(activeHref("/")).toBe("/");
    expect(activeHref("/drives")).toBe("/drives");
  });

  it("lights up the shared menu entry for tabbed pages", () => {
    expect(activeHref("/updates/impact")).toBe("/updates");
    expect(activeHref("/battery/stress")).toBe("/battery");
    expect(activeHref("/stats/efficiency")).toBe("/stats");
  });

  it("matches detail pages and ignores lookalike prefixes", () => {
    expect(activeHref("/drives/42")).toBe("/drives");
    expect(activeHref("/charges-old")).toBeNull();
  });
});

describe("tabsFor", () => {
  it("returns the same tabs for each page in a section", () => {
    expect(tabsFor("/battery")?.map((t) => t.href)).toEqual(["/battery", "/battery/stress"]);
    expect(tabsFor("/battery/stress")).toBe(tabsFor("/battery"));
  });

  it("has none for other pages", () => {
    expect(tabsFor("/drives")).toBeNull();
    expect(tabsFor("/")).toBeNull();
  });
});
