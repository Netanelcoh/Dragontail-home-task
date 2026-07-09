import Database from "better-sqlite3";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { mkdirSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));

// DB_PATH env override lets the Docker image point at a mounted volume without
// editing source; otherwise default to the repo-local data directory.
const dbPath = process.env.DB_PATH ?? join(__dirname, "../../../data", "app.sqlite");
mkdirSync(dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS stores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS store_products (
      store_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      PRIMARY KEY (store_id, product_id),
      FOREIGN KEY (store_id) REFERENCES stores(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      hour INTEGER NOT NULL,
      qty INTEGER NOT NULL,
      date TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS forecasts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      hour INTEGER NOT NULL,
      predicted_qty REAL NOT NULL,
      UNIQUE (store_id, product_id, date, hour)
    );
    CREATE INDEX IF NOT EXISTS idx_sales_lookup ON sales(store_id, product_id, hour, date);
    CREATE INDEX IF NOT EXISTS idx_forecasts_lookup ON forecasts(store_id, date);
  `);
}
