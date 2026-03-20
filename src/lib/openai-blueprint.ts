import { Agent, OpenAIChatCompletionsModel, run } from "@openai/agents";
import { Result, TaggedError } from "better-result";
import OpenAI from "openai";
import { z } from "zod";
import type { AgentRun, Blueprint, BlueprintMessage } from "@/db/schema";
import {
  AGENTS,
  type AgentIndex,
  type ChoiceOption,
  type FormField,
  getProviderFromModel,
  normalizeModelName,
  type ProviderId,
  type UiSpec,
} from "@/lib/blueprint";

const complexitySchema = z.enum(["simple", "moderate", "complex"]);
const riskLevelSchema = z.enum(["low", "medium", "high"]);

const feasibilitySchema = z.object({
  rating: complexitySchema,
  summary: z.string().min(48),
  dependencies: z.array(z.string().min(2)).min(2).max(6),
  blockers: z.array(z.string().min(2)).max(4),
  followUpQuestion: z.string().min(12),
  followUpFields: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z0-9-]+$/),
        label: z.string().min(2),
        placeholder: z.string().min(2),
      }),
    )
    .min(2)
    .max(3),
  assistantMessage: z.string().min(24),
});

const architectureSchema = z.object({
  stackSummary: z.string().min(48),
  modules: z.array(z.string().min(2)).min(3).max(6),
  entities: z.array(z.string().min(2)).min(3).max(6),
  decisionQuestion: z.string().min(12),
  options: z
    .array(
      z.object({
        label: z.string().min(2),
        value: z.string().regex(/^[a-z0-9-_]+$/),
        description: z.string().min(8),
      }),
    )
    .min(2)
    .max(4),
  assistantMessage: z.string().min(24),
});

const riskSchema = z.object({
  summary: z.string().min(48),
  risks: z
    .array(
      z.object({
        title: z.string().min(2),
        likelihood: riskLevelSchema,
        impact: riskLevelSchema,
        mitigation: z.string().min(8),
      }),
    )
    .min(3)
    .max(5),
  confirmMessage: z.string().min(16),
  confirmLabel: z.string().min(2),
  cancelLabel: z.string().min(2),
  assistantMessage: z.string().min(24),
});

const executionSchema = z.object({
  summary: z.string().min(48),
  phases: z
    .array(
      z.object({
        name: z.string().min(2),
        goal: z.string().min(8),
        duration: z.string().min(2),
      }),
    )
    .min(3)
    .max(4),
  mvpDefinition: z.string().min(12),
  launchChecklist: z.array(z.string().min(4)).min(3).max(6),
  confirmMessage: z.string().min(16),
  confirmLabel: z.string().min(2),
  cancelLabel: z.string().min(2),
  assistantMessage: z.string().min(24),
});

type FeasibilityOutput = z.infer<typeof feasibilitySchema>;

class MissingAPIKeyError extends TaggedError("MissingAPIKeyError")<{
  message: string;
  provider: ProviderId;
}>() {}

class AgentExecutionError extends TaggedError("AgentExecutionError")<{
  message: string;
  cause: unknown;
}>() {}

class NoPendingStageError extends TaggedError("NoPendingStageError")<{
  message: string;
}>() {}

export type BlueprintAIError =
  | MissingAPIKeyError
  | AgentExecutionError
  | NoPendingStageError;

interface WorkflowStep {
  agentIndex: AgentIndex;
  runOutput: string;
  agentMessage: string;
  assistantMessage: string;
  uiSpec?: UiSpec;
}

function getModel(blueprint: Blueprint) {
  return normalizeModelName(
    blueprint.modelProvider as ProviderId,
    blueprint.modelName,
  );
}

function getProvider(blueprint: Blueprint): ProviderId {
  return getProviderFromModel(blueprint.modelName);
}

function ensureAPIKey(blueprint: Blueprint) {
  const provider = getProvider(blueprint);

  if (provider === "groq") {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return Result.err<true, MissingAPIKeyError>(
        new MissingAPIKeyError({
          message: "Set GROQ_API_KEY before running blueprint agents.",
          provider: "groq",
        }),
      );
    }
  } else {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      return Result.err<true, MissingAPIKeyError>(
        new MissingAPIKeyError({
          message: "Set OPENAI_API_KEY before running blueprint agents.",
          provider: "openai",
        }),
      );
    }
  }

  return Result.ok(true);
}

function createModel(provider: ProviderId, modelName: string) {
  if (provider === "groq") {
    const client = new OpenAI({
      baseURL: "https://api.groq.com/openai/v1",
      apiKey: process.env.GROQ_API_KEY || "",
    });
    return new OpenAIChatCompletionsModel(client, modelName);
  }
  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || "",
  });
  return new OpenAIChatCompletionsModel(client, modelName);
}

