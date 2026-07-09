import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HourlyAverage } from "../repositories/forecasts.repo.js";


vi.mock("../repositories/forecasts.repo.js", () => ({
  hourlyAverages: vi.fn(),
  upsertForecasts: vi.fn(),
}));

vi.mock("../config.js", () => ({
  config: {
    forecast: {
      cronSchedule: "0 0 * * *",
      lookbackDays: 7,
      operatingHours: { start: 9, end: 21 },
    },
    server: { port: 3000 },
  },
}));

const { hourlyAverages, upsertForecasts } = await import(
  "../repositories/forecasts.repo.js"
);
const { generateForecasts } = await import("./forecast.service.js");

const mockAverages = vi.mocked(hourlyAverages);
const mockUpsert = vi.mocked(upsertForecasts);

function average(over: Partial<HourlyAverage> = {}): HourlyAverage {
  return { store_id: 1, product_id: 1, hour: 9, avg_qty: 5, ...over };
}

describe("generateForecasts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    mockAverages.mockReturnValue([]);
    mockUpsert.mockImplementation((rows) => rows.length);
  });

  it("writes one forecast row per hourly average, for the given date", () => {
    mockAverages.mockReturnValue([
      average({ store_id: 1, product_id: 2, hour: 9, avg_qty: 4 }),
      average({ store_id: 3, product_id: 4, hour: 17, avg_qty: 10 }),
    ]);

    const result = generateForecasts("2026-03-01");

    expect(mockUpsert).toHaveBeenCalledWith([
      { storeId: 1, productId: 2, date: "2026-03-01", hour: 9, predictedQty: 4 },
      { storeId: 3, productId: 4, date: "2026-03-01", hour: 17, predictedQty: 10 },
    ]);
    expect(result).toEqual({ date: "2026-03-01", count: 2 });
  });

  it("queries averages using the configured lookback window and operating hours", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-10T12:00:00Z"));

    generateForecasts("2026-03-11");

    // lookbackDays: 7 -> cutoff is 2026-03-03; operating hours 9..21.
    expect(mockAverages).toHaveBeenCalledWith("2026-03-03", 9, 21);
  });

  it("defaults the target date to tomorrow (UTC)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-10T23:59:59Z"));

    expect(generateForecasts().date).toBe("2026-03-11");
  });

  it("rounds predicted quantities to one decimal place", () => {
    mockAverages.mockReturnValue([
      average({ hour: 9, avg_qty: 4.44 }),
      average({ hour: 10, avg_qty: 4.45 }),
      average({ hour: 11, avg_qty: 1 / 3 }),
    ]);

    generateForecasts("2026-03-01");

    expect(mockUpsert.mock.calls[0]![0].map((r) => r.predictedQty)).toEqual([
      4.4, 4.5, 0.3,
    ]);
  });

  it("returns a zero count and writes nothing when there is no sales history", () => {
    mockAverages.mockReturnValue([]);

    expect(generateForecasts("2026-03-01")).toEqual({ date: "2026-03-01", count: 0 });
    expect(mockUpsert).toHaveBeenCalledWith([]);
  });

  it("logs the generated date and count when a logger is supplied", () => {
    mockAverages.mockReturnValue([average()]);
    const log = { info: vi.fn() };

    generateForecasts("2026-03-01", log as never);

    expect(log.info).toHaveBeenCalledWith(
      { date: "2026-03-01", count: 1 },
      "Generated forecast rows",
    );
  });
});
