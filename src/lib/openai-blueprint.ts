import {
  Agent,
  type AgentInputItem,
  type AgentOutputType,
  assistant,
  handoff,
  ModelBehaviorError,
  type NonStreamRunOptions,
  OpenAIChatCompletionsModel,
  OutputGuardrailTripwireTriggered,
  RunState,
  run,
  type Session,
  tool,
  user,
  withTrace,
} from "@openai/agents";
import { Result, TaggedError } from "better-result";
import OpenAI from "openai";
import { z } from "zod";
import type { AgentRun, Blueprint, BlueprintMessage } from "@/db/schema";
import type { ChoiceOption, FormField, UiSpec } from "@/lib/blueprint";
import {
  getProviderFromModel,
  normalizeModelName,
  type ProviderId,
} from "@/lib/blueprint";
import { valkey } from "@/lib/valkey";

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

const choiceCardSchema = z.object({
  type: z.literal("ChoiceCard"),
  props: z.object({
    question: z.string(),
    options: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
        description: z.string(),
      }),
    ),
  }),
});

const formCardSchema = z.object({
  type: z.literal("FormCard"),
  props: z.object({
    question: z.string(),
    fields: z.array(
      z.object({
        id: z.string(),
        label: z.string(),
        type: z.enum(["text", "number"]),
        required: z.boolean().optional(),
        length: z.number().optional(),
        placeholder: z.string().optional(),
      }),
    ),
  }),
});

const confirmCardSchema = z.object({
  type: z.literal("ConfirmCard"),
  props: z.object({
    message: z.string(),
    confirmLabel: z.string(),
    cancelLabel: z.string(),
  }),
});

const agentStatusCardSchema = z.object({
  type: z.literal("AgentStatusCard"),
  props: z.object({
    agentName: z.string(),
    status: z.enum(["idle", "running", "complete", "needs-input"]),
    message: z.string(),
  }),
});

const summaryCardSchema = z.object({
  type: z.literal("SummaryCard"),
  props: z.object({
    title: z.string(),
    sections: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
      }),
    ),
  }),
});

const uiSpecSchema = z.union([
  choiceCardSchema,
  formCardSchema,
  confirmCardSchema,
  summaryCardSchema,
  agentStatusCardSchema,
]);

const interactionToolInputSchema = z.object({
  agentIndex: z.number().int().min(1).max(4),
  assistantMessage: z.string(),
  uiSpec: uiSpecSchema,
});

type FeasibilityOutput = z.infer<typeof feasibilitySchema>;
type ArchitectureOutput = z.infer<typeof architectureSchema>;
type RiskOutput = z.infer<typeof riskSchema>;
type ExecutionOutput = z.infer<typeof executionSchema>;
type SpecialistSchema =
  | typeof feasibilitySchema
  | typeof architectureSchema
  | typeof riskSchema
  | typeof executionSchema;
type SpecialistOutput =
  | FeasibilityOutput
  | ArchitectureOutput
  | RiskOutput
  | ExecutionOutput;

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

type BlueprintAIError =
  | MissingAPIKeyError
  | AgentExecutionError
  | NoPendingStageError;

interface WorkflowStep {
  agentIndex: number;
  runOutput: string;
  agentMessage: string;
  assistantMessage: string;
  uiSpec?: UiSpec;
}

interface InteractionContext {
  pendingUserInputs?: Record<string, string>;
}

const FEASIBILITY_INSTRUCTIONS =
  "You are the Feasibility Analyst for KilnSpec. Be direct and specific. Ask only for the minimum missing information needed to move the blueprint forward.";
const ARCHITECTURE_INSTRUCTIONS =
  "You are the Architecture Planner for KilnSpec. Prefer simple, fast, secure defaults. Stay inside v1 scope and do not suggest unnecessary systems.";
const RISK_INSTRUCTIONS =
  "You are the Risk Analyst for KilnSpec. Focus on realistic technical, product, and operational failure modes. Recommend strict defaults when uncertainty is high.";
const EXECUTION_INSTRUCTIONS =
  "You are the Execution Planner for KilnSpec. Produce a realistic phased roadmap, keep scope tight, and prepare the user for final PRD generation.";
