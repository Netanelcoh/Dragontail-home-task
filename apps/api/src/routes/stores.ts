import type { FastifyInstance } from "fastify";
import { listStores, listStoreProducts, storeExists } from "../repositories/stores.repo.js";

export async function storeRoutes(app: FastifyInstance): Promise<void> {
  app.get("/stores", async () => listStores());

  app.get(
    "/stores/:id/products",
    {
      schema: {
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "integer" } },
        },
      },
    },
    async (req, reply) => {
      const { id } = req.params as { id: number };
      if (!storeExists(id)) {
        return reply.code(404).send({ error: "Not Found", message: `Store ${id} not found` });
      }
      return listStoreProducts(id);
    },
  );
}
