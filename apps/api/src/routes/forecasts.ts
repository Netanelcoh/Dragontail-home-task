import type { FastifyInstance } from "fastify";
import { DATE_PATTERN } from "@app/shared";
import { getForecasts } from "../repositories/forecasts.repo.js";
import { generateForecasts } from "../services/forecast.service.js";

export async function forecastRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/forecasts",
    {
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
    },
    async (req) => {
      const { storeId, date } = req.query as { storeId: number; date: string };
      return getForecasts(storeId, date);
    },
  );

  app.post(
    "/forecasts/generate",
    {
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          properties: { date: { type: "string", pattern: DATE_PATTERN } },
        },
      },
    },
    async (req) => {
      const { date } = (req.body ?? {}) as { date?: string };
      return generateForecasts(date, req.log);
    },
  );
}