const PRD_GENERATOR_INSTRUCTIONS =
  "You are KilnSpec's PRD generator. Write clean, implementation-ready markdown grounded in the conversation and specialist outputs. Be concrete and avoid filler.";

const ORCHESTRATOR_INSTRUCTIONS = [
  "You are the KilnSpec Orchestrator.",
  "You never do specialist work yourself. Delegate by handoff to exactly one specialist agent in each run.",
  "Choose the next specialist from the conversation history and prior specialist outputs already present in the session.",
  "Use Feasibility Analyst when the idea still needs feasibility review or minimum missing inputs.",
  "Use Architecture Planner after feasibility is complete and the user has supplied enough input for a v1 architecture proposal.",
  "Use Risk Analyst after the architecture direction is clear and the main failure modes should be evaluated.",
  "Use Execution Planner after risks are understood and the blueprint is ready for a phased roadmap.",
  "If all four specialist passes are already complete, do not hand off and respond that the blueprint is ready for PRD generation.",
  "Prefer simple, fast, secure v1 defaults.",
].join("\n");

const SESSION_KEY_PREFIX = "kilnspec:blueprint:session";
const INTERACTION_KEY_PREFIX = "kilnspec:blueprint:interaction";
const SPECIALIST_AGENT_NAMES = {
  feasibility: "Feasibility Analyst",
  architecture: "Architecture Planner",
  risk: "Risk Analyst",
  execution: "Execution Planner",
} as const;

class BlueprintSession implements Session {
  private readonly sessionId: string;
  private readonly key: string;
  private readonly initialItems: AgentInputItem[];

  constructor(sessionId: string, initialItems: AgentInputItem[]) {
    this.sessionId = sessionId;
    this.key = `${SESSION_KEY_PREFIX}:${sessionId}`;
    this.initialItems = initialItems;
  }

  async getSessionId() {
    return this.sessionId;
  }

  async getItems(limit?: number) {
    await this.ensureSeeded();
    const rawItems =
      typeof limit === "number"
        ? await valkey.lrange(this.key, -limit, -1)
        : await valkey.lrange(this.key, 0, -1);
    return rawItems.map((item) => JSON.parse(item) as AgentInputItem);
  }

  async addItems(items: AgentInputItem[]) {
    if (items.length === 0) {
      return;
    }

    await this.ensureSeeded();
    await valkey.rpush(this.key, ...items.map((item) => JSON.stringify(item)));
  }

  async popItem() {
    await this.ensureSeeded();
    const rawItem = await valkey.rpop(this.key);
    return rawItem ? (JSON.parse(rawItem) as AgentInputItem) : undefined;
  }

  async clearSession() {
    await valkey.del(this.key);
  }

  private async ensureSeeded() {
    const hasItems = await valkey.exists(this.key);
    if (hasItems || this.initialItems.length === 0) {
      return;
    }

    await valkey.rpush(
      this.key,
      ...this.initialItems.map((item) => JSON.stringify(item)),
    );
  }
}

function getModel(blueprint: Blueprint) {
  return normalizeModelName(
    blueprint.modelProvider as ProviderId,
    blueprint.modelName,
  );
}

function getInteractionStateKey(blueprintId: string) {
  return `${INTERACTION_KEY_PREFIX}:${blueprintId}`;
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

function createStructuredOutputGuardrail(
  name: string,
  schema: SpecialistSchema,
) {
  return {
    name,
    async execute({ agentOutput }: { agentOutput: unknown }) {
      const result = schema.safeParse(agentOutput);

      if (!result.success) {
        return {
          tripwireTriggered: true,
          outputInfo: {
            reason: "Output did not match required schema.",
            errors: result.error.issues,
          },
        };
      }

      return {
        tripwireTriggered: false,
        outputInfo: null,
      };
    },
  };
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
}: RiskOutput["risks"][number]) {
  return `- ${title} | likelihood: ${likelihood} | impact: ${impact} | mitigation: ${mitigation}`;
}

function getCompletedAgentCount(agentRuns: AgentRun[]) {
  return new Set(
    agentRuns
      .filter((agentRun) => agentRun.status === "complete")
      .map((agentRun) => agentRun.agentIndex),
  ).size;
}

