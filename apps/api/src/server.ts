import cron from "node-cron";
import { buildApp } from "./app.js";
import { db, initSchema } from "./db.js";
import { config } from "./config.js";
import { generateForecasts } from "./services/forecast.service.js";
import { countForecastsForDate } from "./repositories/forecasts.repo.js";
import { tomorrowISO } from "./utils/dates.js";

initSchema();

const app = await buildApp();

// Daily scheduled generation.
const task = cron.schedule(config.forecast.cronSchedule, () => {
  app.log.info("Running scheduled forecast generation");
  generateForecasts(undefined, app.log);
});

// Generate tomorrow's forecast on boot if none exist yet.
if (countForecastsForDate(tomorrowISO()) === 0) {
  generateForecasts(undefined, app.log);
}

async function shutdown(signal: string): Promise<void> {
  app.log.info({ signal }, "Shutting down");
  task.stop();
  try {
    await app.close();
    db.close();
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, "Error during shutdown");
    process.exit(1);
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

app
  .listen({ port: config.server.port, host: "0.0.0.0" })
  .then(() => app.log.info(`API on :${config.server.port}`))
  .catch((err) => {
    app.log.error({ err }, "Failed to start server");
    process.exit(1);
  });
