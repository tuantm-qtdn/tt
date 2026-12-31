import { readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import fastifyCookie from "@fastify/cookie";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import { type ApiDeps, registerApi } from "./routes/api.ts";

export interface ServerDeps {
  /** Ném lỗi nếu không kết nối được database. */
  pingDb: () => Promise<void>;
  logger?: boolean;
  /** Nơi nhận log; test dùng để đọc lại. */
  logStream?: { write: (line: string) => void };
  /** Thư mục bản build của web (đường dẫn tuyệt đối). Bỏ trống thì chỉ chạy API. */
  webRoot?: string | undefined;
  /** Bỏ trống thì không có /api/v1 (dùng trong test chỉ cần /health hoặc web). */
  api?: ApiDeps;
}

export function buildServer(deps: ServerDeps): FastifyInstance {
  const app = Fastify({
    logger: deps.logger
      ? {
          ...(deps.logStream ? { stream: deps.logStream } : {}),
          serializers: {
            // Bỏ phần sau dấu ?: địa chỉ Google trả về chứa mã đăng nhập.
            req: (req) => ({
              method: req.method,
              url: req.url.split("?")[0] ?? "",
              host: req.host,
              remoteAddress: req.ip,
            }),
          },
        }
      : false,
  });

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

  app.register(fastifyCookie);
  if (deps.api) registerApi(app, deps.api);
  if (deps.webRoot) serveWeb(app, deps.webRoot);

  return app;
}

/** Hash nội dung của hình và tiếng, do bản build của web ghi ra (apps/web/scripts/asset-versions.ts). */
function readVersions(root: string): Record<string, string> {
  try {
    return JSON.parse(readFileSync(join(root, "asset-versions.json"), "utf8")) as Record<
      string,
      string
    >;
  } catch {
    return {};
  }
}

/** Phục vụ web cùng địa chỉ với API, nên không cần CORS. */
function serveWeb(app: FastifyInstance, root: string): void {
  const versions = readVersions(root);
  app.register(fastifyStatic, {
    root,
    cacheControl: false,
    // Để trả /.well-known/assetlinks.json cho app Android; bản build chỉ chứa file công khai.
    dotfiles: "allow",
    setHeaders: (reply, path) => {
      // Cache lâu được khi địa chỉ đổi theo nội dung: file trong assets/ có hash trong tên, hình và
      // tiếng có ?v=<hash>. Hash phải đúng với file đang có, để lúc deploy không cache nhầm bản cũ.
      const v = (reply.request.query as { v?: unknown }).v;
      const hashed =
        path.startsWith(join(root, "assets") + sep) ||
        (typeof v === "string" && versions[relative(root, path).split(sep).join("/")] === v);
      reply.header("cache-control", hashed ? "public, max-age=31536000, immutable" : "no-cache");
    },
  });

  // Đường dẫn của React Router (vd /run) trả index.html; API hoặc file thiếu vẫn là 404.
  app.setNotFoundHandler((req, reply) => {
    const isApi = req.url === "/api" || req.url.startsWith("/api/");
    const isRead = req.method === "GET" || req.method === "HEAD";
    const wantsPage = isRead && (req.headers.accept ?? "").includes("text/html");
    if (!isApi && wantsPage) return reply.sendFile("index.html");
    return reply.code(404).send({
      ok: false,
      error: { code: "NOT_FOUND", message: "Không tìm thấy" },
    });
  });
}
