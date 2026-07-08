import { db, initSchema } from "./db.js";
import { config } from "./config.js";

initSchema();

// Idempotent guard: only run the destructive reset when the DB is empty,
// or when SEED_FORCE=1 is explicitly set. This keeps the boot command
// (`seed && start`) safe so persisted data survives restarts.
const existing = db.prepare("SELECT COUNT(*) AS c FROM stores").get() as { c: number };
if (existing.c > 0 && process.env.SEED_FORCE !== "1") {
  console.log("DB already seeded, skipping. Set SEED_FORCE=1 to reset.");
  process.exit(0);
}


const stores = [
  { name: "KFC Downtown", location: "123 Main St" },
  { name: "KFC Airport", location: "Terminal 2" },
  { name: "KFC Riverside", location: "45 River Rd" },
];
const products = [
  "Original Recipe Chicken", "Zinger Burger", "Popcorn Chicken",
  "Hot Wings", "Fries", "Coleslaw", "Pepsi", "Chicken Bucket",
];

const reset = db.transaction(() => {
  db.exec("DELETE FROM sales; DELETE FROM store_products; DELETE FROM products; DELETE FROM stores; DELETE FROM forecasts;");

  const insStore = db.prepare("INSERT INTO stores (name, location) VALUES (?, ?)");
  const insProduct = db.prepare("INSERT INTO products (name) VALUES (?)");
  const insSP = db.prepare("INSERT INTO store_products (store_id, product_id) VALUES (?, ?)");
  const insSale = db.prepare("INSERT INTO sales (store_id, product_id, hour, qty, date) VALUES (?, ?, ?, ?, ?)");

  const storeIds = stores.map((s) => insStore.run(s.name, s.location).lastInsertRowid as number);
  const productIds = products.map((p) => insProduct.run(p).lastInsertRowid as number);

  const { start, end } = config.forecast.operatingHours;
  const days = config.forecast.lookbackDays;

  for (const sid of storeIds) {
    for (const pid of productIds) {
      insSP.run(sid, pid);
      for (let d = 1; d <= days; d++) {
        const date = new Date();
        date.setDate(date.getDate() - d);
        const dateStr = date.toISOString().slice(0, 10);
        for (let h = start; h <= end; h++) {
          // lunch (12-13) & dinner (18-19) peaks
          const peak = h === 12 || h === 13 || h === 18 || h === 19 ? 25 : 8;
          const qty = Math.max(0, Math.round(peak + (Math.random() * 10 - 5)));
          insSale.run(sid, pid, h, qty, dateStr);
        }
      }
    }
  }
});


reset();
console.log("Seed complete.");
process.exit(0);
