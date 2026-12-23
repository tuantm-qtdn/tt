import Fastify, { type FastifyInstance } from "fastify";

export interface ServerDeps {
  /** Ném lỗi nếu không kết nối được database. */
  pingDb: () => Promise<void>;
  logger?: boolean;
}

export function buildServer(deps: ServerDeps): FastifyInstance {
  const app = Fastify({ logger: deps.logger ?? false });

  app.get("/health", async (_req, reply) => {
    try {
      await deps.pingDb();
      return { ok: true, data: { status: "ok", db: "up" } };
    } catch {
      return reply.code(503).send({
        ok: false,
        error: { code: "DB_UNAVAILABLE", message: "Không kết nối được database" },
      });
    }
  });

  return app;
}
