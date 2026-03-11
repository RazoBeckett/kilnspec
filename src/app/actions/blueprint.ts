"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { getBlueprintWorkspace, getUserPreferences } from "@/db/queries";
import { agentRuns, blueprints, messages, userPreferences } from "@/db/schema";
import {
  getDefaultModel,
  isModelForProvider,
  isProviderId,
} from "@/lib/blueprint";
import {
  buildWorkflowStep,
  deriveBlueprintTitle,
} from "@/lib/blueprint-engine";
import { requireSession } from "@/lib/session";

function normalizeField(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

export async function createBlueprintAction(formData: FormData) {
  const session = await requireSession();
  const providerValue = normalizeField(formData.get("provider"));
  const modelValue = normalizeField(formData.get("model"));
  const requestedTitle = normalizeField(formData.get("title"));

  if (!isProviderId(providerValue)) {
    throw new Error("Invalid provider.");
  }

  const modelName = isModelForProvider(providerValue, modelValue)
    ? modelValue
    : getDefaultModel(providerValue);

  const [blueprint] = await db
    .insert(blueprints)
    .values({
      userId: session.user.id,
      title: requestedTitle || null,
      status: "active",
      modelProvider: providerValue,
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
        defaultProvider: providerValue,
        defaultModel: modelName,
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          defaultProvider: providerValue,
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
  const providerValue = normalizeField(formData.get("provider"));
  const modelValue = normalizeField(formData.get("model"));

  if (!isProviderId(providerValue)) {
    throw new Error("Invalid provider.");
  }

  const modelName = isModelForProvider(providerValue, modelValue)
    ? modelValue
    : getDefaultModel(providerValue);

  await db
    .insert(userPreferences)
    .values({
      userId: session.user.id,
      defaultProvider: providerValue,
      defaultModel: modelName,
    })
    .onConflictDoUpdate({
      target: userPreferences.userId,
      set: {
        defaultProvider: providerValue,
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

  const nextStep = buildWorkflowStep(refreshedWorkspace.messages);

  if (nextStep) {
    const existingRuns = refreshedWorkspace.agentRuns.filter(
      (run) => run.agentIndex === nextStep.agentIndex,
    );

    await db.insert(agentRuns).values({
      blueprintId,
      agentIndex: nextStep.agentIndex,
      runNumber: existingRuns.length + 1,
      inputContext: {
        latestUserInput: normalizedContent,
      },
      output: nextStep.runOutput,
      status: "complete",
    });

    await db.insert(messages).values([
      {
        blueprintId,
        role: "agent_output",
        content: nextStep.agentMessage,
        agentIndex: nextStep.agentIndex,
      },
      {
        blueprintId,
        role: "assistant",
        content: nextStep.assistantMessage,
        uiSpec: nextStep.uiSpec ?? null,
        agentIndex: nextStep.agentIndex,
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
  return getUserPreferences(session.user.id);
}
