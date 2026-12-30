import { sendTextMessage } from "../integration/meta-cloud-api.service.js";
import { timingSafeEqual } from "node:crypto";

function safeEqualText(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left ?? "");
  const b = Buffer.from(right ?? "");
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export async function messageRoutes(app, { config }) {
  app.post("/api/messages", async (request, reply) => {
    const authorization = request.headers.authorization ?? "";
    const tokenMatch = /^Bearer\s+(.+)$/i.exec(authorization);
    if (!config.internalApiToken || !tokenMatch || !safeEqualText(tokenMatch[1], config.internalApiToken)) {
      return reply.code(401).send({ error: "Acesso não autorizado." });
    }

    const { to, text } = request.body ?? {};
    if (
      typeof to !== "string" ||
      !/^\+?[1-9]\d{7,14}$/.test(to) ||
      typeof text !== "string" ||
      !text.trim() ||
      text.trim().length > 4096
    ) {
      return reply.code(400).send({ error: "Informe um telefone internacional válido em 'to' e um texto de 1 a 4096 caracteres." });
    }

    try {
      const result = await sendTextMessage({ config, to: to.replace(/^\+/, ""), text: text.trim() });
      return reply.code(200).send({ accepted: true, messageId: result.messages?.[0]?.id ?? null });
    } catch (error) {
      request.log.error({ err: error, metaError: error.metaError }, "Falha ao enviar mensagem pelo WhatsApp");
      return reply.code(error.statusCode ?? 502).send({
        error: error.message,
        ...(error.metaError?.code ? { metaCode: error.metaError.code } : {}),
      });
    }
  });
}
