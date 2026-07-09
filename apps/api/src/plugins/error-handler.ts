import type { FastifyInstance } from "fastify";

const API_PREFIX = "/api";

/**
 * Consistent error + not-found handling. API routes always get JSON; any other
 * path falls through to the SPA's index.html so client-side routing works.
 */
export function registerErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler((error, req, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 500) req.log.error({ err: error }, "Unhandled request error");
    reply.status(status).send({
      error: error.name || "Error",
      message: error.message,
    });
  });

  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith(API_PREFIX)) {
      reply.code(404).send({ error: "Not Found", message: `No route for ${req.method} ${req.url}` });
    } else {
      reply.sendFile("index.html");
    }
  });
}