function getModelForBlueprint(blueprint: Blueprint) {
  const provider = getProvider(blueprint);
  const modelName = getModel(blueprint);
  return createModel(provider, modelName);
}

function getNextAgentIndex(agentRuns: AgentRun[]) {
  return AGENTS.find(
    (agent) =>
      !agentRuns.some(
        (runEntry) =>
          runEntry.agentIndex === agent.index && runEntry.status === "complete",
      ),
  )?.index;
}

function formatTranscript(messages: BlueprintMessage[]) {
  return messages
    .map((message) => {
      const roleLabel =
        message.role === "assistant"
          ? "Orchestrator"
          : message.role === "agent_output"
            ? "Specialist"
            : "User";
      return `${roleLabel}: ${message.content}`;
    })
    .join("\n");
}

function formatAgentHistory(agentRuns: AgentRun[]) {
  if (agentRuns.length === 0) {
    return "No prior specialist passes.";
  }

  return agentRuns
    .map((agentRun) => {
      const agentName =
        AGENTS.find((agent) => agent.index === agentRun.agentIndex)?.name ??
        `Agent ${agentRun.agentIndex}`;
      return `${agentName}\n${agentRun.output ?? "No output recorded."}`;
    })
    .join("\n\n");
}

function buildSharedContext(
  blueprint: Blueprint,
  messages: BlueprintMessage[],
  agentRuns: AgentRun[],
) {
  return [
    `Project title: ${blueprint.title ?? "Untitled Blueprint"}`,
    `Locked OpenAI model: ${getModel(blueprint)}`,
    "",
    "Conversation transcript:",
    formatTranscript(messages),
    "",
    "Previous specialist outputs:",
    formatAgentHistory(agentRuns),
  ].join("\n");
}

function buildFeasibilityFields(
  fields: FeasibilityOutput["followUpFields"],
): FormField[] {
  return fields.map((field) => ({
    id: field.id,
    label: field.label,
    placeholder: field.placeholder,
    required: true,
    type: "text",
  }));
}

function formatList(title: string, items: string[]) {
  return `${title}\n${items.map((item) => `- ${item}`).join("\n")}`;
}

function formatRiskLine({
  title,
  likelihood,
  impact,
  mitigation,
}: z.infer<typeof riskSchema>["risks"][number]) {
  return `- ${title} | likelihood: ${likelihood} | impact: ${impact} | mitigation: ${mitigation}`;
}

async function runStructuredAgent<TOutput extends z.ZodObject>({
  name,
  instructions,
  input,
  model,
  outputType,
}: {
  name: string;
  instructions: string;
  input: string;
  model: OpenAIChatCompletionsModel;
  outputType: TOutput;
}): Promise<Result<z.infer<TOutput>, AgentExecutionError>> {
  try {
    const agent = new Agent({
      name,
      instructions,
      model,
      outputType,
    });

    const result = await run(agent, input);

    if (!result.finalOutput) {
      throw new Error(`${name} produced no structured output.`);
    }

    return Result.ok(result.finalOutput as z.infer<TOutput>);
  } catch (cause: unknown) {
    console.error(`[${name}] Agent execution failed:`, cause);
    return Result.err(
      new AgentExecutionError({
        message: `${name} failed to produce a valid response.`,
        cause,
      }),
    );
  }
}

async function runTextAgent({
  name,
  instructions,
  input,
  model,
}: {
  name: string;
  instructions: string;
  input: string;
  model: OpenAIChatCompletionsModel;
}) {
  try {
    const agent = new Agent({
      name,
      instructions,
      model,
    });

    const result = await run(agent, input);
    const output =
      typeof result.finalOutput === "string" ? result.finalOutput : "";

    if (!output.trim()) {
      throw new Error(`${name} produced no markdown output.`);
    }

    return Result.ok(output.trim());
  } catch (cause: unknown) {
    console.error(`[${name}] Text agent execution failed:`, cause);
    return Result.err(
      new AgentExecutionError({
        message: `${name} failed to generate markdown.`,
        cause,
      }),
    );
  }
}

