# A Better TeslaMate Frontend

Tesla-inspired companion dashboard for [TeslaMate](https://github.com/teslamate-org/teslamate):
live car status over MQTT (including navigation, scheduled charge, TPMS, per-door
flags), drive and charge history with richer detail, stats (multi-car, charge spend),
timeline, places, and software updates — read-only against TeslaMate's Postgres.
TeslaMate itself is untouched.

**No auth built in.** Run behind your own reverse proxy / ingress on a trusted network.

## Quick start (Docker)

Prefer a **release tag** (semver). Every main build also gets an immutable `sha-<short>` tag. No floating `latest`.

```bash
IMG=ghcr.io/jmcglock/a-better-teslamate-frontend:1.7.0
# or pin a build: ...:sha-<short> from Packages / Actions

docker pull "$IMG"
docker run --rm -p 3000:3000 \
  -e DATABASE_URL='postgres://teslamate_ro:PASSWORD@db-host:5432/teslamate' \
  -e MQTT_URL='mqtt://mosquitto:1883' \
  "$IMG"
```

Or with Compose (set vars in a local `.env`, never commit it):

```bash
cp .env.example .env   # edit URLs / passwords + IMAGE_TAG
docker compose up -d
```

Image: `ghcr.io/jmcglock/a-better-teslamate-frontend`  
Tags: `1.7.0` / `v1.7.0` on releases; `sha-<short>` on every main build.

## What's in 1.7.0

- Charging performance lab, energy budget, usage & sleep analytics, recurring routes, battery stress & SoC exposure, and software update impact pages.

## What's in 1.6.0

- Battery stress: time-weighted SoC histogram, share of time above 80% and below 20%, daily depth of discharge, equivalent full cycles, hot-and-full exposure, and the charge end-SoC distribution. `/battery/stress` page with car and range filters.
- Charging costs: cost per 100 km, cost coverage, location rate comparison, and savings opportunity. New `/costs` page with car and range filters.

## What's in 1.5.12

- Calendar: switch between the drive heatmap and a new charging heatmap. Charging days shade by session count, tooltips include energy added, and the header totals sessions and kWh for the selected car and range.

## What's in 1.5.10

- Live updates are coalesced to a few frames a second. Speed, power, and state no longer repaint on every MQTT topic, and the numbers stay visible instead of fading out.
- The car map moves the marker and recenters only when the car leaves the view. Short SSE blips no longer flash "Live offline".
- Faster history: charge rows aggregate charger stats in one pass, drive and charge curves sample without sorting every point, efficiency is grouped by temperature in SQL, and the dashboard today/week totals scan each table once.
- Charts follow the theme without a color flash after load. Page transitions are a short fade.

## What's in 1.5.4

- Performance: server-side caching for car identities, car cards, drives, charges, timeline states, updates, geofences, and activity; selected car resolved from the already-fetched list; parallel settings fetches on battery/calendar/efficiency/stats; disabled link prefetching in nav; reduced Inter font payload.
- Bug fixes: calendar month handling and `monthLabel` now renders `Jul 26`.

## What's in 1.5.0

- Drives and Stats: **Export all** downloads a single ZIP with `drives.csv`, `charges.csv`, and `summary.json` for the current car and time window. It uses the same filters as the individual CSV exports and needs no new dependency.

## What's in 1.4.0

- Drives: totals strip, plus km or miles units, a range filter and pagination. Fixed a crash on the drives page when distance came back from postgres as a string.

## What's in 1.3.0

- Drives and Charges: Export CSV button downloads exactly the rows the current car and time-window filters show.

## What's in 1.2.3

- Dependency: `@types/node` 26.6.5 → 26.6.6

## What's in 1.2.2

- Dependency: `maplibre-gl` 6.15.0 → 6.16.0

## What's in 1.2.1

- Dependency: `next` 16.4.2 → 16.4.3

## What's in 1.2.0

- Stats time range: 12 months, 24 months, 36 months, or all history. Battery health cards stay on the full series so degradation does not move with the chart window. Standby drain stays on its 18-month scan.
- Drives and Charges: car filter and calendar window (this month, 3 months, 12 months, all). Filters stay in the URL across pages.
- Stats: charge spend by place for the selected car and range, with a Home / Away split when a geofence is named Home.
- Security: Next.js 16.4.0 → 16.4.2 (GHSA-673q-mjm6-r5xr, GHSA-2464-fhr4-w9xw / CVE-2026-96889, GHSA-p3m5-59mp-jv5r) and React 19.3.0 → 19.3.1 (GHSA-xqc2-xf4c-x3h3, GHSA-h3gv-c5rc-p453).
- Runtime and dependencies current: Node 26, and direct libraries at their latest releases (`maplibre-gl` 6.15, `mqtt` 5.16.1, `recharts` 3.10, Tailwind 4.3, TypeScript 7.0.2, Vitest 5.0.5, `postcss` 8.5.31, `sharp` 0.35.5).

## What's in 1.1.4

- Security: `sharp` 0.35.3 → 0.35.5 (GHSA-wq5f-xc86-pv6w / CVE-2026-96889, GHSA-rgj7-g3m4-5g8c)
- Security: `source-map-js` 1.2.1 → 1.2.2 (GHSA-68fv-2mgg-jv7q / CVE-2026-93749)
- Security: `ip-address` 10.4.0 → 10.7.3 (CVE-2026-101910, CVE-2026-101911, CVE-2026-101912, CVE-2026-101913)
- Security: `baseline-browser-mapping` 2.10.42 → 2.11.28 (GHSA-w5vr-8v7q-w6rv / CVE-2026-45819)

## What's in 1.1.3

- Security: bump transitive `nanoid` 3.3.16 → 3.3.18 (GHSA-2v37-7h3g-55p8 / CVE-2026-67213)

## What's in 1.1.2

- Fix Docker/CD TypeScript error: `viewTransition` experiment typed via cast

## What's in 1.1.1

- Quiet Tesla polish: page enter, view transitions, list/nav press, sticky nav shadow
- Live: status-dot pulse, map ring, SoC/speed crossfade, flag enter, reconnect toast
- Shared MQTT/SSE provider (one stream for all cars)
- Empty states and softer panel/charging cues (`prefers-reduced-motion` respected)

## What's in 1.1

- **Faster first load**: warm Postgres pool, settings + stats TTL cache, lazy MapLibre, route loading skeletons, `/api/health` for probes
- **Live vehicle**: active navigation, scheduled charge, update download/install progress, per-door/window, sunroof, TPMS soft warnings, service mode, parked duration
- **Home activity**: today / this week totals, last drive + last charge
- **Drive detail**: peak power / regen, ascent & descent, cabin temp, rated range, power + elevation charts
- **Charge detail**: wall energy & session efficiency, $/kWh, AC/DC, range gained, outside temp, location map
- **New pages**: Timeline (states), Places (charge/drive locations + geofences), Updates (software history)
- **Stats**: multi-car selector, monthly charge cost / energy

## Configuration

| Env var | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string (read-only user recommended) |
| `MQTT_URL` | mosquitto URL, e.g. `mqtt://mosquitto:1883` |
| `MQTT_USERNAME` / `MQTT_PASSWORD` | optional broker credentials |
| `CURRENCY` | currency symbol for charge costs (default `$`) |

Create a read-only DB user:

```sql
CREATE USER teslamate_ro WITH PASSWORD '...';
GRANT CONNECT ON DATABASE teslamate TO teslamate_ro;
GRANT USAGE ON SCHEMA public TO teslamate_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO teslamate_ro;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO teslamate_ro;
```

## Development

```bash
cp .env.example .env.local   # fill in URLs — file is gitignored
npm install
npm run dev                  # http://localhost:3000
npm test
```

## Build your own image

```bash
docker build -t teslamate-frontend .
# listens on 3000
```

## Kubernetes

Example manifests (placeholder secret only): [`deploy/kubernetes.yaml`](deploy/kubernetes.yaml).

```bash
# edit DATABASE_URL in the Secret, then:
kubectl apply -f deploy/kubernetes.yaml
```

Public GHCR images need **no** `imagePullSecrets`. Keep real DB/MQTT credentials in
cluster secrets or an external secret store — never in git.

## CI / CD

| Workflow | Trigger | What it does |
|---|---|---|
| CI | PR + push to `main` | `npm test` + `npm run build` |
| CD | push to `main` (app paths), release, or manual | build/push `sha-<short>` image to GHCR |

CD authenticates with the job’s `GITHUB_TOKEN` only (`packages: write`). No long-lived
registry passwords are stored in the repo.

After the first successful CD run, if anonymous `docker pull` fails, set the package
public once:

**GitHub → profile → Packages → `a-better-teslamate-frontend` → Package settings → Change visibility → Public**

## Security notes

- This app is a **read-only UI** over your TeslaMate data. Treat it like Grafana: private network or SSO at the edge.
- `.env` / `.env.local` are gitignored. Only `.env.example` (placeholders) is tracked.
- Do not put production `DATABASE_URL`, MQTT passwords, or kube secrets in this repository.

## License

MIT — see [LICENSE](LICENSE).
