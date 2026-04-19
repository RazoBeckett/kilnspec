import type { AgentRun, Blueprint, BlueprintMessage } from "@/db/schema";
import { getProviderFromModel, type UiSpec } from "@/lib/blueprint";
import type { ProviderId } from "./model";
import { runBlueprintOrchestrator as runMasterOrchestrator } from "./orchestrator";
import { generatePRD } from "./prd-generator";

export interface WorkflowAgentRun {
  agentIndex: number;
  runOutput: string;
  agentMessage: string;
  status: "idle" | "failed";
}

export interface WorkflowStep {
  agentRuns: WorkflowAgentRun[];
  assistantMessage: string;
  uiSpec?: UiSpec;
}

export type BlueprintAIError =
  | { type: "MissingAPIKeyError"; message: string; provider: ProviderId }
  | { type: "AgentExecutionError"; message: string; cause: unknown };

const AGENT_INDEX_MAP = {
  feasibility: 1,
  architecture: 2,
  risk: 3,
  execution: 4,
} as const;

export async function runBlueprintOrchestrator({
  blueprint,
  seedMessages,
  agentRuns: _agentRuns,
  userInput,
}: {
  blueprint: Blueprint;
  seedMessages: BlueprintMessage[];
  agentRuns: AgentRun[];
  userInput: string;
}): Promise<
  { ok: true; step: WorkflowStep } | { ok: false; error: BlueprintAIError }
> {
  const provider = getProviderFromModel(blueprint.modelName);

  const result = await runMasterOrchestrator({
    blueprintId: blueprint.id,
    userInput,
    provider: provider as ProviderId,
    modelName: blueprint.modelName,
    seedMessages: seedMessages.map((message) => ({
      role: message.role,
      content: message.content,
    })),
  });

  if (!result.ok || !result.turn) {
    return {
      ok: false,
      error: {
        type: "AgentExecutionError",
        message: result.error || "Unknown error",
        cause: new Error(result.error || "Unknown error"),
      },
    };
  }

  return {
    ok: true,
    step: {
      agentRuns: (result.results ?? []).map((run) => ({
        agentIndex: AGENT_INDEX_MAP[run.specialistId],
        runOutput: run.runOutput,
        agentMessage: run.agentMessage,
        status: "idle",
      })),
      assistantMessage: result.turn.assistantMessage,
      uiSpec: result.turn.uiSpec,
    },
  };
}

export async function prepareBlueprintInteraction({
  blueprint: _blueprint,
  step: _step,
}: {
  blueprint: Blueprint;
  step: WorkflowStep;
}): Promise<
  { ok: true; prepared: boolean } | { ok: false; error: BlueprintAIError }
> {
  return { ok: true, prepared: false };
}

export async function resumeBlueprintInteraction({
  blueprint: _blueprint,
  userInput,
}: {
  blueprint: Blueprint;
  userInput: string;
}): Promise<
  { ok: true; input: string } | { ok: false; error: BlueprintAIError }
> {
  return { ok: true, input: userInput };
}

export async function generateBlueprintDocument({
  blueprint,
  messages,
}: {
  blueprint: Blueprint;
  messages: BlueprintMessage[];
}): Promise<
  { ok: true; content: string } | { ok: false; error: BlueprintAIError }
> {
  const provider = getProviderFromModel(blueprint.modelName);

  const result = await generatePRD({
    blueprintId: blueprint.id,
    messages,
    modelConfig: {
      provider: provider as ProviderId,
      modelName: blueprint.modelName,
    },
  });

  if (!result.ok) {
    return {
      ok: false,
      error: {
        type: "AgentExecutionError",
        message: result.error,
        cause: new Error(result.error),
      },
    };
  }

  return { ok: true, content: result.content };
}

export function buildBlueprintAiErrorMessage(error: BlueprintAIError): string {
  if (error.type === "MissingAPIKeyError") {
    return error.message;
  }

  if (error.type === "AgentExecutionError") {
    const cause = error.cause;
    if (cause instanceof Error) {
      return `AI Error: ${cause.message}`;
    }
    return `AI Error: ${String(cause)}`;
  }

  return "The agent run failed. Check your API key, selected model, and network access, then retry.";
}

export const SPECIALIST_AGENT_NAMES = {
  feasibility: "Feasibility Analyst",
  architecture: "Architecture Planner",
  risk: "Risk Analyst",
  execution: "Execution Planner",
} as const;
