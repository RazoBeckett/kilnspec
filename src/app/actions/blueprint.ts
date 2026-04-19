"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  buildBlueprintAiErrorMessage,
  prepareBlueprintInteraction,
  resumeBlueprintInteraction,
  runBlueprintOrchestrator,
} from "@/agents/compat";
import { db } from "@/db";
import { getBlueprintWorkspace, getUserPreferences } from "@/db/queries";
import { agentRuns, blueprints, messages, userPreferences } from "@/db/schema";
import {
  getDefaultModel,
  getProviderFromModel,
  normalizeModelName,
} from "@/lib/blueprint";
import { deriveBlueprintTitle } from "@/lib/blueprint-engine";
import { requireSession } from "@/lib/session";

function normalizeField(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

export async function createBlueprintAction(formData: FormData) {
  const session = await requireSession();
  const modelValue = normalizeField(formData.get("model"));
  const providerValue = normalizeField(formData.get("provider"));
  const requestedTitle = normalizeField(formData.get("title"));

  const provider =
    getProviderFromModel(modelValue) || providerValue || getDefaultModel();
  const modelName = normalizeModelName(provider, modelValue);

  const [blueprint] = await db
    .insert(blueprints)
    .values({
      userId: session.user.id,
      title: requestedTitle || null,
      status: "active",
      modelProvider: provider,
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
        defaultProvider: provider,
        defaultModel: modelName,
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          defaultProvider: provider,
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
  const providerValue = normalizeField(formData.get("provider"));

  const provider =
    getProviderFromModel(modelValue) || providerValue || getDefaultModel();
  const modelName = normalizeModelName(provider, modelValue);

  await db
    .insert(userPreferences)
    .values({
      userId: session.user.id,
      defaultProvider: provider,
      defaultModel: modelName,
    })
    .onConflictDoUpdate({
      target: userPreferences.userId,
      set: {
        defaultProvider: provider,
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

  const resumedInput = await resumeBlueprintInteraction({
    blueprint: refreshedWorkspace.blueprint,
    userInput: normalizedContent,
  });

  const orchestratorInput = resumedInput.ok
    ? resumedInput.input
    : normalizedContent;

  const nextStep = await runBlueprintOrchestrator({
    blueprint: refreshedWorkspace.blueprint,
    seedMessages: refreshedWorkspace.messages.slice(0, -1),
    agentRuns: refreshedWorkspace.agentRuns,
    userInput: orchestratorInput,
  });

  if (!nextStep.ok) {
    await db.insert(messages).values({
      blueprintId,
      role: "assistant",
      content: buildBlueprintAiErrorMessage(nextStep.error),
    });
  } else {
    const runCountByAgentIndex = refreshedWorkspace.agentRuns.reduce<
      Record<number, number>
    >((counts, run) => {
      counts[run.agentIndex] = (counts[run.agentIndex] ?? 0) + 1;
      return counts;
    }, {});

    await db.transaction(async (tx) => {
      if (nextStep.step.agentRuns.length > 0) {
        await tx.insert(agentRuns).values(
          nextStep.step.agentRuns.map((run) => ({
            blueprintId,
            agentIndex: run.agentIndex,
            runNumber: (runCountByAgentIndex[run.agentIndex] ?? 0) + 1,
            inputContext: {
              latestUserInput: normalizedContent,
            },
            output: run.runOutput,
            status: run.status,
          })),
        );
      }

      const nextMessages = [
        ...nextStep.step.agentRuns.map((run) => ({
          blueprintId,
          role: "agent_output" as const,
          content: run.agentMessage,
          agentIndex: run.agentIndex,
        })),
        {
          blueprintId,
          role: "assistant" as const,
          content: nextStep.step.assistantMessage,
          uiSpec: nextStep.step.uiSpec ?? null,
          agentIndex: null,
        },
      ];

      await tx.insert(messages).values(nextMessages);
    });

    void prepareBlueprintInteraction({
      blueprint: refreshedWorkspace.blueprint,
      step: nextStep.step,
    });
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
    defaultProvider: preferences?.defaultProvider ?? getDefaultModel(),
    defaultModel: preferences?.defaultModel ?? getDefaultModel(),
  };
}
