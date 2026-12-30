import Fastify from "fastify";
import { loadConfig } from "./config.js";
import { webhookRoutes } from "./modules/interceptor/webhook.routes.js";
import { messageRoutes } from "./modules/chat/messages.routes.js";

export function buildApp({ config = loadConfig(), logger = true } = {}) {
  // Webhooks do WhatsApp podem chegar a 3 MB; o teto de 5 MiB deixa margem e limita o uso de memória.
  const app = Fastify({ logger, bodyLimit: 5 * 1024 * 1024 });

  app.removeContentTypeParser("application/json");
  app.addContentTypeParser("application/json", { parseAs: "buffer" }, (request, body, done) => {
    request.rawBody = body;
    try {
      done(null, JSON.parse(body.toString("utf8")));
    } catch (error) {
      error.statusCode = 400;
      done(error);
    }
  });

  app.get("/health", async () => ({ status: "ok" }));
  app.register(webhookRoutes, { config });
  app.register(messageRoutes, { config });

  return app;
}
