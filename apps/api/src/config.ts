import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const configPath = join(__dirname, "../../../config.json");

export const config = JSON.parse(readFileSync(configPath, "utf-8")) as {
  forecast: { cronSchedule: string; lookbackDays: number; operatingHours: { start: number; end: number } };
  server: { port: number };
};
