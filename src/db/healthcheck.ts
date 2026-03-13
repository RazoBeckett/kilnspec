import { config as loadEnv } from "dotenv";
import { sql as drizzleSql } from "drizzle-orm";

loadEnv({ path: ".env.local" });
loadEnv();

async function main() {
  const [{ db, postgresClient }, { blueprints }] = await Promise.all([
    import("./index"),
    import("./schema"),
  ]);

  try {
    const [{ ready }] = await db.execute<{ ready: number }>(
      drizzleSql`select 1 as ready`,
    );
    const blueprintCount = await db.$count(blueprints);

    if (ready !== 1) {
      throw new Error("Database ping query failed.");
    }

    console.log(`drizzle_check=ok blueprints_count=${blueprintCount}`);
  } finally {
    await postgresClient.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error("drizzle_check=failed", error);
  process.exitCode = 1;
});
