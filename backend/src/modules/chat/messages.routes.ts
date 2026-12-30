import { timingSafeEqual } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { type AppConfig } from "../../config.js";
import { MetaApiError, sendTextMessage } from "../integration/meta-cloud-api.service.js";

interface MessageRequestBody {
  to?: unknown;
  text?: unknown;
}

function isRecord(value: unknown): value is MessageRequestBody {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeEqualText(left: string | undefined, right: string): boolean {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export const messageRoutes: FastifyPluginAsync<{ config: AppConfig }> = async (app, { config }) => {
  app.post<{ Body: MessageRequestBody }>("/api/messages", async (request, reply) => {
    const authorization = request.headers.authorization ?? "";
    const tokenMatch = /^Bearer\s+(.+)$/i.exec(authorization);
    if (!config.internalApiToken || !tokenMatch || !safeEqualText(tokenMatch[1], config.internalApiToken)) {
      return reply.code(401).send({ error: "Acesso não autorizado." });
    }

    const body = isRecord(request.body) ? request.body : {};
    const { to, text } = body;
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
      const metaError = error instanceof MetaApiError ? error.metaError : undefined;
      const statusCode = error instanceof MetaApiError ? error.statusCode : 502;
      const message = error instanceof Error ? error.message : "Falha ao enviar mensagem.";
      request.log.error({ err: error, metaError }, "Falha ao enviar mensagem pelo WhatsApp");
      return reply.code(statusCode).send({
        error: message,
        ...(metaError?.code ? { metaCode: metaError.code } : {}),
      });
    }
  });
};