async function runFeasibilityStage(
  blueprint: Blueprint,
  messages: BlueprintMessage[],
  agentRuns: AgentRun[],
) {
  const model = getModelForBlueprint(blueprint);
  const input = [
    buildSharedContext(blueprint, messages, agentRuns),
    "",
    "Task:",
    "Review the idea for feasibility. Identify dependencies, blockers, and the most important missing inputs needed before architecture planning can proceed.",
    "Return a concise structured response only.",
  ].join("\n");

  const result = await runStructuredAgent({
    name: "Feasibility Analyst",
    instructions:
      "You are the Feasibility Analyst for KilnSpec. Be direct and specific. Ask only for the minimum missing information needed to move the blueprint forward.",
    input,
    model,
    outputType: feasibilitySchema,
  });

  return Result.match(result, {
    ok: (output): Result<WorkflowStep, BlueprintAIError> =>
      Result.ok({
        agentIndex: 1,
        runOutput: [
          `Complexity: ${output.rating}`,
          output.summary,
          formatList("Dependencies", output.dependencies),
          formatList(
            "Blockers",
            output.blockers.length > 0
              ? output.blockers
              : ["No hard blockers identified at this stage."],
          ),
        ].join("\n\n"),
        agentMessage: [
          "Feasibility Analyst",
          `Complexity: ${output.rating}`,
          output.summary,
          formatList("Dependencies", output.dependencies),
        ].join("\n\n"),
        assistantMessage: output.assistantMessage,
        uiSpec: {
          type: "FormCard",
          props: {
            question: output.followUpQuestion,
            fields: buildFeasibilityFields(output.followUpFields),
          },
        },
      }),
    err: (error) => Result.err(error),
  });
}

async function runArchitectureStage(
  blueprint: Blueprint,
  messages: BlueprintMessage[],
  agentRuns: AgentRun[],
) {
  const model = getModelForBlueprint(blueprint);
  const input = [
    buildSharedContext(blueprint, messages, agentRuns),
    "",
    "Task:",
    "Produce a v1 architecture proposal, then surface the single most important product or technical decision that the user still needs to confirm.",
    "Return a concise structured response only.",
  ].join("\n");

  const result = await runStructuredAgent({
    name: "Architecture Planner",
    instructions:
      "You are the Architecture Planner for KilnSpec. Prefer simple, fast, secure defaults. Stay inside v1 scope and do not suggest unnecessary systems.",
    input,
    model,
    outputType: architectureSchema,
  });

  return Result.match(result, {
    ok: (output): Result<WorkflowStep, BlueprintAIError> =>
      Result.ok({
        agentIndex: 2,
        runOutput: [
          output.stackSummary,
          formatList("Modules", output.modules),
          formatList("Data entities", output.entities),
        ].join("\n\n"),
        agentMessage: [
          "Architecture Planner",
          output.stackSummary,
          formatList("Modules", output.modules),
          formatList("Data entities", output.entities),
        ].join("\n\n"),
        assistantMessage: output.assistantMessage,
        uiSpec: {
          type: "ChoiceCard",
          props: {
            question: output.decisionQuestion,
            options: output.options as ChoiceOption[],
          },
        },
      }),
    err: (error) => Result.err(error),
  });
}

async function runRiskStage(
  blueprint: Blueprint,
  messages: BlueprintMessage[],
  agentRuns: AgentRun[],
) {
  const model = getModelForBlueprint(blueprint);
  const input = [
    buildSharedContext(blueprint, messages, agentRuns),
    "",
    "Task:",
    "Identify the main risks that could break this plan and propose the narrowest default guardrails for v1.",
    "Return a concise structured response only.",
  ].join("\n");

  const result = await runStructuredAgent({
    name: "Risk Analyst",
    instructions:
      "You are the Risk Analyst for KilnSpec. Focus on realistic technical, product, and operational failure modes. Recommend strict defaults when uncertainty is high.",
    input,
    model,
    outputType: riskSchema,
  });

  return Result.match(result, {
    ok: (output): Result<WorkflowStep, BlueprintAIError> =>
      Result.ok({
        agentIndex: 3,
        runOutput: [
          output.summary,
          "Top risks",
          output.risks.map((risk) => formatRiskLine(risk)).join("\n"),
        ].join("\n\n"),
        agentMessage: [
          "Risk Analyst",
          output.summary,
          "Top risks",
          output.risks.map((risk) => formatRiskLine(risk)).join("\n"),
        ].join("\n\n"),
        assistantMessage: output.assistantMessage,
        uiSpec: {
          type: "ConfirmCard",
          props: {
            message: output.confirmMessage,
            confirmLabel: output.confirmLabel,
            cancelLabel: output.cancelLabel,
          },
        },
      }),
    err: (error) => Result.err(error),
  });
}

