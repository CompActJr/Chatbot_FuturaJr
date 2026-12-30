import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { loadConfig } from "../src/config.js";
import { getIncomingMessages, getMessageStatuses, sendTextMessage, verifyMetaSignature } from "../src/modules/integration/meta-cloud-api.service.js";
import { buildApp, serializeRequestForLog } from "../src/app.js";

const appConfig = {
  nodeEnv: "test",
  host: "127.0.0.1",
  port: 4000,
  metaVerifyToken: "verify-local",
  metaAppSecret: "app-secret-local",
  metaAccessToken: "access-token-local",
  metaPhoneNumberId: "1234567890",
  metaApiVersion: "v27.0",
  internalApiToken: "internal-token-local",
};

async function withApp(t) {
  const app = buildApp({ config: appConfig, logger: false });
  await app.ready();
  t.after(() => app.close());
  return app;
}

function signPayload(payload) {
  return `sha256=${createHmac("sha256", appConfig.metaAppSecret).update(payload).digest("hex")}`;
}

test("carrega valores locais padrão e valida porta e versão da API", () => {
  const config = loadConfig({});
  assert.equal(config.port, 4000);
  assert.equal(config.metaApiVersion, "v27.0");
  assert.throws(() => loadConfig({ PORT: "70000" }), /PORT/);
  assert.throws(() => loadConfig({ META_API_VERSION: "latest" }), /META_API_VERSION/);
});

test("remove query strings dos registros de requisição para não expor o token do webhook", () => {
  const serialized = serializeRequestForLog({
    method: "GET",
    url: "/webhooks/whatsapp?hub.verify_token=segredo&hub.challenge=123",
    hostname: "localhost:4000",
    ip: "127.0.0.1",
    socket: { remotePort: 12345 },
  });

  assert.equal(serialized.url, "/webhooks/whatsapp");
  assert.equal(JSON.stringify(serialized).includes("segredo"), false);
});

test("exige segredos e credenciais do WhatsApp em produção", () => {
  assert.throws(() => loadConfig({ NODE_ENV: "production" }), /META_VERIFY_TOKEN/);
});

test("valida assinatura do webhook da Meta usando os bytes originais", () => {
  const body = Buffer.from('{"object":"whatsapp_business_account"}');
  const secret = "app-secret";
  const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

  assert.equal(verifyMetaSignature(body, signature, secret), true);
  assert.equal(verifyMetaSignature(body, signature, "wrong-secret"), false);
  assert.equal(verifyMetaSignature(body, "sha256=bad", secret), false);
  assert.equal(verifyMetaSignature(body, [], secret), false);
  assert.equal(verifyMetaSignature(body, signature, ""), false);
  assert.equal(verifyMetaSignature(undefined, signature, secret), false);
});

test("extrai mensagens e atualizações de entrega sem guardar o payload completo", () => {
  const payload = {
    object: "whatsapp_business_account",
    entry: [{ changes: [{ value: {
      messages: [{ id: "wamid.1", from: "5511999999999", type: "text", text: { body: "Oi" } }],
      statuses: [{ id: "wamid.2", status: "delivered", timestamp: "123" }],
    } }] }],
  };

  assert.deepEqual(getIncomingMessages(payload), [{ id: "wamid.1", from: "5511999999999", type: "text", text: "Oi" }]);
  assert.deepEqual(getMessageStatuses(payload), [{ id: "wamid.2", status: "delivered", timestamp: "123" }]);
  assert.deepEqual(getIncomingMessages({}), []);
});

test("envia o payload esperado à Cloud API e retorna a resposta da Meta", async (context) => {
  const originalFetch = globalThis.fetch;
  context.after(() => { globalThis.fetch = originalFetch; });
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url, options };
    return new Response(JSON.stringify({ messages: [{ id: "wamid.test" }] }), { status: 200 });
  };

  const result = await sendTextMessage({
    config: {
      metaAccessToken: "secret-token",
      metaPhoneNumberId: "1234567890",
      metaApiVersion: "v27.0",
    },
    to: "5511999999999",
    text: "Teste",
  });

  assert.equal(captured.url, "https://graph.facebook.com/v27.0/1234567890/messages");
  assert.equal(captured.options.headers.authorization, "Bearer secret-token");
  assert.deepEqual(JSON.parse(captured.options.body), {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: "5511999999999",
    type: "text",
    text: { body: "Teste" },
  });
  assert.equal(result.messages[0].id, "wamid.test");
});

