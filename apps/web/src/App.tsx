import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchStores, fetchForecasts } from "./api";

function tomorrowStr() {
  const t = new Date();
  t.setDate(t.getDate() + 1);
  return t.toISOString().slice(0, 10);
}

export default function App() {
  const [storeId, setStoreId] = useState<number | null>(null);
  const [date, setDate] = useState(tomorrowStr());

  const storesQ = useQuery({ queryKey: ["stores"], queryFn: fetchStores });
  const forecastQ = useQuery({
    queryKey: ["forecasts", storeId, date],
    queryFn: () => fetchForecasts(storeId!, date),
    enabled: storeId !== null,
  });

  const { hours, byProduct } = useMemo(() => {
    const rows = forecastQ.data ?? [];
    const hourSet = new Set<number>();
    const map = new Map<string, Map<number, number>>();
    for (const f of rows) {
      hourSet.add(f.hour);
      if (!map.has(f.productName)) map.set(f.productName, new Map());
      map.get(f.productName)!.set(f.hour, f.predictedQty);
    }
    return { hours: [...hourSet].sort((a, b) => a - b), byProduct: map };
  }, [forecastQ.data]);

  const maxVal = useMemo(() => {
    let m = 0;
    for (const hm of byProduct.values()) for (const v of hm.values()) m = Math.max(m, v);
    return m || 1;
  }, [byProduct]);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800">
      <header className="bg-red-600 text-white px-6 py-4 shadow">
        <h1 className="text-2xl font-bold">KFC Sales Forecast</h1>
        <p className="text-red-100 text-sm">Daily per-hour prediction to plan prep and cut waste</p>
      </header>

      <div className="flex gap-6 p-6">
        <aside className="w-64 shrink-0">
          <h2 className="font-semibold mb-2">Stores</h2>
          {storesQ.isLoading && <p>Loading…</p>}
          {storesQ.error && <p className="text-red-600">Failed to load stores</p>}
          <ul className="space-y-2">
            {storesQ.data?.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => setStoreId(s.id)}
                  className={`w-full text-left px-3 py-2 rounded border ${
                    storeId === s.id ? "bg-red-600 text-white border-red-600" : "bg-white hover:bg-gray-100"
                  }`}
                >
                  <div className="font-medium">{s.name}</div>
                  <div className={`text-xs ${storeId === s.id ? "text-red-100" : "text-gray-500"}`}>{s.location}</div>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <main className="flex-1">
          <div className="flex items-center gap-3 mb-4">
            <label className="font-medium">Forecast date:</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="border rounded px-3 py-1.5"
            />
          </div>

          {storeId === null && <p className="text-gray-500">Select a store to view its forecast.</p>}
          {storeId !== null && forecastQ.isLoading && <p>Loading forecast…</p>}
          {storeId !== null && forecastQ.data?.length === 0 && (
            <p className="text-gray-500">No forecast for this store &amp; date.</p>
          )}

          {byProduct.size > 0 && (
            <div className="overflow-auto bg-white rounded border">
              <table className="text-sm">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="px-3 py-2 text-left sticky left-0 bg-gray-100">Product</th>
                    {hours.map((h) => (
                      <th key={h} className="px-3 py-2 text-center whitespace-nowrap">{h}:00</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...byProduct.entries()].map(([product, hm]) => (
                    <tr key={product} className="border-t">
                      <td className="px-3 py-2 font-medium sticky left-0 bg-white">{product}</td>
                      {hours.map((h) => {
                        const v = hm.get(h) ?? 0;
                        const intensity = v / maxVal;
                        return (
                          <td
                            key={h}
                            className="px-3 py-2 text-center"
                            style={{ backgroundColor: `rgba(220, 38, 38, ${intensity * 0.75})`, color: intensity > 0.5 ? "white" : "inherit" }}
                          >
                            {v}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
