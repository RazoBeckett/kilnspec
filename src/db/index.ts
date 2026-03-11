import { drizzle } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";
import { getDatabaseUrl } from "./env";
import * as schema from "./schema";

type GlobalDb = {
  postgresClient?: Sql;
};

const globalDb = globalThis as typeof globalThis & GlobalDb;

const parsedMaxConnections = Number.parseInt(
  process.env.POSTGRES_MAX_CONNECTIONS ?? "10",
  10,
);
const maxConnections =
  Number.isFinite(parsedMaxConnections) && parsedMaxConnections > 0
    ? parsedMaxConnections
    : 10;

export const postgresClient =
  globalDb.postgresClient ??
  postgres(getDatabaseUrl(), {
    max: maxConnections,
    prepare: false,
    idle_timeout: 20,
    connect_timeout: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalDb.postgresClient = postgresClient;
}

export const db = drizzle(postgresClient, {
  schema,
});
