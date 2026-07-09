import { db } from "../db.js";
import type { Store, Product } from "@app/shared";

// Prepared once at module load and reused across requests.
const listStoresStmt = db.prepare(
  "SELECT id, name, location FROM stores ORDER BY name",
);

const storeExistsStmt = db.prepare("SELECT 1 FROM stores WHERE id = ?");

const listStoreProductsStmt = db.prepare(`
  SELECT p.id, p.name FROM products p
  JOIN store_products sp ON sp.product_id = p.id
  WHERE sp.store_id = ? ORDER BY p.name
`);

export function listStores(): Store[] {
  return listStoresStmt.all() as Store[];
}

export function storeExists(id: number): boolean {
  return storeExistsStmt.get(id) !== undefined;
}

export function listStoreProducts(storeId: number): Product[] {
  return listStoreProductsStmt.all(storeId) as Product[];
}