test("informa que o envio está indisponível quando faltam credenciais", async () => {
  await assert.rejects(
    sendTextMessage({ config: {}, to: "5511999999999", text: "Teste" }),
    (error) => error.statusCode === 503,
  );
});

test("responde ao desafio correto do webhook e recusa token incorreto", async (t) => {
  const app = await withApp(t);
  const accepted = await app.inject({
    method: "GET",
    url: "/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify-local&hub.challenge=abc123",
  });
  const denied = await app.inject({
    method: "GET",
    url: "/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=errado&hub.challenge=abc123",
  });

  assert.equal(accepted.statusCode, 200);
  assert.equal(accepted.body, "abc123");
  assert.equal(denied.statusCode, 403);

  const missingChallenge = await app.inject({
    method: "GET",
    url: "/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify-local",
  });
  assert.equal(missingChallenge.statusCode, 403);
  assert.notEqual(missingChallenge.body, "");
});

test("recebe evento simulado assinado e rejeita payload sem assinatura", async (t) => {
  const app = await withApp(t);
  const payload = {
    object: "whatsapp_business_account",
    entry: [{ changes: [{ value: { messages: [{ id: "wamid.inject-test", from: "5511999999999", type: "text", text: { body: "Teste" } }] } }] }],
  };
  const rawBody = JSON.stringify(payload);
  const accepted = await app.inject({
    method: "POST",
    url: "/webhooks/whatsapp",
    headers: {
      "content-type": "application/json",
      "x-hub-signature-256": signPayload(rawBody),
    },
    payload: rawBody,
  });
  const denied = await app.inject({ method: "POST", url: "/webhooks/whatsapp", payload });

  assert.equal(accepted.statusCode, 200);
  assert.deepEqual(accepted.json(), { received: true, messages: 1, statuses: 0 });
  assert.equal(denied.statusCode, 401);

  const malformedJson = await app.inject({
    method: "POST",
    url: "/webhooks/whatsapp",
    headers: { "content-type": "application/json" },
    payload: "{invalid-json",
  });
  assert.equal(malformedJson.statusCode, 400);
});

test("aceita payload de webhook acima do limite padrão de 1 MiB, dentro do limite configurado", async (t) => {
  const app = await withApp(t);
  const rawBody = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [],
    padding: "x".repeat(2_800_000),
  });
  const accepted = await app.inject({
    method: "POST",
    url: "/webhooks/whatsapp",
    headers: {
      "content-type": "application/json",
      "x-hub-signature-256": signPayload(rawBody),
    },
    payload: rawBody,
  });

  assert.equal(accepted.statusCode, 200);
  assert.equal(accepted.json().received, true);
});

test("não aceita webhook quando o segredo do app não está configurado", async (t) => {
  const app = buildApp({ config: { ...appConfig, metaAppSecret: "" }, logger: false });
  await app.ready();
  t.after(() => app.close());

  const response = await app.inject({
    method: "POST",
    url: "/webhooks/whatsapp",
    headers: { "content-type": "application/json" },
    payload: JSON.stringify({ object: "whatsapp_business_account", entry: [] }),
  });
  assert.equal(response.statusCode, 503);
});

test("protege a rota interna e envia pedido autenticado", async (t) => {
  const app = await withApp(t);
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    return new Response(JSON.stringify({ messages: [{ id: "wamid.route-test" }] }), { status: 200 });
  };

  const unauthorized = await app.inject({
    method: "POST",
    url: "/api/messages",
    payload: { to: "5511999999999", text: "Teste" },
  });
  const invalid = await app.inject({
    method: "POST",
    url: "/api/messages",
    headers: { authorization: `Bearer ${appConfig.internalApiToken}` },
    payload: { to: "telefone-inválido", text: "Teste" },
  });
  const accepted = await app.inject({
    method: "POST",
    url: "/api/messages",
    headers: { authorization: `Bearer ${appConfig.internalApiToken}` },
    payload: { to: "+5511999999999", text: "Teste" },
  });

  assert.equal(unauthorized.statusCode, 401);
  assert.equal(invalid.statusCode, 400);
  assert.equal(accepted.statusCode, 200);
  assert.deepEqual(accepted.json(), { accepted: true, messageId: "wamid.route-test" });
  assert.equal(fetchCalls, 1);
});
