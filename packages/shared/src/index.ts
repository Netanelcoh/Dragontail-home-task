export interface Store { id: number; name: string; location: string; }
export interface Product { id: number; name: string; }
export interface Forecast {
  id: number;
  storeId: number;
  productId: number;
  productName: string;
  date: string;      // YYYY-MM-DD
  hour: number;      // 0-23
  predictedQty: number;
}
