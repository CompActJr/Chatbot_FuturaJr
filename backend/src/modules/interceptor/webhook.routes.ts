import { timingSafeEqual } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import type { AppConfig } from "../../config.js";
import { getIncomingMessages, getMessageStatuses, verifyMetaSignature } from "../integration/meta-cloud-api.service.js";

interface MetaWebhookQuery {
  "hub.mode"?: string;
  "hub.verify_token"?: string;
  "hub.challenge"?: string;
}

function safeEqualText(left: string | undefined, right: string): boolean {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export const webhookRoutes: FastifyPluginAsync<{ config: AppConfig }> = async (app, { config }) => {
  app.get<{ Querystring: MetaWebhookQuery }>("/webhooks/whatsapp", async (request, reply) => {
    const { "hub.mode": mode, "hub.verify_token": token, "hub.challenge": challenge } = request.query;
    if (mode !== "subscribe" || !challenge || !safeEqualText(token, config.metaVerifyToken)) {
      return reply.code(403).send({ error: "Verificação do webhook recusada." });
    }
    return reply.code(200).type("text/plain").send(challenge);
  });

  app.post<{ Body: unknown }>("/webhooks/whatsapp", async (request, reply) => {
    if (!config.metaAppSecret) {
      request.log.error("META_APP_SECRET não está configurado; webhook recusado.");
      return reply.code(503).send({ error: "A validação da assinatura do webhook não está configurada." });
    }

    const signature = request.headers["x-hub-signature-256"];
    if (!verifyMetaSignature(request.rawBody, typeof signature === "string" ? signature : undefined, config.metaAppSecret)) {
      return reply.code(401).send({ error: "Assinatura da Meta inválida." });
    }

    if (typeof request.body !== "object" || request.body === null || (request.body as { object?: unknown }).object !== "whatsapp_business_account") {
      return reply.code(200).send({ received: true, ignored: true });
    }

    const messages = getIncomingMessages(request.body);
    const statuses = getMessageStatuses(request.body);
    for (const message of messages) {
      // Evita registrar texto e telefone de pessoas nos logs.
      request.log.info({ messageId: message.id, type: message.type }, "Mensagem do WhatsApp recebida");
    }
    for (const status of statuses) {
      request.log.info({ messageId: status.id, status: status.status }, "Status de mensagem do WhatsApp recebido");
    }

    return reply.code(200).send({ received: true, messages: messages.length, statuses: statuses.length });
  });
};