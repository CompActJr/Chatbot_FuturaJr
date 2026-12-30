import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (
    !Buffer.isBuffer(rawBody) ||
    !appSecret ||
    typeof signatureHeader !== "string" ||
    !signatureHeader.startsWith("sha256=")
  ) return false;
  const hexDigest = signatureHeader.slice("sha256=".length);
  if (!/^[a-f0-9]{64}$/i.test(hexDigest)) return false;

  const received = Buffer.from(hexDigest, "hex");
  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function sendTextMessage({ config, to, text }) {
  if (!config.metaAccessToken || !config.metaPhoneNumberId) {
    const error = new Error("As credenciais da WhatsApp Cloud API ainda não foram configuradas.");
    error.statusCode = 503;
    throw error;
  }
  if (!/^\d{5,30}$/.test(config.metaPhoneNumberId)) {
    const error = new Error("META_PHONE_NUMBER_ID deve conter somente números.");
    error.statusCode = 500;
    throw error;
  }

  const url = `https://graph.facebook.com/${config.metaApiVersion}/${config.metaPhoneNumberId}/messages`;
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.metaAccessToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "text",
        text: { body: text },
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    const error = new Error("Não foi possível acessar a WhatsApp Cloud API.");
    error.statusCode = 502;
    throw error;
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error("A Meta recusou a solicitação de envio da mensagem.");
    error.statusCode = 502;
    error.metaError = {
      code: result.error?.code,
      subcode: result.error?.error_subcode,
      type: result.error?.type,
      message: result.error?.message,
      fbtraceId: result.error?.fbtrace_id,
    };
    throw error;
  }

  return result;
}

export function getIncomingMessages(payload) {
  const messages = [];
  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      for (const message of change?.value?.messages ?? []) {
        messages.push({ id: message.id, from: message.from, type: message.type, text: message.text?.body });
      }
    }
  }
  return messages;
}

export function getMessageStatuses(payload) {
  const statuses = [];
  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      for (const status of change?.value?.statuses ?? []) {
        statuses.push({ id: status.id, status: status.status, timestamp: status.timestamp });
      }
    }
  }
  return statuses;
}
