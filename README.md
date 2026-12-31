# A Better TeslaMate Frontend

Tesla-inspired companion dashboard for [TeslaMate](https://github.com/teslamate-org/teslamate).
It reads TeslaMate's Postgres without writing to it and takes live car status from MQTT.
TeslaMate itself is untouched.

**No auth built in.** Run behind your own reverse proxy / ingress on a trusted network.

## Quick start (Docker)

Pick an image tag first (see [Image tags](#image-tags)) and pin it.

```bash
# replace <tag>, e.g. with the newest sha-<first 7> (see Image tags)
IMG='ghcr.io/jmcglock/a-better-teslamate-frontend:<tag>'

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

### Image tags

Image: `ghcr.io/jmcglock/a-better-teslamate-frontend`

- `sha-<first 7>`: published for every push to `main`, named after the first 7 characters of
  its newest commit. This is how to get the current code.
- `X.Y.Z` and `vX.Y.Z`: published only when a GitHub release is published. Releases are
  occasional, so the newest version can be far behind `main`.
- `latest`: moves only with a GitHub release whose version has no pre-release suffix, so it
  can be just as far behind. Do not rely on it.

Find the newest tags on the [package page](https://github.com/jmcglock/a-better-teslamate-frontend/pkgs/container/a-better-teslamate-frontend); versioned releases are listed under
[Releases](https://github.com/jmcglock/a-better-teslamate-frontend/releases).

## Features

- **Vehicle**: live status for every car, including active navigation, scheduled charge,
  software download and install progress, doors and windows, sunroof and tyre pressures,
  plus today's and this week's activity and the last drive and charge.
- **Driving**
  - Drives: history with car and time filters, drive detail with map and charts, and a
    comparison of two drives.
  - Routes: recurring start/end pairs, commute candidates and unusual drives.
  - Calendar: drive and charging heatmaps.
  - Timeline: online, asleep and offline states.
  - Places: charge locations, frequent drive endpoints and geofences.
- **Charging**
  - Charges: history with car and time filters and per-session detail.
  - Costs: monthly cost, cost per distance, cost coverage and location rates.
  - Charge lab: DC taper, time to 80%, site scorecard and charging losses.
  - Energy: where charging energy goes (wall, pack, driving, losses).
- **Insights**
  - Stats: totals, charge spend by place, odometer milestones, trip insights and
    efficiency by temperature.
  - Battery: health with a capacity forecast, and state-of-charge stress.
  - Usage: where the car spends its time, wakeups and sleep.
  - Trip planner: predicted arrival charge from the car's own efficiency.
  - Updates: software install history and its impact on efficiency, range and DC power.
- **Export**: drives and charges as CSV, both in one ZIP, and a drive's route as GPX or GeoJSON.

Distance, temperature, pressure and preferred range follow your TeslaMate settings.
The layout works on phones and follows the light or dark theme.

## Install as an app

The dashboard can be installed from the browser menu on a phone or desktop and then opens in
its own window. Installing, and the offline page shown when the server cannot be reached, need
HTTPS (or `localhost`). No data is available offline: only that page is stored on the device.
An iOS home screen icon added earlier must be removed and added again to get the new icon.

## Configuration

| Env var | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string (read-only user recommended) |
| `MQTT_URL` | mosquitto URL, e.g. `mqtt://mosquitto:1883` |
| `MQTT_USERNAME` / `MQTT_PASSWORD` | optional broker credentials |
| `CURRENCY` | currency symbol for charge costs (default `$`) |
| `TZ` | time zone for day and month grouping, e.g. `America/New_York` |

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
# edit DATABASE_URL in the Secret and replace <tag> in the image line (see Image tags), then:
kubectl apply -f deploy/kubernetes.yaml
```

The `<tag>` placeholder is not a valid image reference, so the pod cannot start until you
replace it with a tag from [Image tags](#image-tags).

Public GHCR images need **no** `imagePullSecrets`. Keep real DB/MQTT credentials in
cluster secrets or an external secret store — never in git.

## CI / CD

See [docs/fabrica.md](docs/fabrica.md) for how changes are checked, built and deployed.

The homelab deploy starts with a Fabrica ticket. Fabrica merges the change to `main`, CD
pushes the `sha-<first 7>` image of that commit, Fabrica changes the pins in the `personal`
repo to that tag, and Argo CD rolls it out. Nobody tags, creates a GitHub release or changes
a pin by hand for this.

| Workflow | Trigger | What it does |
|---|---|---|
| CI | PR to `main` + push to `main` | `npm test` + `npm run build` |
| CD | every push to `main`, release, or manual | build/push the image to GHCR ([tags](#image-tags)) |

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
