import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  agentRuns,
  blueprints,
  documents,
  messages,
  userPreferences,
} from "@/db/schema";

function toErrorDetails(error: unknown) {
  if (error instanceof Error) {
    if (error.cause instanceof Error) {
      return `${error.message} | cause: ${error.cause.message}`;
    }
    if (typeof error.cause === "string") {
      return `${error.message} | cause: ${error.cause}`;
    }
    return error.message;
  }

  return String(error);
}

export async function getBlueprintHistory(userId: string) {
  return db
    .select()
    .from(blueprints)
    .where(eq(blueprints.userId, userId))
    .orderBy(desc(blueprints.updatedAt));
}

export async function getUserPreferences(userId: string) {
  const [preference] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  return preference ?? null;
}

export async function getBlueprintWorkspace(
  blueprintId: string,
  userId: string,
) {
  const [blueprint] = await db
    .select()
    .from(blueprints)
    .where(and(eq(blueprints.id, blueprintId), eq(blueprints.userId, userId)))
    .limit(1);

  if (!blueprint) {
    return null;
  }

  const [
    workspaceMessagesResult,
    workspaceAgentRunsResult,
    workspaceDocumentsResult,
  ] = await Promise.allSettled([
    db
      .select()
      .from(messages)
      .where(eq(messages.blueprintId, blueprintId))
      .orderBy(asc(messages.createdAt)),
    db
      .select()
      .from(agentRuns)
      .where(eq(agentRuns.blueprintId, blueprintId))
      .orderBy(asc(agentRuns.createdAt)),
    db
      .select()
      .from(documents)
      .where(eq(documents.blueprintId, blueprintId))
      .orderBy(desc(documents.updatedAt)),
  ]);

  if (workspaceMessagesResult.status === "rejected") {
    throw workspaceMessagesResult.reason;
  }

  if (workspaceDocumentsResult.status === "rejected") {
    throw workspaceDocumentsResult.reason;
  }

  const workspaceAgentRuns =
    workspaceAgentRunsResult.status === "fulfilled"
      ? workspaceAgentRunsResult.value
      : [];

  if (workspaceAgentRunsResult.status === "rejected") {
    console.error("[DB] Failed to load agent runs, continuing without them", {
      blueprintId,
      userId,
      error: toErrorDetails(workspaceAgentRunsResult.reason),
    });
  }

  return {
    blueprint,
    messages: workspaceMessagesResult.value,
    agentRuns: workspaceAgentRuns,
    documents: workspaceDocumentsResult.value,
  };
}