function toSessionSeedItems(messages: BlueprintMessage[]) {
  const items: AgentInputItem[] = [];

  for (const message of messages) {
    const content = message.content.trim();
    if (!content) {
      continue;
    }

    if (message.role === "user") {
      items.push(user(content) as AgentInputItem);
      continue;
    }

    items.push(assistant(content) as AgentInputItem);
  }

  return items;
}

function createBlueprintSession(
  blueprintId: string,
  seedMessages: BlueprintMessage[],
) {
  return new BlueprintSession(blueprintId, toSessionSeedItems(seedMessages));
}

function createInteractionAgent(model: OpenAIChatCompletionsModel) {
  const collectBlueprintInput = tool<
    typeof interactionToolInputSchema,
    InteractionContext,
    string
  >({
    name: "collect_blueprint_input",
    description:
      "Pause and wait for the user's response to the provided KilnSpec UI card. Use it exactly once when user input is required.",
    parameters: interactionToolInputSchema,
    needsApproval: async (runContext, _input, callId) => {
      if (!callId) {
        return true;
      }

      const interactionContext = runContext.context as InteractionContext;
      return !interactionContext.pendingUserInputs?.[callId];
    },
    execute: (input, context, details) => {
      const rawToolCall = details?.toolCall;
      const callId =
        rawToolCall && "callId" in rawToolCall ? rawToolCall.callId : undefined;
      const interactionContext = context?.context as
        | InteractionContext
        | undefined;
      const response = callId
        ? interactionContext?.pendingUserInputs?.[callId]
        : undefined;

      if (!response) {
        throw new Error(
          `No human response was provided for interaction ${input.agentIndex}.`,
        );
      }

      return response;
    },
  });

  return new Agent<InteractionContext>({
    name: "KilnSpec Interaction Agent",
    instructions: [
      "You are KilnSpec's interaction bridge.",
      "Call collect_blueprint_input exactly once using the exact payload the user gives you.",
      "Do not answer directly, summarize, or transform the payload.",
    ].join("\n"),
    model,
    tools: [collectBlueprintInput],
    toolUseBehavior: "stop_on_first_tool",
  });
}

