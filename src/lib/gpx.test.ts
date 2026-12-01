import { describe, expect, it } from "vitest";
import type { DriveRoute } from "@/lib/db/drives";
import { mapRoutePoint } from "@/lib/db/drives";
import {
  buildGeoJson, buildGpx, buildRouteExport, escapeXml, parseRouteFormat, routeFilename,
} from "@/lib/gpx";

const route: DriveRoute = {
  id: 42,
  startDate: "2026-07-01T08:00:00.000Z",
  startLabel: "Home & <Garage>",
  endLabel: "Work",
  carName: "Model \"Y\"",
  points: [
    { t: Date.parse("2026-07-01T08:00:00Z"), lat: 37.1234567, lon: -122.7654321, elevation: 12.34, speed: 0 },
    { t: Date.parse("2026-07-01T08:01:00Z"), lat: 37.2, lon: -122.8, elevation: null, speed: 54 },
  ],
};

describe("parseRouteFormat", () => {
  it("defaults to gpx and rejects unknown formats", () => {
    expect(parseRouteFormat(null)).toBe("gpx");
    expect(parseRouteFormat("")).toBe("gpx");
    expect(parseRouteFormat("gpx")).toBe("gpx");
    expect(parseRouteFormat("geojson")).toBe("geojson");
    expect(parseRouteFormat("kml")).toBeNull();
  });
});

describe("escapeXml", () => {
  it("escapes markup and strips control characters", () => {
    expect(escapeXml(`a&b<c>"d"'e'\u0001`)).toBe("a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;");
  });
});

describe("buildGpx", () => {
  it("writes a GPX 1.1 track with escaped names, elevation, and times", () => {
    const gpx = buildGpx(route);
    expect(gpx).toContain(`<gpx version="1.1"`);
    expect(gpx).toContain("<name>Home &amp; &lt;Garage&gt; → Work</name>");
    expect(gpx).toContain("<desc>Model &quot;Y&quot;</desc>");
    expect(gpx).toContain(
      `<trkpt lat="37.123457" lon="-122.765432"><ele>12.3</ele><time>2026-07-01T08:00:00.000Z</time></trkpt>`,
    );
    expect(gpx).toContain(`<trkpt lat="37.2" lon="-122.8"><time>2026-07-01T08:01:00.000Z</time></trkpt>`);
    expect(gpx.match(/<trkpt /g)).toHaveLength(2);
  });
});

describe("buildGeoJson", () => {
  it("writes a LineString feature in lon,lat[,ele] order", () => {
    const doc = JSON.parse(buildGeoJson(route));
    expect(doc.type).toBe("FeatureCollection");
    const f = doc.features[0];
    expect(f.geometry).toEqual({
      type: "LineString",
      coordinates: [[-122.765432, 37.123457, 12.3], [-122.8, 37.2]],
    });
    expect(f.properties.driveId).toBe(42);
    expect(f.properties.name).toBe("Home & <Garage> → Work");
    expect(f.properties.coordTimes).toEqual(["2026-07-01T08:00:00.000Z", "2026-07-01T08:01:00.000Z"]);
    expect(f.properties.speedsKmh).toEqual([0, 54]);
  });
});

describe("buildRouteExport", () => {
  it("sets download headers per format", async () => {
    expect(routeFilename(route, "gpx")).toBe("drive-42-2026-07-01.gpx");
    const gpx = buildRouteExport(route, "gpx");
    expect(gpx.headers.get("Content-Type")).toBe("application/gpx+xml; charset=utf-8");
    expect(gpx.headers.get("Content-Disposition")).toBe(`attachment; filename="drive-42-2026-07-01.gpx"`);
    const geo = buildRouteExport(route, "geojson");
    expect(geo.headers.get("Content-Type")).toBe("application/geo+json; charset=utf-8");
    expect(JSON.parse(await geo.text()).features).toHaveLength(1);
  });
});

describe("mapRoutePoint", () => {
  const date = new Date("2026-07-01T08:00:00Z");
  it("parses numeric strings", () => {
    expect(mapRoutePoint({ date, latitude: "37.5", longitude: "-122.1", elevation: "10", speed: null }))
      .toEqual({ t: date.getTime(), lat: 37.5, lon: -122.1, elevation: 10, speed: null });
  });
  it("drops points without valid coordinates", () => {
    expect(mapRoutePoint({ date, latitude: null, longitude: "1", elevation: null, speed: null })).toBeNull();
    expect(mapRoutePoint({ date, latitude: "91", longitude: "1", elevation: null, speed: null })).toBeNull();
  });
});
