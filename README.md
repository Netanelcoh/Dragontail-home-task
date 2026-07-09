# Dragontail-home-task

A restaurant sales-forecast platform that predicts next-day hourly sales per store and
product, so cooks can prep ahead and cut waste. Built as a pnpm monorepo and shipped as a
single Docker image with a seeded database.

## Overview & Architecture

A daily job averages historical sales to forecast the next day's demand. Forecasts are
persisted in SQLite and browsable by store and date through a React UI.

```
apps/
  api/     Fastify + better-sqlite3 REST API, node-cron scheduler, DB seed
  web/     React + TypeScript + Tailwind SPA (React Query), served by the API
packages/
  shared/  Types (Store, Product, Forecast) shared by api & web
config.json  Runtime config (cron schedule, lookback, hours, port)
```

- **Backend** — Fastify serves the `/api` REST routes and the built frontend as static
  files, so one process (port `3001`) runs the whole app. `node-cron` triggers daily
  generation; data lives in a SQLite file on a Docker volume.
- **Frontend** — SPA to pick a store and date and view the hourly forecast; fetches from
  `/api` and caches with React Query.
- **Forecast algorithm** — the prediction for a `(store, product, hour)` is the **mean
  historical `qty`** over the trailing `lookbackDays` window, restricted to operating
  hours and rounded to one decimal.

## Assumptions

- **Historical data** — none was provided, so a `sales` table is seeded with hourly
  quantities per (store, product) over the last `lookbackDays` days, with lunch (12–13)
  and dinner (18–19) peaks plus noise, giving the average something to average.
- **"Daily for next day" vs. "browse any date"** — a cron job generates tomorrow's
  forecast once a day (and on boot if missing); `POST /api/forecasts/generate` accepts an
  optional `date` to backfill arbitrary dates. Querying a date with no forecast returns
  an empty array, not an error.

## Quick Start

Requires Node 20+ and pnpm 9.

### Local (dev)

```bash
pnpm install
pnpm --filter @app/shared build   # build shared types/consts used by api & web
pnpm --filter api seed            # seed historical sales + stores
pnpm dev                          # runs api (:3001) & web (:5173) in parallel
```

Open http://localhost:5173.

### Docker

```bash
docker compose up --build
```

Open http://localhost:3001 — the API serves both the REST endpoints and the built UI.
The database is persisted on the `forecast-data` volume and seeded on first run.

## API Endpoints

All routes are prefixed with `/api`.

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/stores` | List all stores. |
| `GET` | `/api/stores/:id/products` | List products for a store (`404` if store missing). |
| `GET` | `/api/forecasts?storeId=<id>&date=<YYYY-MM-DD>` | Forecast rows for one store on one date (both params required). |
| `POST` | `/api/forecasts/generate` | Generate forecasts; optional body `{ "date": "YYYY-MM-DD" }` (defaults to tomorrow). |

## Configuration

Runtime settings live in [config.json](config.json):

| Key | Description |
| --- | ----------- |
| `forecast.cronSchedule` | Cron for daily generation (default `0 2 * * *`). |
| `forecast.lookbackDays` | Trailing window averaged for predictions. |
| `forecast.operatingHours` | `{ start, end }` hours included in forecasts. |
| `server.port` | API/server port. |

## Future Improvements

Given more time, the next steps would be:

- **Security** — authentication & authorization (at least for POST endpoint), rate limiting, and
  input hardening beyond the current schema validation.
- **Testing** — unit tests for the forecast algorithm and repositories, plus API
  integration and end-to-end (UI) tests, wired into CI.
- **Observability** — structured metrics, health/readiness endpoints, and error tracking.
- **Scalability** — swap SQLite for a managed database (e.g. Postgres) and separate the
  scheduler into its own worker for horizontal scaling.
