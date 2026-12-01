import type { DriveRoute } from "@/lib/db/drives";

export type RouteFormat = "gpx" | "geojson";

export function parseRouteFormat(value: string | null): RouteFormat | null {
  if (value === null || value === "" || value === "gpx") return "gpx";
  if (value === "geojson") return "geojson";
  return null;
}

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Strip control characters XML 1.0 does not allow.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

export function routeName(route: Pick<DriveRoute, "startLabel" | "endLabel">): string {
  return `${route.startLabel} → ${route.endLabel}`;
}

export function routeFilename(route: Pick<DriveRoute, "id" | "startDate">, format: RouteFormat): string {
  const day = route.startDate.slice(0, 10);
  return `drive-${route.id}-${day}.${format}`;
}

const round = (n: number, digits: number) => Number(n.toFixed(digits));

export function buildGpx(route: DriveRoute): string {
  const name = escapeXml(routeName(route));
  const lines = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<gpx version="1.1" creator="a-better-teslamate-frontend" xmlns="http://www.topografix.com/GPX/1/1">`,
    `  <metadata>`,
    `    <name>${name}</name>`,
    `    <time>${route.startDate}</time>`,
    `  </metadata>`,
    `  <trk>`,
    `    <name>${name}</name>`,
    `    <desc>${escapeXml(route.carName)}</desc>`,
    `    <type>driving</type>`,
    `    <trkseg>`,
  ];
  for (const p of route.points) {
    const ele = p.elevation === null ? "" : `<ele>${round(p.elevation, 1)}</ele>`;
    lines.push(
      `      <trkpt lat="${round(p.lat, 6)}" lon="${round(p.lon, 6)}">${ele}<time>${new Date(p.t).toISOString()}</time></trkpt>`,
    );
  }
  lines.push(`    </trkseg>`, `  </trk>`, `</gpx>`, ``);
  return lines.join("\n");
}

export function buildGeoJson(route: DriveRoute): string {
  const coordinates = route.points.map((p) =>
    p.elevation === null
      ? [round(p.lon, 6), round(p.lat, 6)]
      : [round(p.lon, 6), round(p.lat, 6), round(p.elevation, 1)],
  );
  const feature = {
    type: "Feature",
    geometry: { type: "LineString", coordinates },
    properties: {
      driveId: route.id,
      name: routeName(route),
      car: route.carName,
      startDate: route.startDate,
      coordTimes: route.points.map((p) => new Date(p.t).toISOString()),
      speedsKmh: route.points.map((p) => p.speed),
    },
  };
  return JSON.stringify({ type: "FeatureCollection", features: [feature] });
}

export function buildRouteExport(route: DriveRoute, format: RouteFormat): Response {
  const body = format === "gpx" ? buildGpx(route) : buildGeoJson(route);
  const contentType = format === "gpx" ? "application/gpx+xml" : "application/geo+json";
  return new Response(body, {
    headers: {
      "Content-Type": `${contentType}; charset=utf-8`,
      "Content-Disposition": `attachment; filename="${routeFilename(route, format)}"`,
      "Cache-Control": "no-store",
    },
  });
}
