import { getDriveRoute } from "@/lib/db/drives";
import { safe } from "@/lib/db/pool";
import { buildRouteExport, parseRouteFormat } from "@/lib/gpx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const raw = (await params).id;
  const id = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id)) return error("Invalid drive id", 400);
  const format = parseRouteFormat(new URL(req.url).searchParams.get("format"));
  if (!format) return error("format must be gpx or geojson", 400);

  const res = await safe(getDriveRoute(id));
  if (!res.ok) return error(res.error, 503);
  if (!res.data) return error("Drive not found", 404);
  if (res.data.points.length === 0) return error("Drive has no GPS points", 404);
  return buildRouteExport(res.data, format);
}

function error(message: string, status: number) {
  return Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
