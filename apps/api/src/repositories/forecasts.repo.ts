import { db } from "../db.js";
import type { Forecast } from "@app/shared";

export interface HourlyAverage {
  store_id: number;
  product_id: number;
  hour: number;
  avg_qty: number;
}

const getForecastsStmt = db.prepare(`
  SELECT f.id, f.store_id AS storeId, f.product_id AS productId,
         p.name AS productName, f.date, f.hour, f.predicted_qty AS predictedQty
  FROM forecasts f
  JOIN products p ON p.id = f.product_id
  WHERE f.store_id = ? AND f.date = ?
  ORDER BY p.name, f.hour
`);

const countForDateStmt = db.prepare(
  "SELECT COUNT(*) AS c FROM forecasts WHERE date = ?",
);

const hourlyAveragesStmt = db.prepare(`
  SELECT store_id, product_id, hour, AVG(qty) AS avg_qty
  FROM sales
  WHERE date >= ? AND hour BETWEEN ? AND ?
  GROUP BY store_id, product_id, hour
`);

const upsertStmt = db.prepare(`
  INSERT INTO forecasts (store_id, product_id, date, hour, predicted_qty)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(store_id, product_id, date, hour)
  DO UPDATE SET predicted_qty = excluded.predicted_qty
`);

export function getForecasts(storeId: number, date: string): Forecast[] {
  return getForecastsStmt.all(storeId, date) as Forecast[];
}

export function countForecastsForDate(date: string): number {
  return (countForDateStmt.get(date) as { c: number }).c;
}

export function hourlyAverages(
  sinceDate: string,
  startHour: number,
  endHour: number,
): HourlyAverage[] {
  return hourlyAveragesStmt.all(sinceDate, startHour, endHour) as HourlyAverage[];
}

/** Upsert many forecast rows atomically. Returns the number of rows written. */
export function upsertForecasts(
  rows: { storeId: number; productId: number; date: string; hour: number; predictedQty: number }[],
): number {
  const tx = db.transaction(() => {
    for (const r of rows) {
      upsertStmt.run(r.storeId, r.productId, r.date, r.hour, r.predictedQty);
    }
  });
  tx();
  return rows.length;
}