function buildWorkflowStep(
  agentName: string,
  output: SpecialistOutput,
): Result<WorkflowStep, AgentExecutionError> {
  if (agentName === SPECIALIST_AGENT_NAMES.feasibility) {
    const parsed = feasibilitySchema.safeParse(output);
    if (!parsed.success) {
      return Result.err(
        new AgentExecutionError({
          message: "Feasibility Analyst failed to produce a valid response.",
          cause: parsed.error,
        }),
      );
    }

    return Result.ok({
      agentIndex: 1,
      runOutput: [
        `Complexity: ${parsed.data.rating}`,
        parsed.data.summary,
        formatList("Dependencies", parsed.data.dependencies),
        formatList(
          "Blockers",
          parsed.data.blockers.length > 0
            ? parsed.data.blockers
            : ["No hard blockers identified at this stage."],
        ),
      ].join("\n\n"),
      agentMessage: [
        "Feasibility Analyst",
        `Complexity: ${parsed.data.rating}`,
        parsed.data.summary,
        formatList("Dependencies", parsed.data.dependencies),
      ].join("\n\n"),
      assistantMessage: parsed.data.assistantMessage,
      uiSpec: {
        type: "FormCard",
        props: {
          question: parsed.data.followUpQuestion,
          fields: buildFeasibilityFields(parsed.data.followUpFields),
        },
      },
    });
  }

  if (agentName === SPECIALIST_AGENT_NAMES.architecture) {
    const parsed = architectureSchema.safeParse(output);
    if (!parsed.success) {
      return Result.err(
        new AgentExecutionError({
          message: "Architecture Planner failed to produce a valid response.",
          cause: parsed.error,
        }),
      );
    }

    return Result.ok({
      agentIndex: 2,
      runOutput: [
        parsed.data.stackSummary,
        formatList("Modules", parsed.data.modules),
        formatList("Data entities", parsed.data.entities),
      ].join("\n\n"),
      agentMessage: [
        "Architecture Planner",
        parsed.data.stackSummary,
        formatList("Modules", parsed.data.modules),
        formatList("Data entities", parsed.data.entities),
      ].join("\n\n"),
      assistantMessage: parsed.data.assistantMessage,
      uiSpec: {
        type: "ChoiceCard",
        props: {
          question: parsed.data.decisionQuestion,
          options: parsed.data.options as ChoiceOption[],
        },
      },
    });
  }

  if (agentName === SPECIALIST_AGENT_NAMES.risk) {
    const parsed = riskSchema.safeParse(output);
    if (!parsed.success) {
      return Result.err(
        new AgentExecutionError({
          message: "Risk Analyst failed to produce a valid response.",
          cause: parsed.error,
        }),
      );
    }

    return Result.ok({
      agentIndex: 3,
      runOutput: [
        parsed.data.summary,
        "Top risks",
        parsed.data.risks.map((risk) => formatRiskLine(risk)).join("\n"),
      ].join("\n\n"),
      agentMessage: [
        "Risk Analyst",
        parsed.data.summary,
        "Top risks",
        parsed.data.risks.map((risk) => formatRiskLine(risk)).join("\n"),
      ].join("\n\n"),
      assistantMessage: parsed.data.assistantMessage,
      uiSpec: {
        type: "ConfirmCard",
        props: {
          message: parsed.data.confirmMessage,
          confirmLabel: parsed.data.confirmLabel,
          cancelLabel: parsed.data.cancelLabel,
        },
      },
    });
  }

  if (agentName === SPECIALIST_AGENT_NAMES.execution) {
    const parsed = executionSchema.safeParse(output);
    if (!parsed.success) {
      return Result.err(
        new AgentExecutionError({
          message: "Execution Planner failed to produce a valid response.",
          cause: parsed.error,
        }),
      );
    }

    return Result.ok({
      agentIndex: 4,
      runOutput: [
        parsed.data.summary,
        "Phases",
        parsed.data.phases
          .map((phase) => `- ${phase.name} (${phase.duration}): ${phase.goal}`)
          .join("\n"),
        `MVP: ${parsed.data.mvpDefinition}`,
        formatList("Launch checklist", parsed.data.launchChecklist),
      ].join("\n\n"),
      agentMessage: [
        "Execution Planner",
        parsed.data.summary,
        "Phases",
        parsed.data.phases
          .map((phase) => `- ${phase.name} (${phase.duration}): ${phase.goal}`)
          .join("\n"),
        `MVP: ${parsed.data.mvpDefinition}`,
      ].join("\n\n"),
      assistantMessage: parsed.data.assistantMessage,
      uiSpec: {
        type: "ConfirmCard",
        props: {
          message: parsed.data.confirmMessage,
          confirmLabel: parsed.data.confirmLabel,
          cancelLabel: parsed.data.cancelLabel,
        },
      },
    });
  }

  return Result.err(
    new AgentExecutionError({
      message: "The orchestrator did not return a specialist result.",
      cause: new Error(`Unexpected final agent: ${agentName}`),
    }),
  );
}

function createBlueprintAgents(model: OpenAIChatCompletionsModel) {
  const feasibilityAgent = new Agent({
    name: SPECIALIST_AGENT_NAMES.feasibility,
    handoffDescription:
      "Use for feasibility review, dependencies, blockers, and follow-up fields.",
    instructions: FEASIBILITY_INSTRUCTIONS,
    model,
    outputType: feasibilitySchema,
    outputGuardrails: [
      createStructuredOutputGuardrail(
        "feasibility-structured-output-check",
        feasibilitySchema,
      ),
    ],
  });

  const architectureAgent = new Agent({
    name: SPECIALIST_AGENT_NAMES.architecture,
    handoffDescription:
      "Use for v1 architecture, modules, entities, and the main unresolved decision.",
    instructions: ARCHITECTURE_INSTRUCTIONS,
    model,
    outputType: architectureSchema,
    outputGuardrails: [
      createStructuredOutputGuardrail(
        "architecture-structured-output-check",
        architectureSchema,
      ),
    ],
  });

  const riskAgent = new Agent({
    name: SPECIALIST_AGENT_NAMES.risk,
    handoffDescription:
      "Use for realistic technical, product, and operational risks plus v1 guardrails.",
    instructions: RISK_INSTRUCTIONS,
    model,
    outputType: riskSchema,
    outputGuardrails: [
      createStructuredOutputGuardrail(
        "risk-structured-output-check",
        riskSchema,
      ),
    ],
  });

  const executionAgent = new Agent({
    name: SPECIALIST_AGENT_NAMES.execution,
    handoffDescription:
      "Use for phased execution planning, MVP scope, and launch checklist preparation.",
    instructions: EXECUTION_INSTRUCTIONS,
    model,
    outputType: executionSchema,
    outputGuardrails: [
      createStructuredOutputGuardrail(
        "execution-structured-output-check",
        executionSchema,
      ),
    ],
  });

  const orchestrator = new Agent({
    name: "KilnSpec Orchestrator",
    instructions: ORCHESTRATOR_INSTRUCTIONS,
    model,
    handoffs: [
      handoff(feasibilityAgent),
      handoff(architectureAgent),
      handoff(riskAgent),
      handoff(executionAgent),
    ],
  });

  return {
    orchestrator,
  };
}

