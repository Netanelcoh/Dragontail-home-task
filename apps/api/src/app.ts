import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import { registerStatic } from "./plugins/static.js";
import { registerErrorHandling } from "./plugins/error-handler.js";
import { storeRoutes } from "./routes/stores.js";
import { forecastRoutes } from "./routes/forecasts.js";


export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: true });

  // await app.register(cors, { origin: true });
  await registerStatic(app);

  await app.register(
    async (api) => {
      await api.register(storeRoutes);
      await api.register(forecastRoutes);
    },
    { prefix: "/api" },
  );

  registerErrorHandling(app);

  return app;
}
