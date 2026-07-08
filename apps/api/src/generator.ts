import { db } from "./db.js";
import { config } from "./config.js";

// Averages historical qty per (store, product, hour) over lookbackDays,
// writes predictions for the target date (default: tomorrow).
export function generateForecasts(targetDate?: string) {
  console.log("generate forecast");
  const { lookbackDays, operatingHours } = config.forecast;

  const date =
    targetDate ??
    (() => {
      const t = new Date();
      t.setDate(t.getDate() + 1);
      return t.toISOString().slice(0, 10);
    })();

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - lookbackDays);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const avgStmt = db.prepare(`
    SELECT store_id, product_id, hour, AVG(qty) AS avg_qty
    FROM sales
    WHERE date >= ? AND hour BETWEEN ? AND ?
    GROUP BY store_id, product_id, hour
  `);

  const upsert = db.prepare(`
    INSERT INTO forecasts (store_id, product_id, date, hour, predicted_qty)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(store_id, product_id, date, hour)
    DO UPDATE SET predicted_qty = excluded.predicted_qty
  `);

  const rows = avgStmt.all(cutoffStr, operatingHours.start, operatingHours.end) as {
    store_id: number; product_id: number; hour: number; avg_qty: number;
  }[];

  const tx = db.transaction(() => {
    for (const r of rows) {
      upsert.run(r.store_id, r.product_id, date, r.hour, Math.round(r.avg_qty * 10) / 10);
    }
  });
  tx();

  console.log(`Generated ${rows.length} forecast rows for ${date}`);
  return { date, count: rows.length };
}
