import { Redis } from "ioredis";

type GlobalValkey = {
  valkey?: Redis;
};

const globalValkey = globalThis as typeof globalThis & GlobalValkey;

function parsePort(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const valkeyUrl = process.env.VALKEY_URL?.trim();

const valkeyOptions = {
  lazyConnect: true,
  maxRetriesPerRequest: 3,
  enableAutoPipelining: true,
};

export const valkey =
  globalValkey.valkey ??
  (valkeyUrl
    ? new Redis(valkeyUrl, valkeyOptions)
    : new Redis({
        host: process.env.VALKEY_HOST?.trim() || "127.0.0.1",
        port: parsePort(process.env.VALKEY_PORT, 6379),
        password: process.env.VALKEY_PASSWORD?.trim() || undefined,
        ...valkeyOptions,
      }));

if (process.env.NODE_ENV !== "production") {
  globalValkey.valkey = valkey;
}
