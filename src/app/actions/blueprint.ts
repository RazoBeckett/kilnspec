"use server";

import { Result } from "better-result";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { getBlueprintWorkspace, getUserPreferences } from "@/db/queries";
import { agentRuns, blueprints, messages, userPreferences } from "@/db/schema";
import {
  DEFAULT_PROVIDER,
  getDefaultModel,
  normalizeOpenAIModel,
} from "@/lib/blueprint";
import { deriveBlueprintTitle } from "@/lib/blueprint-engine";
import {
  buildBlueprintAiErrorMessage,
  runNextBlueprintStage,
} from "@/lib/openai-blueprint";
import { requireSession } from "@/lib/session";

function normalizeField(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

export async function createBlueprintAction(formData: FormData) {
  const session = await requireSession();
  const modelValue = normalizeField(formData.get("model"));
  const requestedTitle = normalizeField(formData.get("title"));
  const modelName = normalizeOpenAIModel(modelValue);

  const [blueprint] = await db
    .insert(blueprints)
    .values({
      userId: session.user.id,
      title: requestedTitle || null,
      status: "active",
      modelProvider: DEFAULT_PROVIDER,
      modelName,
    })
    .returning();

  await Promise.all([
    db.insert(messages).values({
      blueprintId: blueprint.id,
      role: "assistant",
      content: "What do you want to build?",
    }),
    db
      .insert(userPreferences)
      .values({
        userId: session.user.id,
        defaultProvider: DEFAULT_PROVIDER,
        defaultModel: modelName,
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          defaultProvider: DEFAULT_PROVIDER,
          defaultModel: modelName,
          updatedAt: new Date(),
        },
      }),
  ]);

  revalidatePath("/dashboard");
  redirect(`/blueprint/${blueprint.id}`);
}

export async function savePreferencesAction(formData: FormData) {
  const session = await requireSession();
  const modelValue = normalizeField(formData.get("model"));
  const modelName = normalizeOpenAIModel(modelValue);

  await db
    .insert(userPreferences)
    .values({
      userId: session.user.id,
      defaultProvider: DEFAULT_PROVIDER,
      defaultModel: modelName,
    })
    .onConflictDoUpdate({
      target: userPreferences.userId,
      set: {
        defaultProvider: DEFAULT_PROVIDER,
        defaultModel: modelName,
        updatedAt: new Date(),
      },
    });

  revalidatePath("/settings");
  revalidatePath("/blueprint/new");
}

export async function submitBlueprintMessageAction(
  blueprintId: string,
  content: string,
) {
  const session = await requireSession();
  const normalizedContent = content.trim();

  if (!normalizedContent) {
    return;
  }

  const workspace = await getBlueprintWorkspace(blueprintId, session.user.id);

  if (!workspace) {
    throw new Error("Blueprint not found.");
  }

  await db.insert(messages).values({
    blueprintId,
    role: "user",
    content: normalizedContent,
  });

  if (!workspace.blueprint.title) {
    await db
      .update(blueprints)
      .set({
        title: deriveBlueprintTitle(normalizedContent),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(blueprints.id, blueprintId),
          eq(blueprints.userId, session.user.id),
        ),
      );
  }

  const refreshedWorkspace = await getBlueprintWorkspace(
    blueprintId,
    session.user.id,
  );

  if (!refreshedWorkspace) {
    throw new Error("Blueprint not found after update.");
  }

  const nextStep = await runNextBlueprintStage({
    blueprint: refreshedWorkspace.blueprint,
    messages: refreshedWorkspace.messages,
    agentRuns: refreshedWorkspace.agentRuns,
  });

  if (Result.isError(nextStep)) {
    await db.insert(messages).values({
      blueprintId,
      role: "assistant",
      content: buildBlueprintAiErrorMessage(nextStep.error),
    });
  } else {
    const existingRuns = refreshedWorkspace.agentRuns.filter(
      (run) => run.agentIndex === nextStep.value.agentIndex,
    );

    await db.insert(agentRuns).values({
      blueprintId,
      agentIndex: nextStep.value.agentIndex,
      runNumber: existingRuns.length + 1,
      inputContext: {
        latestUserInput: normalizedContent,
      },
      output: nextStep.value.runOutput,
      status: "complete",
    });

    await db.insert(messages).values([
      {
        blueprintId,
        role: "agent_output",
        content: nextStep.value.agentMessage,
        agentIndex: nextStep.value.agentIndex,
      },
      {
        blueprintId,
        role: "assistant",
        content: nextStep.value.assistantMessage,
        uiSpec: nextStep.value.uiSpec ?? null,
        agentIndex: nextStep.value.agentIndex,
      },
    ]);
  }

  await db
    .update(blueprints)
    .set({
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(blueprints.id, blueprintId),
        eq(blueprints.userId, session.user.id),
      ),
    );

  revalidatePath(`/blueprint/${blueprintId}`);
  revalidatePath("/dashboard");
}

export async function getPreferredProviderAndModel() {
  const session = await requireSession();
  const preferences = await getUserPreferences(session.user.id);

  return {
    defaultProvider: DEFAULT_PROVIDER,
    defaultModel: preferences?.defaultModel ?? getDefaultModel(),
  };
}
