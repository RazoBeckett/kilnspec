import type { AgentRun, Blueprint, BlueprintMessage } from "@/db/schema";
import { getProviderFromModel } from "@/lib/blueprint";
import type {
  ArchitectureOutput,
  ExecutionOutput,
  FeasibilityOutput,
  RiskOutput,
} from "./index";
import type { ProviderId } from "./model";
import { runBlueprintOrchestrator as runNewOrchestrator } from "./orchestrator";
import { generatePRD } from "./prd-generator";
import type { SpecialistResult } from "./types";

export interface WorkflowStep {
  agentIndex: number;
  runOutput: string;
  agentMessage: string;
  assistantMessage: string;
  uiSpec?: UiSpec;
}

type UiFormField = {
  id: string;
  label: string;
  placeholder: string;
  required: boolean;
  type: "text";
};

type UiChoiceOption = {
  label: string;
  value: string;
  description: string;
};

export type UiSpec =
  | {
      type: "FormCard";
      props: {
        question: string;
        fields: UiFormField[];
      };
    }
  | {
      type: "ChoiceCard";
      props: {
        question: string;
        options: UiChoiceOption[];
      };
    }
  | {
      type: "ConfirmCard";
      props: {
        message: string;
        confirmLabel: string;
        cancelLabel: string;
      };
    };

export type BlueprintAIError =
  | { type: "MissingAPIKeyError"; message: string; provider: ProviderId }
  | { type: "AgentExecutionError"; message: string; cause: unknown }
  | { type: "NoPendingStageError"; message: string };

function getCompletedAgentIndices(agentRuns: AgentRun[]): Set<number> {
  return new Set(
    agentRuns
      .filter((run) => run.status === "complete")
      .map((run) => run.agentIndex),
  );
}

function resultsToWorkflowStep(
  results: SpecialistResult[],
  _userInput: string,
): WorkflowStep {
  if (results.length === 0) {
    throw new Error("No results to convert to workflow step");
  }

  const firstResult = results[0];

  const agentIndexMap: Record<string, number> = {
    feasibility: 1,
    architecture: 2,
    risk: 3,
    execution: 4,
  };

  const summaries = results.map((r) => {
    switch (r.specialistId) {
      case "feasibility": {
        const output = r.output as FeasibilityOutput;
        return `Feasibility: ${output.rating} complexity`;
      }
      case "architecture": {
        const output = r.output as ArchitectureOutput;
        return `Architecture: proposed ${output.modules.length} modules`;
      }
      case "risk": {
        const output = r.output as RiskOutput;
        return `Risk: identified ${output.risks.length} risks`;
      }
      case "execution": {
        const output = r.output as ExecutionOutput;
        return `Execution: ${output.phases.length} phases planned`;
      }
      default:
        return "";
    }
  });

  const assistantMessage = [
    "I've analyzed your input across multiple specialist domains.",
    `${summaries.join(". ")}.`,
    "Please review the specialist findings and answer the follow-up questions below.",
  ].join(" ");

  const uiSpec = buildUiSpecFromResults(results);

  return {
    agentIndex: agentIndexMap[firstResult.specialistId] || 1,
    runOutput: firstResult.runOutput,
    agentMessage: firstResult.agentMessage,
    assistantMessage,
    uiSpec,
  };
}

function buildUiSpecFromResults(
  results: SpecialistResult[],
): UiSpec | undefined {
  for (const result of results) {
    switch (result.specialistId) {
      case "feasibility": {
        const d = result.output as FeasibilityOutput;
        if (d.followUpFields && d.followUpFields.length > 0) {
          return {
            type: "FormCard",
            props: {
              question: d.followUpQuestion,
              fields: d.followUpFields.map((f) => ({
                id: f.id,
                label: f.label,
                placeholder: f.placeholder,
                required: true,
                type: "text" as const,
              })),
            },
          };
        }
        break;
      }
      case "architecture": {
        const d = result.output as ArchitectureOutput;
        if (d.options && d.options.length > 0) {
          return {
            type: "ChoiceCard",
            props: {
              question: d.decisionQuestion,
              options: d.options,
            },
          };
        }
        break;
      }
      case "risk": {
        const d = result.output as RiskOutput;
        return {
          type: "ConfirmCard",
          props: {
            message: d.confirmMessage,
            confirmLabel: d.confirmLabel,
            cancelLabel: d.cancelLabel,
          },
        };
      }
      case "execution": {
        const d = result.output as ExecutionOutput;
        return {
          type: "ConfirmCard",
          props: {
            message: d.confirmMessage,
            confirmLabel: d.confirmLabel,
            cancelLabel: d.cancelLabel,
          },
        };
      }
    }
  }

  return undefined;
}

export async function runBlueprintOrchestrator({
  blueprint,
  seedMessages,
  agentRuns,
  userInput,
}: {
  blueprint: Blueprint;
  seedMessages: BlueprintMessage[];
  agentRuns: AgentRun[];
  userInput: string;
}): Promise<
  { ok: true; step: WorkflowStep } | { ok: false; error: BlueprintAIError }
> {
  const completedIndices = getCompletedAgentIndices(agentRuns);

  if (completedIndices.size >= 4) {
    return {
      ok: false,
      error: {
        type: "NoPendingStageError",
        message:
          "All specialist passes are already complete for this blueprint.",
      },
    };
  }

  const provider = getProviderFromModel(blueprint.modelName);

  const result = await runNewOrchestrator({
    blueprintId: blueprint.id,
    userInput,
    provider: provider as ProviderId,
    modelName: blueprint.modelName,
    seedMessages: seedMessages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  });

  if (!result.ok) {
    return {
      ok: false,
      error: {
        type: "AgentExecutionError",
        message: result.error || "Unknown error",
        cause: new Error(result.error),
      },
    };
  }

  if (!result.results || result.results.length === 0) {
    return {
      ok: false,
      error: {
        type: "NoPendingStageError",
        message: "No specialists are ready to run with available context.",
      },
    };
  }

  const step = resultsToWorkflowStep(result.results, userInput);

  return { ok: true, step };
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

  if (error.type === "NoPendingStageError") {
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

export type {
  ArchitectureOutput,
  ExecutionOutput,
  FeasibilityOutput,
  RiskOutput,
} from "./index";
