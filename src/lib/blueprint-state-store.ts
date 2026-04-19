import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { blueprintStateEntries } from "@/db/schema";

export type BlueprintStateNamespace = "context" | "decision" | "orchestrator";

export async function getStateEntry(
  blueprintId: string,
  namespace: BlueprintStateNamespace,
  key: string,
): Promise<string | null> {
  const entry = await db.query.blueprintStateEntries.findFirst({
    where: and(
      eq(blueprintStateEntries.blueprintId, blueprintId),
      eq(blueprintStateEntries.namespace, namespace),
      eq(blueprintStateEntries.key, key),
    ),
  });

  return entry?.value ?? null;
}

export async function setStateEntry(
  blueprintId: string,
  namespace: BlueprintStateNamespace,
  key: string,
  value: string,
): Promise<void> {
  await db
    .insert(blueprintStateEntries)
    .values({
      blueprintId,
      namespace,
      key,
      value,
    })
    .onConflictDoUpdate({
      target: [
        blueprintStateEntries.blueprintId,
        blueprintStateEntries.namespace,
        blueprintStateEntries.key,
      ],
      set: {
        value,
        updatedAt: new Date(),
      },
    });
}

export async function getStateEntries(
  blueprintId: string,
  namespace: BlueprintStateNamespace,
  keys?: string[],
): Promise<Record<string, string>> {
  if (keys && keys.length === 0) {
    return {};
  }

  const whereCondition = keys
    ? and(
        eq(blueprintStateEntries.blueprintId, blueprintId),
        eq(blueprintStateEntries.namespace, namespace),
        inArray(blueprintStateEntries.key, keys),
      )
    : and(
        eq(blueprintStateEntries.blueprintId, blueprintId),
        eq(blueprintStateEntries.namespace, namespace),
      );

  const entries = await db.query.blueprintStateEntries.findMany({
    where: whereCondition,
  });

  return entries.reduce<Record<string, string>>((acc, entry) => {
    acc[entry.key] = entry.value;
    return acc;
  }, {});
}

export async function clearStateNamespace(
  blueprintId: string,
  namespace: BlueprintStateNamespace,
): Promise<void> {
  await db
    .delete(blueprintStateEntries)
    .where(
      and(
        eq(blueprintStateEntries.blueprintId, blueprintId),
        eq(blueprintStateEntries.namespace, namespace),
      ),
    );
}