async function storePausedInteractionState({
  blueprintId,
  serializedState,
}: {
  blueprintId: string;
  serializedState: string;
}) {
  await valkey.set(getInteractionStateKey(blueprintId), serializedState);
}

async function loadPausedInteractionState(blueprintId: string) {
  return valkey.get(getInteractionStateKey(blueprintId));
}

async function clearPausedInteractionState(blueprintId: string) {
  await valkey.del(getInteractionStateKey(blueprintId));
}

function isRetryableStructuredOutputError(error: unknown) {
  return (
    error instanceof OutputGuardrailTripwireTriggered ||
    error instanceof ModelBehaviorError
  );
}

async function runWithRetries(
  agent: Agent<unknown, AgentOutputType>,
  input: string,
  options: {
    session: Session;
    maxTurns: number;
    traceName: string;
    maxAttempts?: number;
  },
) {
  const maxAttempts = options.maxAttempts ?? 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await withTrace(`${options.traceName}-attempt-${attempt}`, () =>
        run(agent, input, {
          session: options.session,
          maxTurns: options.maxTurns,
        }),
      );
    } catch (error) {
      if (!isRetryableStructuredOutputError(error) || attempt === maxAttempts) {
        throw error;
      }
    }
  }

  throw new Error("Agent retry loop exited unexpectedly.");
}

export async function prepareBlueprintInteraction({
  blueprint,
  step,
}: {
  blueprint: Blueprint;
  step: WorkflowStep;
}) {
  if (!step.uiSpec) {
    await clearPausedInteractionState(blueprint.id);
    return Result.ok(false);
  }

  try {
    const model = getModelForBlueprint(blueprint);
    const interactionAgent = createInteractionAgent(model);
    const interactionPayload = JSON.stringify({
      agentIndex: step.agentIndex,
      assistantMessage: step.assistantMessage,
      uiSpec: step.uiSpec,
    });
    const result = await withTrace(
      `blueprint-${blueprint.id}-interaction-${step.agentIndex}`,
      () =>
        run(interactionAgent, interactionPayload, {
          maxTurns: 2,
        } satisfies NonStreamRunOptions<
          InteractionContext,
          typeof interactionAgent
        >),
    );

    if (!result.interruptions.length) {
      throw new Error("Interaction agent did not pause for user input.");
    }

    await storePausedInteractionState({
      blueprintId: blueprint.id,
      serializedState: result.state.toString(),
    });

    return Result.ok(true);
  } catch (cause: unknown) {
    console.error(
      "[KilnSpec Interaction Agent] Failed to prepare pause:",
      cause,
    );
    return Result.err(
      new AgentExecutionError({
        message: "KilnSpec Interaction Agent failed to prepare user input.",
        cause,
      }),
    );
  }
}

