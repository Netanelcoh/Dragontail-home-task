import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const configPath = join(__dirname, "../../../config.json");

export interface AppConfig {
  forecast: {
    cronSchedule: string;
    lookbackDays: number;
    operatingHours: { start: number; end: number };
  };
  server: { port: number };
}

function fail(msg: string): never {
  throw new Error(`Invalid config (${configPath}): ${msg}`);
}

function parseIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n)) fail(`env ${name} must be an integer, got "${raw}"`);
  return n;
}

function load(): AppConfig {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(configPath, "utf-8"));
  } catch (err) {
    fail(`could not read/parse file: ${(err as Error).message}`);
  }

  const c = raw as Partial<AppConfig>;
  const forecast = c.forecast;
  if (!forecast || typeof forecast !== "object") fail("missing `forecast` object");

  if (typeof forecast.cronSchedule !== "string" || forecast.cronSchedule.trim() === "")
    fail("`forecast.cronSchedule` must be a non-empty string");

  if (!Number.isInteger(forecast.lookbackDays) || forecast.lookbackDays <= 0)
    fail("`forecast.lookbackDays` must be a positive integer");

  const hours = forecast.operatingHours;
  if (!hours || !Number.isInteger(hours.start) || !Number.isInteger(hours.end))
    fail("`forecast.operatingHours.{start,end}` must be integers");
  if (hours.start < 0 || hours.end > 23 || hours.start > hours.end)
    fail("`forecast.operatingHours` must satisfy 0 <= start <= end <= 23");

  // Env override: PORT wins over the file so the container is configurable.
  const port = parseIntEnv("PORT", c.server?.port ?? fail("missing `server.port`"));
  if (port <= 0 || port > 65535) fail("`server.port` must be between 1 and 65535");

  return {
    forecast: {
      cronSchedule: forecast.cronSchedule,
      lookbackDays: forecast.lookbackDays,
      operatingHours: { start: hours.start, end: hours.end },
    },
    server: { port },
  };
}

export const config = load();
