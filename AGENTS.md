# AGENTS.md

A read-only web dashboard for [TeslaMate](https://github.com/teslamate-org/teslamate):
Next.js (App Router), React, TypeScript and Tailwind. It reads TeslaMate's Postgres
and takes live car status from MQTT. There is no built-in authentication.

## Layout

- `src/app/`: pages (one folder per route); `src/app/api/`: exports, health, live stream
- `src/components/`: UI; `src/components/charts/`: charts
- `src/lib/`: logic with tests beside it; `src/lib/db/`: SQL; `src/lib/live/`: MQTT and live state
- `src/lib/nav.ts`: menu and section tabs
- `public/`: icons; `deploy/kubernetes.yaml`: example manifests with placeholders

## Checks

```bash
npm ci --no-audit --no-fund
npm test                              # all tests (Vitest), no database or broker needed
npx vitest run src/lib/nav.test.ts    # one test file
npm run build                         # production build, includes the TypeScript check
```

There is no lint script. Run `npm test` and `npm run build` before you finish.

## Rules that are easy to break

- Only read from the database: it is TeslaMate's, and the recommended user has `SELECT` only.
- Query through `q` in `src/lib/db/pool.ts`. TeslaMate stores UTC without a time zone;
  that module makes parsing and the session use UTC, so times do not shift with the host.
- Group by day, month or hour with `localTs(column)`, so buckets follow the server's local time.
- Pass values as `$n` parameters. Only trusted column names go into SQL text.
- Keep the connection pool small: TeslaMate's Postgres has few connections and they are shared.
- When looking up a car's latest position, keep `ideal_battery_range_km IS NOT NULL`:
  without it the query misses TeslaMate's partial index and scans every position.
- Put every input of a query into its `cached()` key, or one car or range gets another's data.
- Stored distances are in km; convert to the unit from `getSettings()` for display.
- Pages that query data export `dynamic = "force-dynamic"`: the build has no database.
- Wrap page and route queries in `safe()`, so a database error is shown instead of a crash.
- `/api/health` fails only when the database does. It drives the liveness probe in the
  example manifests, so an MQTT outage must not fail it.
- Tests are `src/**/*.test.ts` in a Node environment. `.tsx` tests are not picked up,
  so put logic worth testing in `src/lib/`.
- A new page needs an entry in `src/lib/nav.ts`, or the menu does not show it.
- Keep `output: "standalone"` in `next.config.ts`: the Dockerfile copies that output.
- This repo is public. Never commit credentials, real hosts or addresses.

## How a merged change reaches users

The full description is in [docs/fabrica.md](docs/fabrica.md).

1. A push to `main` starts two independent workflows. CI (`ci.yml`) runs the tests and build.
2. CD (`cd.yml`) builds a `linux/amd64` image and pushes it to GHCR as `sha-<first 7>`.
   It does not wait for CI and runs no tests.
3. A change goes through a Fabrica ticket, and Fabrica merges it to `main`. Fabrica then
   changes the image pins in the `personal` repo to the merge commit's `sha-<first 7>` tag,
   and Argo CD rolls it out. So every push to `main` must build an image: do not add path
   filters to CD.

Do not tag, create a GitHub release or change a pin by hand to deploy. The owner may still
publish a GitHub release to give outside users a versioned image.

Renovate auto-merges all dependency updates (`renovate.json`; squash, through a pull request),
but only after the CI checks (tests and build) on the pull request have passed. A failing or
missing check leaves it open. CD still does not wait for CI.
