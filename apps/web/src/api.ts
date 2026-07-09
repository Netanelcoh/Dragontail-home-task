import type { Store, Forecast } from "@app/shared";

const base = "/api";

export async function fetchStores(): Promise<Store[]> {
  const r = await fetch(`${base}/stores`);
  if (!r.ok) throw new Error("Failed to load stores");
  return r.json();
}

export async function fetchForecasts(storeId: number, date: string): Promise<Forecast[]> {
  const r = await fetch(`${base}/forecasts?storeId=${storeId}&date=${date}`);
  if (!r.ok) throw new Error("Failed to load forecasts");
  return r.json();
}
