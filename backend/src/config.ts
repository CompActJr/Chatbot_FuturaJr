export interface AppConfig {
  nodeEnv: string;
  host: string;
  port: number;
  metaVerifyToken: string;
  metaAppSecret: string;
  metaAccessToken: string;
  metaPhoneNumberId: string;
  metaApiVersion: string;
  internalApiToken: string;
}

const requiredInProduction = [
  "META_VERIFY_TOKEN",
  "META_APP_SECRET",
  "META_ACCESS_TOKEN",
  "META_PHONE_NUMBER_ID",
  "INTERNAL_API_TOKEN",
] as const;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const missing = requiredInProduction.filter((name) => env.NODE_ENV === "production" && !env[name]);
  if (missing.length > 0) {
    throw new Error(`Configurações obrigatórias ausentes para produção: ${missing.join(", ")}`);
  }

  const port = Number(env.PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT precisa ser um número inteiro entre 1 e 65535.");
  }

  const metaApiVersion = env.META_API_VERSION ?? "v27.0";
  if (!/^v\d+\.\d+$/.test(metaApiVersion)) {
    throw new Error("META_API_VERSION precisa seguir o formato vNN.N.");
  }

  return {
    nodeEnv: env.NODE_ENV ?? "development",
    host: env.HOST ?? "0.0.0.0",
    port,
    metaVerifyToken: env.META_VERIFY_TOKEN ?? "",
    metaAppSecret: env.META_APP_SECRET ?? "",
    metaAccessToken: env.META_ACCESS_TOKEN ?? "",
    metaPhoneNumberId: env.META_PHONE_NUMBER_ID ?? "",
    metaApiVersion,
    internalApiToken: env.INTERNAL_API_TOKEN ?? "",
  };
}