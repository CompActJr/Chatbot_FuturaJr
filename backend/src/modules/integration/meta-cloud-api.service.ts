import { createHmac, timingSafeEqual } from "node:crypto";
import type { AppConfig } from "../../config.js";

export interface IncomingMessage {
  id?: string;
  from?: string;
  type?: string;
  text?: string;
}

export interface MessageStatus {
  id?: string;
  status?: string;
  timestamp?: string;
}

interface MetaApiErrorBody {
  code?: number;
  error_subcode?: number;
  type?: string;
  message?: string;
  fbtrace_id?: string;
}

export class MetaApiError extends Error {
  readonly statusCode: number;
  readonly metaError?: MetaApiErrorBody;

  constructor(message: string, statusCode: number, metaError?: MetaApiErrorBody) {
    super(message);
    this.name = "MetaApiError";
    this.statusCode = statusCode;
    this.metaError = metaError;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function verifyMetaSignature(
  rawBody: Buffer | null | undefined,
  signatureHeader: string | undefined,
  appSecret: string,
): boolean {
  if (!rawBody || !appSecret || typeof signatureHeader !== "string" || !signatureHeader.startsWith("sha256=")) return false;
  const hexDigest = signatureHeader.slice("sha256=".length);
  if (!/^[a-f0-9]{64}$/i.test(hexDigest)) return false;

  const received = Buffer.from(hexDigest, "hex");
  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function sendTextMessage({
  config,
  to,
  text,
}: {
  config: Pick<AppConfig, "metaAccessToken" | "metaPhoneNumberId" | "metaApiVersion">;
  to: string;
  text: string;
}): Promise<{ messages?: Array<{ id?: string }>; [key: string]: unknown }> {
  if (!config.metaAccessToken || !config.metaPhoneNumberId) {
    throw new MetaApiError("As credenciais da WhatsApp Cloud API ainda não foram configuradas.", 503);
  }
  if (!/^\d{5,30}$/.test(config.metaPhoneNumberId)) {
    throw new MetaApiError("META_PHONE_NUMBER_ID deve conter somente números.", 500);
  }

  const url = `https://graph.facebook.com/${config.metaApiVersion}/${config.metaPhoneNumberId}/messages`;
  let response: Response;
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
    throw new MetaApiError("Não foi possível acessar a WhatsApp Cloud API.", 502);
  }

  const result: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorBody = isRecord(result) && isRecord(result.error) ? result.error as MetaApiErrorBody : undefined;
    throw new MetaApiError("A Meta recusou a solicitação de envio da mensagem.", 502, errorBody);
  }

  return isRecord(result) ? result as { messages?: Array<{ id?: string }>; [key: string]: unknown } : {};
}

export function getIncomingMessages(payload: unknown): IncomingMessage[] {
  if (!isRecord(payload) || !Array.isArray(payload.entry)) return [];
  const messages: IncomingMessage[] = [];

  for (const entry of payload.entry) {
    if (!isRecord(entry) || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes) {
      if (!isRecord(change) || !isRecord(change.value) || !Array.isArray(change.value.messages)) continue;
      for (const message of change.value.messages) {
        if (!isRecord(message)) continue;
        const text = isRecord(message.text) && typeof message.text.body === "string" ? message.text.body : undefined;
        messages.push({
          ...(typeof message.id === "string" ? { id: message.id } : {}),
          ...(typeof message.from === "string" ? { from: message.from } : {}),
          ...(typeof message.type === "string" ? { type: message.type } : {}),
          ...(text !== undefined ? { text } : {}),
        });
      }
    }
  }
  return messages;
}

export function getMessageStatuses(payload: unknown): MessageStatus[] {
  if (!isRecord(payload) || !Array.isArray(payload.entry)) return [];
  const statuses: MessageStatus[] = [];

  for (const entry of payload.entry) {
    if (!isRecord(entry) || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes) {
      if (!isRecord(change) || !isRecord(change.value) || !Array.isArray(change.value.statuses)) continue;
      for (const status of change.value.statuses) {
        if (!isRecord(status)) continue;
        statuses.push({
          ...(typeof status.id === "string" ? { id: status.id } : {}),
          ...(typeof status.status === "string" ? { status: status.status } : {}),
          ...(typeof status.timestamp === "string" ? { timestamp: status.timestamp } : {}),
        });
      }
    }
  }
  return statuses;
}