export async function resumeBlueprintInteraction({
  blueprint,
  userInput,
}: {
  blueprint: Blueprint;
  userInput: string;
}) {
  const serializedState = await loadPausedInteractionState(blueprint.id);

  if (!serializedState) {
    return Result.ok(userInput);
  }

  try {
    const model = getModelForBlueprint(blueprint);
    const interactionAgent = createInteractionAgent(model);
    const state = await RunState.fromString(interactionAgent, serializedState);
    const [interruption] = state.getInterruptions();

    const callId =
      interruption?.rawItem && "callId" in interruption.rawItem
        ? interruption.rawItem.callId
        : undefined;

    if (!callId) {
      throw new Error("Stored interaction state was missing a resumable call.");
    }

    state.approve(interruption);

    const result = await withTrace(
      `blueprint-${blueprint.id}-interaction-resume`,
      () =>
        run(interactionAgent, state, {
          context: {
            pendingUserInputs: {
              [callId]: userInput,
            },
          },
          maxTurns: 2,
        } satisfies NonStreamRunOptions<
          InteractionContext,
          typeof interactionAgent
        >),
    );

    await clearPausedInteractionState(blueprint.id);

    const finalOutput =
      typeof result.finalOutput === "string" ? result.finalOutput : userInput;

    return Result.ok(finalOutput);
  } catch (cause: unknown) {
    console.error(
      "[KilnSpec Interaction Agent] Failed to resume pause:",
      cause,
    );
    await clearPausedInteractionState(blueprint.id);
    return Result.err(
      new AgentExecutionError({
        message: "KilnSpec Interaction Agent failed to resume user input.",
        cause,
      }),
    );
  }
}

async function runTextAgent({
  blueprint,
  input,
  session,
  traceName,
}: {
  blueprint: Blueprint;
  input: string;
  session: Session;
  traceName: string;
}) {
  try {
    const model = getModelForBlueprint(blueprint);
    const agent = new Agent({
      name: "PRD Generator",
      instructions: PRD_GENERATOR_INSTRUCTIONS,
      model,
    });

    const result = await withTrace(traceName, () =>
      run(agent, input, {
        session,
        maxTurns: 8,
      }),
    );

    const output =
      typeof result.finalOutput === "string" ? result.finalOutput : "";

    if (!output.trim()) {
      throw new Error("PRD Generator produced no markdown output.");
    }

    return Result.ok(output.trim());
  } catch (cause: unknown) {
    console.error("[PRD Generator] Agent execution failed:", cause);
    return Result.err(
      new AgentExecutionError({
        message: "PRD Generator failed to generate markdown.",
        cause,
      }),
    );
  }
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
}) {
  const keyCheck = ensureAPIKey(blueprint);

  if (Result.isError(keyCheck)) {
    return Result.err<WorkflowStep, BlueprintAIError>(keyCheck.error);
  }

  if (getCompletedAgentCount(agentRuns) >= 4) {
    return Result.err<WorkflowStep, BlueprintAIError>(
      new NoPendingStageError({
        message:
          "All specialist passes are already complete for this blueprint.",
      }),
    );
  }

  try {
    const model = getModelForBlueprint(blueprint);
    const session = createBlueprintSession(blueprint.id, seedMessages);
    const { orchestrator } = createBlueprintAgents(model);
    const result = await runWithRetries(
      orchestrator as Agent<unknown, AgentOutputType>,
      userInput,
      {
        session,
        maxTurns: 20,
        traceName: `blueprint-${blueprint.id}`,
      },
    );

    if (!result.lastAgent?.name || !result.finalOutput) {
      throw new Error("The orchestrator produced no specialist output.");
    }

    if (result.lastAgent.name === "KilnSpec Orchestrator") {
      return Result.err<WorkflowStep, BlueprintAIError>(
        new NoPendingStageError({
          message:
            "All specialist passes are already complete for this blueprint.",
        }),
      );
    }

    return buildWorkflowStep(
      result.lastAgent.name,
      result.finalOutput as SpecialistOutput,
    );
  } catch (cause: unknown) {
    console.error("[KilnSpec Orchestrator] Agent execution failed:", cause);
    return Result.err(
      new AgentExecutionError({
        message: "KilnSpec Orchestrator failed to produce a valid response.",
        cause,
      }),
    );
  }
}

export async function generateBlueprintDocument({
  blueprint,
  messages,
}: {
  blueprint: Blueprint;
  messages: BlueprintMessage[];
}) {
  const keyCheck = ensureAPIKey(blueprint);

  if (Result.isError(keyCheck)) {
    return Result.err<string, BlueprintAIError>(keyCheck.error);
  }

  const session = createBlueprintSession(blueprint.id, messages);
  const input = [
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
    blueprint,
    input,
    session,
    traceName: `blueprint-${blueprint.id}-prd`,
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
