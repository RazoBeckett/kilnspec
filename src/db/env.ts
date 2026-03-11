const DEFAULT_POSTGRES_HOST = "127.0.0.1";
const DEFAULT_POSTGRES_PORT = "5432";

function readEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export function getDatabaseUrl(): string {
  const directUrl = readEnv("DATABASE_URL");
  if (directUrl) {
    return directUrl;
  }

  const user = readEnv("POSTGRES_USER");
  const password = readEnv("POSTGRES_PASSWORD");
  const database = readEnv("POSTGRES_DB");

  if (!user || !password || !database) {
    throw new Error(
      "Database configuration is missing. Set DATABASE_URL or POSTGRES_USER, POSTGRES_PASSWORD, and POSTGRES_DB.",
    );
  }

  const host = readEnv("POSTGRES_HOST") ?? DEFAULT_POSTGRES_HOST;
  const port = readEnv("POSTGRES_PORT") ?? DEFAULT_POSTGRES_PORT;
  const sslMode = readEnv("POSTGRES_SSLMODE");

  const url = new URL(
    `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${database}`,
  );

  if (sslMode) {
    url.searchParams.set("sslmode", sslMode);
  }

  return url.toString();
}
