import { config } from "../config.js";
import { addDaysISO, tomorrowISO } from "../utils/dates.js";
import { hourlyAverages, upsertForecasts } from "../repositories/forecasts.repo.js";
import type { FastifyBaseLogger } from "fastify";

export interface GenerateResult {
  date: string;
  count: number;
}

/**
 * Averages historical qty per (store, product, hour) over the configured
 * lookback window and writes predictions for the target date (default:
 * tomorrow). The average IS the algorithm, per the spec.
 */
export function generateForecasts(
  targetDate?: string,
  log?: FastifyBaseLogger,
): GenerateResult {
  const { lookbackDays, operatingHours } = config.forecast;

  const date = targetDate ?? tomorrowISO();
  const cutoff = addDaysISO(-lookbackDays);

  const averages = hourlyAverages(cutoff, operatingHours.start, operatingHours.end);

  const rows = averages.map((a) => ({
    storeId: a.store_id,
    productId: a.product_id,
    date,
    hour: a.hour,
    predictedQty: Math.round(a.avg_qty * 10) / 10,
  }));

  const count = upsertForecasts(rows);
  log?.info({ date, count }, "Generated forecast rows");
  return { date, count };
}