async function runExecutionStage(
  blueprint: Blueprint,
  messages: BlueprintMessage[],
  agentRuns: AgentRun[],
) {
  const model = getModelForBlueprint(blueprint);
  const input = [
    buildSharedContext(blueprint, messages, agentRuns),
    "",
    "Task:",
    "Break the validated blueprint into a phased execution plan, define the MVP, and prepare the final confirmation before PRD generation.",
    "Return a concise structured response only.",
  ].join("\n");

  const result = await runStructuredAgent({
    name: "Execution Planner",
    instructions:
      "You are the Execution Planner for KilnSpec. Produce a realistic phased roadmap, keep scope tight, and prepare the user for final PRD generation.",
    input,
    model,
    outputType: executionSchema,
  });

  return Result.match(result, {
    ok: (output): Result<WorkflowStep, BlueprintAIError> =>
      Result.ok({
        agentIndex: 4,
        runOutput: [
          output.summary,
          "Phases",
          output.phases
            .map(
              (phase) => `- ${phase.name} (${phase.duration}): ${phase.goal}`,
            )
            .join("\n"),
          `MVP: ${output.mvpDefinition}`,
          formatList("Launch checklist", output.launchChecklist),
        ].join("\n\n"),
        agentMessage: [
          "Execution Planner",
          output.summary,
          "Phases",
          output.phases
            .map(
              (phase) => `- ${phase.name} (${phase.duration}): ${phase.goal}`,
            )
            .join("\n"),
          `MVP: ${output.mvpDefinition}`,
        ].join("\n\n"),
        assistantMessage: output.assistantMessage,
        uiSpec: {
          type: "ConfirmCard",
          props: {
            message: output.confirmMessage,
            confirmLabel: output.confirmLabel,
            cancelLabel: output.cancelLabel,
          },
        },
      }),
    err: (error) => Result.err(error),
  });
}

export async function runNextBlueprintStage({
  blueprint,
  messages,
  agentRuns,
}: {
  blueprint: Blueprint;
  messages: BlueprintMessage[];
  agentRuns: AgentRun[];
}) {
  const keyCheck = ensureAPIKey(blueprint);

  if (Result.isError(keyCheck)) {
    return Result.err<WorkflowStep, BlueprintAIError>(keyCheck.error);
  }

  const nextAgentIndex = getNextAgentIndex(agentRuns);

  if (!nextAgentIndex) {
    return Result.err<WorkflowStep, BlueprintAIError>(
      new NoPendingStageError({
        message:
          "All specialist passes are already complete for this blueprint.",
      }),
    );
  }

  switch (nextAgentIndex) {
    case 1:
      return runFeasibilityStage(blueprint, messages, agentRuns);
    case 2:
      return runArchitectureStage(blueprint, messages, agentRuns);
    case 3:
      return runRiskStage(blueprint, messages, agentRuns);
    case 4:
      return runExecutionStage(blueprint, messages, agentRuns);
    default:
      return Result.err<WorkflowStep, BlueprintAIError>(
        new NoPendingStageError({
          message: "Unknown blueprint stage.",
        }),
      );
  }
}

export async function generateBlueprintDocument({
  blueprint,
  messages,
  agentRuns,
}: {
  blueprint: Blueprint;
  messages: BlueprintMessage[];
  agentRuns: AgentRun[];
}) {
  const keyCheck = ensureAPIKey(blueprint);

  if (Result.isError(keyCheck)) {
    return Result.err<string, BlueprintAIError>(keyCheck.error);
  }

  const model = getModelForBlueprint(blueprint);
  const input = [
    buildSharedContext(blueprint, messages, agentRuns),
    "",
    "Task:",
    "Generate the final PRD in markdown only. Use exactly these sections:",
    "1. Problem Statement",
    "2. Proposed Solution",
    "3. Target Users",
    "4. Functional Requirements",
    "5. Non-Functional Requirements",
    "6. Recommended Tech Stack",
    "7. System Architecture",
    "8. Data Model",
    "9. Risk Register",
    "10. Execution Roadmap",
    "11. MVP Definition",
    "12. Launch Checklist",
    "13. Open Questions",
    "Do not wrap the markdown in code fences.",
  ].join("\n");

  return runTextAgent({
    name: "PRD Generator",
    instructions:
      "You are KilnSpec's PRD generator. Write clean, implementation-ready markdown grounded in the conversation and specialist outputs. Be concrete and avoid filler.",
    input,
    model,
  });
}

export function buildBlueprintAiErrorMessage(error: BlueprintAIError) {
  if (MissingAPIKeyError.is(error)) {
    return error.message;
  }

  if (NoPendingStageError.is(error)) {
    return error.message;
  }

  if (AgentExecutionError.is(error)) {
    const cause = error.cause;
    if (cause instanceof Error) {
      return `AI Error: ${cause.message}`;
    }
    return `AI Error: ${String(cause)}`;
  }

  return "The agent run failed. Check your API key, selected model, and network access, then retry.";
}
