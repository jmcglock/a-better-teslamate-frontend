# Fabrica and this repository

How a change to this repo is checked, built and deployed, and the limits it has to respect.
The working rules for the code are in [AGENTS.md](../AGENTS.md).

## Checks

```bash
npm ci --no-audit --no-fund
npm test          # all tests (Vitest), no database or broker needed
npm run build     # production build, includes the TypeScript check
```

There is no lint script. Run `npm test` and `npm run build` before finishing a change.

CI (`.github/workflows/ci.yml`) runs on pull requests to `main` and on pushes to `main`.
It installs with `npm ci`, then runs the tests and the build.

## What a push to `main` triggers

A push to `main` starts two independent workflows:

- **CI** (`.github/workflows/ci.yml`) runs the tests and the build.
- **CD** (`.github/workflows/cd.yml`) builds a `linux/amd64` image from the `Dockerfile` and
  pushes it to GHCR.

**CD runs no tests and does not wait for CI.** A push whose tests fail can still produce an
image, so run the checks before a change is merged.

CD also runs when a GitHub release is created, and it can be started manually.
A release saved as a draft first does not start CD when it is published later, so publish it
directly to get its image.

## Images and tags

The image is `ghcr.io/jmcglock/a-better-teslamate-frontend`.

| Tag | Published by |
|---|---|
| `sha-<first 7>` | every CD run, including every push to `main` |
| `X.Y.Z` and `vX.Y.Z` | a GitHub release tagged `vX.Y.Z` |
| `latest` | a GitHub release whose version has no pre-release suffix |
| the value of the optional `tag` input | a manual CD run |

## Deployment

The homelab deploy goes like this:

1. A change goes through a Fabrica ticket.
2. Fabrica merges it to `main`.
3. CD pushes the `sha-<first 7>` image of that commit.
4. Fabrica changes the image pins in the `personal` repo to that tag.
5. Argo CD rolls it out.

Nobody tags, creates a GitHub release or changes a pin by hand for this. Old releases and
tags stay as history. The owner may still publish a GitHub release to give outside users a
versioned image.

Every push to `main` must build an image: **CD must have no path filters**, not even for
changes that only touch documentation.

`deploy/kubernetes.yaml` holds example manifests with placeholders.

## Health endpoint

`/api/health` (`src/app/api/health/route.ts`) is the liveness and readiness probe in the
example manifests.

| Situation | HTTP status | Body |
|---|---|---|
| Database query succeeds | 200 | `"status": "ok"`, `"db": "ok"` |
| Database query fails | 503 | `"status": "degraded"`, `"db": "error"` |

The body also reports `mqtt` as `ok` or `disconnected`, and the uptime as `uptimeSec`.
**An MQTT outage does not make `/api/health` fail**: only the database decides the status,
so a broker outage does not get the app restarted by the liveness probe. Keep it that way.

## Renovate auto-merge

Renovate auto-merges all dependency updates, including major ones (`renovate.json`; squash,
through a pull request), but only after the CI checks (tests and build) on the pull request
have passed. A failing or missing check leaves the pull request open.

It proposes an npm release only once it is 3 days old, except for security updates. A weekly
pull request refreshes the whole lockfile, with the same 3 days for every package.

The merge is a push to `main` like any other, so it builds an image too. CD still does not
wait for CI.

## Limits

### The database is read-only

The database belongs to TeslaMate. The app only reads it, and the recommended user has
`SELECT` only (see [the README](../README.md#configuration)). Keep the connection pool small,
because TeslaMate's Postgres has few connections and they are shared.

### The repository is public

Never commit credentials, real hosts or addresses. Use placeholders in examples. Local
`.env` files are gitignored; only `.env.example` may be tracked.

The dashboard has no built-in authentication. Run it behind your own reverse proxy or
ingress on a trusted network.
