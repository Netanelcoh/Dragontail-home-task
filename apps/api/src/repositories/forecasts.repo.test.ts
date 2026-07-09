import { beforeEach, describe, expect, it } from "vitest";

// db.ts reads DB_PATH at import time, and forecasts.repo.ts prepares its
// statements at import time against whatever db.ts opened. So: point at an
// in-memory database, create the schema, and only then load the repo.
process.env.DB_PATH = ":memory:";

const { db, initSchema } = await import("../db.js");
initSchema();

const {
  countForecastsForDate,
  getForecasts,
  hourlyAverages,
  upsertForecasts,
} = await import("./forecasts.repo.js");

function addSale(sale: {
  storeId?: number;
  productId?: number;
  hour?: number;
  qty: number;
  date?: string;
}) {
  db.prepare(
    "INSERT INTO sales (store_id, product_id, hour, qty, date) VALUES (?, ?, ?, ?, ?)",
  ).run(
    sale.storeId ?? 1,
    sale.productId ?? 1,
    sale.hour ?? 9,
    sale.qty,
    sale.date ?? "2026-03-05",
  );
}

beforeEach(() => {
  db.exec("DELETE FROM sales; DELETE FROM forecasts; DELETE FROM products;");
});

describe("hourlyAverages", () => {
  it("averages qty within each (store, product, hour) group", () => {
    addSale({ qty: 4, date: "2026-03-05" });
    addSale({ qty: 6, date: "2026-03-06" });
    // Same product and hour, different store: must not be pooled in.
    addSale({ storeId: 2, qty: 100 });
    // Same store and hour, different product: must not be pooled in.
    addSale({ productId: 2, qty: 100 });
    // Same store and product, different hour: must not be pooled in.
    addSale({ hour: 10, qty: 100 });

    const rows = hourlyAverages("2026-03-01", 9, 21);
    const target = rows.find(
      (r) => r.store_id === 1 && r.product_id === 1 && r.hour === 9,
    );

    expect(target?.avg_qty).toBe(5); // (4 + 6) / 2, not polluted by the 100s
    expect(rows).toHaveLength(4);
  });

  it("includes sales exactly on the cutoff date and excludes earlier ones", () => {
    addSale({ qty: 2, date: "2026-02-28" }); // before cutoff
    addSale({ qty: 8, date: "2026-03-01" }); // on cutoff

    const [row] = hourlyAverages("2026-03-01", 9, 21);

    // The cutoff is inclusive; generateForecasts' addDaysISO(-lookbackDays)
    // therefore yields a lookback window of lookbackDays + 1 calendar days.
    expect(row?.avg_qty).toBe(8);
  });

  it("includes both endpoints of the operating-hours range", () => {
    addSale({ hour: 8, qty: 100 }); // below start
    addSale({ hour: 9, qty: 1 }); // start
    addSale({ hour: 21, qty: 3 }); // end
    addSale({ hour: 22, qty: 100 }); // above end

    const hours = hourlyAverages("2026-03-01", 9, 21).map((r) => r.hour);

    expect(hours.sort((a, b) => a - b)).toEqual([9, 21]);
  });

  it("returns an empty array when no sales fall in the window", () => {
    addSale({ qty: 5, date: "2026-01-01" });

    expect(hourlyAverages("2026-03-01", 9, 21)).toEqual([]);
  });

  it("produces fractional averages that the service is responsible for rounding", () => {
    addSale({ qty: 1 });
    addSale({ qty: 2 });

    expect(hourlyAverages("2026-03-01", 9, 21)[0]!.avg_qty).toBeCloseTo(1.5);
  });
});

describe("upsertForecasts", () => {
  const row = {
    storeId: 1,
    productId: 1,
    date: "2026-03-11",
    hour: 9,
    predictedQty: 4.5,
  };

  it("overwrites the prediction for a repeated (store, product, date, hour)", () => {
    upsertForecasts([row]);
    upsertForecasts([{ ...row, predictedQty: 7.25 }]);

    expect(countForecastsForDate("2026-03-11")).toBe(1);
    expect(
      db
        .prepare("SELECT predicted_qty AS q FROM forecasts WHERE hour = 9")
        .get(),
    ).toEqual({ q: 7.25 });
  });

  it("returns the number of rows written and persists all of them", () => {
    const count = upsertForecasts([row, { ...row, hour: 10 }, { ...row, hour: 11 }]);

    expect(count).toBe(3);
    expect(countForecastsForDate("2026-03-11")).toBe(3);
  });

  it("writes nothing for an empty batch", () => {
    expect(upsertForecasts([])).toBe(0);
    expect(countForecastsForDate("2026-03-11")).toBe(0);
  });

  it("rolls the whole batch back when one row violates a constraint", () => {
    const bad = { ...row, hour: 10, predictedQty: null as unknown as number };

    expect(() => upsertForecasts([row, bad])).toThrow();
    expect(countForecastsForDate("2026-03-11")).toBe(0);
  });
});

describe("getForecasts", () => {
  beforeEach(() => {
    db.exec(
      "INSERT INTO products (id, name) VALUES (1, 'Latte'), (2, 'Bagel');",
    );
  });

  it("returns only the requested store and date, ordered by product then hour", () => {
    const base = { date: "2026-03-11", predictedQty: 1 };
    upsertForecasts([
      { ...base, storeId: 1, productId: 1, hour: 10 },
      { ...base, storeId: 1, productId: 1, hour: 9 },
      { ...base, storeId: 1, productId: 2, hour: 9 },
      { ...base, storeId: 2, productId: 1, hour: 9 }, // other store
      { ...base, storeId: 1, productId: 1, hour: 9, date: "2026-03-12" }, // other date
    ]);

    const rows = getForecasts(1, "2026-03-11");

    expect(rows.map((r) => [r.productName, r.hour])).toEqual([
      ["Bagel", 9],
      ["Latte", 9],
      ["Latte", 10],
    ]);
  });

  it("returns an empty array for a store with no forecasts", () => {
    expect(getForecasts(99, "2026-03-11")).toEqual([]);
  });
});
