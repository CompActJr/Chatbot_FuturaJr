import Fastify, { type FastifyInstance, type FastifyRequest } from "fastify";
import { loadConfig, type AppConfig } from "./config.js";
import { webhookRoutes } from "./modules/interceptor/webhook.routes.js";
import { messageRoutes } from "./modules/chat/messages.routes.js";

declare module "fastify" {
  interface FastifyRequest {
    rawBody: Buffer | null;
  }
}

export interface BuildAppOptions {
  config?: AppConfig;
  logger?: boolean;
}

export function serializeRequestForLog(request: FastifyRequest) {
  // O token de verificação da Meta chega na query string do GET do webhook.
  // Nunca registrar query strings evita que credenciais apareçam nos logs.
  return {
    method: request.method,
    url: request.url.split("?", 1)[0],
    hostname: request.hostname,
    remoteAddress: request.ip,
    remotePort: request.socket.remotePort,
  };
}

export function buildApp({ config = loadConfig(), logger = true }: BuildAppOptions = {}): FastifyInstance {
  // Webhooks do WhatsApp podem chegar a 3 MB; o teto de 5 MiB limita o uso de memória.
  const app = Fastify({
    logger: logger ? { serializers: { req: serializeRequestForLog } } : false,
    bodyLimit: 5 * 1024 * 1024,
  });
  app.decorateRequest("rawBody", null);

  app.removeContentTypeParser("application/json");
  app.addContentTypeParser("application/json", { parseAs: "buffer" }, (request, body, done) => {
    const rawBody = Buffer.isBuffer(body) ? body : Buffer.from(body);
    request.rawBody = rawBody;
    try {
      done(null, JSON.parse(rawBody.toString("utf8")) as unknown);
    } catch {
      const error = new Error("JSON inválido.") as Error & { statusCode: number };
      error.statusCode = 400;
      done(error);
    }
  });

  app.get("/health", async () => ({ status: "ok" }));
  app.register(webhookRoutes, { config });
  app.register(messageRoutes, { config });
  return app;
}
