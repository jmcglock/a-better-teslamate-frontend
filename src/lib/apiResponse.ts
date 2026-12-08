export function unavailable(error: string) {
  return Response.json(
    { error },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
