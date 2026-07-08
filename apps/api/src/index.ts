import Fastify from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import cron from "node-cron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db, initSchema } from "./db.js";
import { config } from "./config.js";
import { generateForecasts } from "./generator.js";
import { type Store, type Product, type Forecast, DATE_PATTERN } from "@app/shared";

initSchema();


const app = Fastify({ logger: true });
//await app.register(cors, { origin: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// serve the built frontend
await app.register(fastifyStatic, {
  root: path.join(__dirname, "../../web/dist"),
});

// SPA fallback: send index.html for any non-API, non-file route
// app.setNotFoundHandler((req, reply) => {
//   if (req.url.startsWith("/api")) {
//     reply.code(404).send({ error: "Not found" });
//   } else {
//     reply.sendFile("index.html");
//   }
// });

app.get("/stores", async () => {
  return db.prepare("SELECT id, name, location FROM stores ORDER BY name").all() as Store[];
});

app.get("/stores/:id/products", {
  schema: {
    params: {
      type: "object",
      required: ["id"],
      properties: { id: { type: "integer" } },
    },
  },
}, async (req) => {
  const { id } = req.params as { id: number };
  return db.prepare(`
    SELECT p.id, p.name FROM products p
    JOIN store_products sp ON sp.product_id = p.id
    WHERE sp.store_id = ? ORDER BY p.name
  `).all(id) as Product[];
});

app.get("/forecasts", {
  schema: {
    querystring: {
      type: "object",
      required: ["storeId", "date"],
      properties: {
        storeId: { type: "integer" },
        date: { type: "string", pattern: DATE_PATTERN },
      },
    },
  },
}, async (req) => {
  const { storeId, date } = req.query as { storeId: number; date: string };
  return db.prepare(`
    SELECT f.id, f.store_id AS storeId, f.product_id AS productId,
           p.name AS productName, f.date, f.hour, f.predicted_qty AS predictedQty
    FROM forecasts f
    JOIN products p ON p.id = f.product_id
    WHERE f.store_id = ? AND f.date = ?
    ORDER BY p.name, f.hour
  `).all(storeId, date) as Forecast[];
});

app.post("/forecasts/generate", {
  schema: {
    body: {
      type: "object",
      additionalProperties: false,
      properties: { date: { type: "string", pattern: DATE_PATTERN } },
    },
  },
}, async (req) => {
  const { date } = (req.body ?? {}) as { date?: string };
  return generateForecasts(date);
});

cron.schedule(config.forecast.cronSchedule, () => {
  app.log.info("Running scheduled forecast generation");
  generateForecasts();
});

// Generate tomorrow's forecast on boot if none exist yet
const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
const tStr = tomorrow.toISOString().slice(0, 10);
const existing = db.prepare("SELECT COUNT(*) AS c FROM forecasts WHERE date = ?").get(tStr) as { c: number };
if (existing.c === 0) generateForecasts();

app.listen({ port: config.server.port, host: "0.0.0.0" })
  .then(() => app.log.info(`API on :${config.server.port}`));
