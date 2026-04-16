import { Agent } from "@mastra/core/agent";
import type { ZodTypeAny } from "zod";
import type { AgentRun, Blueprint, BlueprintMessage } from "@/db/schema";
import type { UiSpec } from "@/lib/blueprint";
import { getProviderFromModel, type ProviderId } from "@/lib/blueprint";
import { type ContextKey, ContextManager } from "@/lib/context-manager";
import { valkey } from "@/lib/valkey";
import { getModelId } from "@/mastra/models";
import {
  ARCHITECTURE_INSTRUCTIONS,
  type ArchitectureOutput,
  architectureSchema,
  buildArchitectureContext,
} from "./specialists/architecture-planner";
import {
  buildExecutionContext,
  EXECUTION_INSTRUCTIONS,
  type ExecutionOutput,
  executionSchema,
} from "./specialists/execution-planner";
import {
  buildFeasibilityContext,
  FEASIBILITY_INSTRUCTIONS,
  type FeasibilityOutput,
  feasibilitySchema,
} from "./specialists/feasibility-analyst";
import {
  buildRiskContext,
  RISK_INSTRUCTIONS,
  type RiskOutput,
  riskSchema,
} from "./specialists/risk-analyst";

type SpecialistId = "feasibility" | "architecture" | "risk" | "execution";

interface SpecialistNode {
  id: SpecialistId;
  toolId: string;
  agentIndex: number;
  requires: ContextKey[];
  produces: ContextKey;
  buildContext: (contextManager: ContextManager) => Promise<string>;
  schema: ZodTypeAny;
}

const SPECIALIST_INSTRUCTIONS: Record<SpecialistId, string> = {
  feasibility: FEASIBILITY_INSTRUCTIONS,
  architecture: ARCHITECTURE_INSTRUCTIONS,
  risk: RISK_INSTRUCTIONS,
  execution: EXECUTION_INSTRUCTIONS,
};

const SPECIALIST_NODES: Record<SpecialistId, SpecialistNode> = {
  feasibility: {
    id: "feasibility",
    toolId: "feasibility-analyst",
    agentIndex: 1,
    requires: ["original_idea"],
    produces: "feasibility_analysis",
    buildContext: buildFeasibilityContext,
    schema: feasibilitySchema,
  },
  architecture: {
    id: "architecture",
    toolId: "architecture-planner",
    agentIndex: 2,
    requires: ["original_idea"],
    produces: "architecture_plan",
    buildContext: buildArchitectureContext,
    schema: architectureSchema,
  },
  risk: {
    id: "risk",
    toolId: "risk-analyst",
    agentIndex: 3,
    requires: ["original_idea"],
    produces: "risk_assessment",
    buildContext: buildRiskContext,
    schema: riskSchema,
  },
  execution: {
    id: "execution",
    toolId: "execution-planner",
    agentIndex: 4,
    requires: ["original_idea"],
    produces: "execution_roadmap",
    buildContext: buildExecutionContext,
    schema: executionSchema,
  },
};

const SPECIALIST_AGENT_NAMES = {
  feasibility: "Feasibility Analyst",
  architecture: "Architecture Planner",
  risk: "Risk Analyst",
  execution: "Execution Planner",
} as const;

const INTERACTION_KEY_PREFIX = "kilnspec:blueprint:interaction";

type SpecialistOutput =
  | FeasibilityOutput
  | ArchitectureOutput
  | RiskOutput
  | ExecutionOutput;

interface WorkflowStep {
  agentIndex: number;
  runOutput: string;
  agentMessage: string;
  assistantMessage: string;
  uiSpec?: UiSpec;
}

type BlueprintAIError =
  | { type: "MissingAPIKeyError"; message: string; provider: ProviderId }
  | { type: "AgentExecutionError"; message: string; cause: unknown }
  | { type: "NoPendingStageError"; message: string };

function getProvider(blueprint: Blueprint): ProviderId {
  return getProviderFromModel(blueprint.modelName);
}

function ensureAPIKey(
  blueprint: Blueprint,
): { ok: true } | { ok: false; error: BlueprintAIError } {
  const provider = getProvider(blueprint);

  if (provider === "groq") {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        error: {
          type: "MissingAPIKeyError",
          message: "Set GROQ_API_KEY before running blueprint agents.",
          provider: "groq",
        },
      };
    }
  } else {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        error: {
          type: "MissingAPIKeyError",
          message: "Set OPENAI_API_KEY before running blueprint agents.",
          provider: "openai",
        },
      };
    }
  }

  return { ok: true };
}

function formatList(title: string, items: string[]) {
  return `${title}\n${items.map((item) => `- ${item}`).join("\n")}`;
}


function toSessionHistoryString(messages: BlueprintMessage[]): string {
  return messages
    .filter((m) => m.content.trim())
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n");
}

function getCompletedAgentIndices(agentRuns: AgentRun[]): Set<number> {
  return new Set(
    agentRuns
      .filter((run) => run.status === "complete")
      .map((run) => run.agentIndex),
  );
}

function getAvailableContextKeys(
  _contextManager: ContextManager,
): Set<ContextKey> {
  return new Set([
    "original_idea",
    "clarified_requirements",
    "feasibility_analysis",
    "architecture_plan",
    "risk_assessment",
    "execution_roadmap",
  ]);
}

function getReadySpecialists(
  completedIndices: Set<number>,
  availableContext: Set<ContextKey>,
): SpecialistId[] {
  const ready: SpecialistId[] = [];

  for (const [id, node] of Object.entries(SPECIALIST_NODES)) {
    if (completedIndices.has(node.agentIndex)) continue;

    const depsSatisfied = node.requires.every((dep) => {
      if (dep === "clarified_requirements") {
        return availableContext.has(dep);
      }
      return availableContext.has(dep);
    });

    if (depsSatisfied) {
      ready.push(id as SpecialistId);
    }
  }

  return ready;
}

async function executeSpecialistParallel(
  specialistId: SpecialistId,
  contextManager: ContextManager,
  blueprint: Blueprint,
  userInput: string,
  sessionHistory: string,
): Promise<{
  node: SpecialistNode;
  output: SpecialistOutput;
  runOutput: string;
  agentMessage: string;
} | null> {
  const node = SPECIALIST_NODES[specialistId];
  const injectedContext = await node.buildContext(contextManager);

  const prompt = [
    injectedContext,
    `Session history:\n${sessionHistory}`,
    `User input: ${userInput}`,
    `Analyze this and provide your ${node.id} assessment as a JSON object.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const provider = getProvider(blueprint);
  const agent = new Agent({
    id: `${node.id}-agent`,
    name: SPECIALIST_AGENT_NAMES[node.id],
    instructions: SPECIALIST_INSTRUCTIONS[node.id],
    model: getModelId(provider, blueprint.modelName),
  });

  try {
    const result = await agent.generate(prompt, {
      maxSteps: 5,
      structuredOutput: { schema: node.schema },
    });

    const output = result.object as SpecialistOutput;
    const parsed = node.schema.safeParse(output);

    if (!parsed.success) {
      console.error(`[${node.id}] Failed to parse output:`, parsed.error);
      return null;
    }

    const typedOutput = parsed.data as SpecialistOutput;
    const runOutput = formatSpecialistOutput(node.id, typedOutput);
    const agentMessage = formatSpecialistAgentMessage(node.id, typedOutput);

    return { node, output: typedOutput, runOutput, agentMessage };
  } catch (err) {
    console.error(`[${node.id}] Execution failed:`, err);
    return null;
  }
}

function formatSpecialistOutput(
  id: SpecialistId,
  data: SpecialistOutput,
): string {
  switch (id) {
    case "feasibility": {
      const d = data as FeasibilityOutput;
      const techBlockers =
        d.technical_feasibility.hard_blockers.length > 0
          ? formatList("Hard blockers", d.technical_feasibility.hard_blockers)
          : "No hard technical blockers identified.";
      const parts = [
        `Overall: ${d.overall_verdict} (confidence: ${d.confidence})`,
        d.summary,
        `Technical: ${d.technical_feasibility.verdict} | complexity: ${d.technical_feasibility.complexity}`,
        techBlockers,
        `Market: ${d.market_feasibility.verdict} | size: ${d.market_feasibility.market_size_estimate}`,
        `Operational: ${d.operational_feasibility.verdict}`,
        `Financial: ${d.financial_feasibility.verdict} | MVP cost: ${d.financial_feasibility.mvp_build_cost_range}`,
      ];
      if (d.critical_flags.length > 0) {
        parts.push(formatList("Critical flags", d.critical_flags));
      }
      const highUnknowns = d.unknowns.filter(
        (u) => u.priority === "critical" || u.priority === "high",
      );
      if (highUnknowns.length > 0) {
        parts.push(
          `Key unknowns:\n${highUnknowns.map((u) => `- [${u.id}] ${u.question}`).join("\n")}`,
        );
      }
      return parts.join("\n\n");
    }
    case "architecture": {
      const d = data as ArchitectureOutput;
      const stackParts = [
        `Frontend: ${d.tech_stack.frontend.primary}`,
        `Backend: ${d.tech_stack.backend.primary}`,
        `DB: ${d.tech_stack.database_primary.primary}`,
        `Auth: ${d.tech_stack.authentication.primary}`,
        `Infra: ${d.tech_stack.infrastructure.primary}`,
      ];
      const components = d.system_components
        .map((c) => `- ${c.name} (${c.type}): ${c.responsibility}`)
        .join("\n");
      return [
        `System: ${d.system_type} | Pattern: ${d.architecture_pattern.pattern}`,
        d.summary,
        `Stack: ${stackParts.join(" | ")}`,
        `Components:\n${components}`,
        `Entities:\n${d.data_architecture.primary_entities.map((e) => `- ${e}`).join("\n")}`,
        `API: ${d.api_design.style} - ${d.api_design.justification}`,
        `Security: ${d.security.auth_model} | sensitivity: ${d.security.data_sensitivity}`,
      ].join("\n\n");
    }
    case "risk": {
      const d = data as RiskOutput;
      const topRisks = d.risks
        .filter((r) => d.top_risks.includes(r.id))
        .map(
          (r) =>
            `- [${r.id}] ${r.title} | priority: ${r.priority_level} (${r.priority_score})\n  ${r.description}\n  Mitigation: ${r.mitigation}`,
        )
        .join("\n");
      const parts = [
        `Overall risk: ${d.risk_summary.overall_risk_level} (confidence: ${d.confidence})`,
        d.summary,
        `Breakdown: ${d.risk_summary.critical_count} critical, ${d.risk_summary.high_count} high, ${d.risk_summary.medium_count} medium, ${d.risk_summary.low_count} low`,
        `Biggest concern: ${d.risk_summary.biggest_concern}`,
        `Top risks:\n${topRisks}`,
      ];
      if (d.critical_flags.length > 0) {
        parts.push(formatList("Critical flags", d.critical_flags));
      }
      return parts.join("\n\n");
    }
    case "execution": {
      const d = data as ExecutionOutput;
      const phases = d.phases
        .map((p) => `- ${p.phase} (${p.duration_weeks}w): ${p.goal}`)
        .join("\n");
      const milestones = d.milestones
        .map(
          (m) =>
            `- [${m.id}] ${m.title}${m.is_decision_point ? " [DECISION POINT]" : ""}`,
        )
        .join("\n");
      return [
        d.summary,
        `MVP scope:\n${d.scope.mvp_features.map((f) => `- ${f}`).join("\n")}`,
        `Phases:\n${phases}`,
        `Team (day one): ${d.team.day_one_roles.join(", ")}`,
        `Milestones:\n${milestones}`,
        `First users: ${d.go_to_market.first_users_strategy}`,
        `MVP distribution: ${d.go_to_market.mvp_distribution_channel}`,
      ].join("\n\n");
    }
  }
}

function formatSpecialistAgentMessage(
  id: SpecialistId,
  data: SpecialistOutput,
): string {
  switch (id) {
    case "feasibility": {
      const d = data as FeasibilityOutput;
      return [
        "Feasibility Analyst",
        `Overall: ${d.overall_verdict} (confidence: ${d.confidence})`,
        d.summary,
        `Technical: ${d.technical_feasibility.verdict}, complexity: ${d.technical_feasibility.complexity}`,
        d.technical_feasibility.key_dependencies.length > 0
          ? formatList("Key dependencies", d.technical_feasibility.key_dependencies)
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");
    }
    case "architecture": {
      const d = data as ArchitectureOutput;
      return [
        "Architecture Planner",
        d.summary,
        `System: ${d.system_type} | Pattern: ${d.architecture_pattern.pattern}`,
        `Components:\n${d.system_components.map((c) => `- ${c.name}: ${c.responsibility}`).join("\n")}`,
        `Entities:\n${d.data_architecture.primary_entities.map((e) => `- ${e}`).join("\n")}`,
      ].join("\n\n");
    }
    case "risk": {
      const d = data as RiskOutput;
      return [
        "Risk Analyst",
        `Overall: ${d.risk_summary.overall_risk_level} | ${d.risk_summary.critical_count} critical, ${d.risk_summary.high_count} high`,
        d.summary,
        `Biggest concern: ${d.risk_summary.biggest_concern}`,
      ].join("\n\n");
    }
    case "execution": {
      const d = data as ExecutionOutput;
      return [
        "Execution Planner",
        d.summary,
        `Phases:\n${d.phases.map((p) => `- ${p.phase} (${p.duration_weeks}w): ${p.goal}`).join("\n")}`,
        `MVP scope:\n${d.scope.mvp_features.map((f) => `- ${f}`).join("\n")}`,
      ].join("\n\n");
    }
  }
}

async function storePausedInteractionState({
  blueprintId,
  serializedState,
}: {
  blueprintId: string;
  serializedState: string;
}) {
  await valkey.set(`${INTERACTION_KEY_PREFIX}:${blueprintId}`, serializedState);
}

async function loadPausedInteractionState(blueprintId: string) {
  return valkey.get(`${INTERACTION_KEY_PREFIX}:${blueprintId}`);
}

async function clearPausedInteractionState(blueprintId: string) {
  await valkey.del(`${INTERACTION_KEY_PREFIX}:${blueprintId}`);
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
  const keyCheck = ensureAPIKey(blueprint);

  if (!keyCheck.ok) {
    return { ok: false, error: keyCheck.error };
  }

  if (getCompletedAgentIndices(agentRuns).size >= 4) {
    return {
      ok: false,
      error: {
        type: "NoPendingStageError",
        message:
          "All specialist passes are already complete for this blueprint.",
      },
    };
  }

  try {
    const contextManager = new ContextManager(blueprint.id);
    await contextManager.getAll();

    const completedIndices = getCompletedAgentIndices(agentRuns);
    const availableContext = getAvailableContextKeys(contextManager);
    const readySpecialists = getReadySpecialists(
      completedIndices,
      availableContext,
    );

    if (readySpecialists.length === 0) {
      return {
        ok: false,
        error: {
          type: "NoPendingStageError",
          message: "No specialists are ready to run with available context.",
        },
      };
    }

    const sessionHistory = toSessionHistoryString(seedMessages);

    const parallelResults = await Promise.all(
      readySpecialists.map((id) =>
        executeSpecialistParallel(
          id,
          contextManager,
          blueprint,
          userInput,
          sessionHistory,
        ),
      ),
    );

    const validResults = parallelResults.filter(
      (r): r is NonNullable<typeof r> => r !== null,
    );

    if (validResults.length === 0) {
      return {
        ok: false,
        error: {
          type: "AgentExecutionError",
          message: "All specialist runs failed.",
          cause: new Error(
            "No valid results from parallel specialist execution.",
          ),
        },
      };
    }

    for (const result of validResults) {
      await contextManager.set(result.node.produces, result.runOutput);
    }

    const firstResult = validResults[0];
    const step: WorkflowStep = {
      agentIndex: firstResult.node.agentIndex,
      runOutput: firstResult.runOutput,
      agentMessage: firstResult.agentMessage,
      assistantMessage: buildOrchestratorResponse(validResults, userInput),
      uiSpec: buildUiSpecFromResults(validResults),
    };

    return { ok: true, step };
  } catch (cause: unknown) {
    console.error("[KilnSpec Orchestrator] Agent execution failed:", cause);
    return {
      ok: false,
      error: {
        type: "AgentExecutionError",
        message: "KilnSpec Orchestrator failed to produce a valid response.",
        cause,
      },
    };
  }
}

function buildOrchestratorResponse(
  results: Array<{
    node: SpecialistNode;
    output: SpecialistOutput;
    runOutput: string;
    agentMessage: string;
  }>,
  _userInput: string,
): string {
  const summaries = results.map((r) => {
    switch (r.node.id) {
      case "feasibility":
        return `Feasibility: ${(r.output as FeasibilityOutput).overall_verdict}`;
      case "architecture":
        return `Architecture: proposed ${(r.output as ArchitectureOutput).system_components.length} components`;
      case "risk":
        return `Risk: ${(r.output as RiskOutput).risk_summary.overall_risk_level} overall (${(r.output as RiskOutput).risks.length} risks identified)`;
      case "execution":
        return `Execution: ${(r.output as ExecutionOutput).phases.length} phases planned`;
      default:
        return "";
    }
  });

  return [
    "I've analyzed your input across multiple specialist domains.",
    `${summaries.join(". ")}.`,
    "Please review the specialist findings and answer the follow-up questions below.",
  ].join(" ");
}

function buildUiSpecFromResults(
  results: Array<{
    node: SpecialistNode;
    output: SpecialistOutput;
  }>,
): UiSpec | undefined {
  for (const result of results) {
    switch (result.node.id) {
      case "feasibility": {
        const d = result.output as FeasibilityOutput;
        const firstUnknown =
          d.unknowns.find(
            (u) => u.priority === "critical" || u.priority === "high",
          ) ?? d.unknowns[0];
        if (firstUnknown) {
          return {
            type: "FormCard",
            props: {
              question: firstUnknown.question,
              fields: [
                {
                  id: firstUnknown.id.toLowerCase().replace(/[^a-z0-9]/g, "-"),
                  label: "Your answer",
                  placeholder: "Tell us more...",
                  required: true,
                  type: "text" as const,
                },
              ],
            },
          };
        }
        break;
      }
      case "architecture": {
        const d = result.output as ArchitectureOutput;
        const firstUnknown =
          d.unknowns.find(
            (u) => u.priority === "critical" || u.priority === "high",
          ) ?? d.unknowns[0];
        if (firstUnknown) {
          return {
            type: "FormCard",
            props: {
              question: firstUnknown.question,
              fields: [
                {
                  id: firstUnknown.id.toLowerCase().replace(/[^a-z0-9]/g, "-"),
                  label: "Your answer",
                  placeholder: "Describe your preference or requirement...",
                  required: true,
                  type: "text" as const,
                },
              ],
            },
          };
        }
        break;
      }
      case "risk": {
        const d = result.output as RiskOutput;
        const firstUnknown =
          d.unknowns.find(
            (u) => u.priority === "critical" || u.priority === "high",
          ) ?? d.unknowns[0];
        if (firstUnknown) {
          return {
            type: "FormCard",
            props: {
              question: firstUnknown.question,
              fields: [
                {
                  id: firstUnknown.id.toLowerCase().replace(/[^a-z0-9]/g, "-"),
                  label: "Your answer",
                  placeholder: "Help us understand your context...",
                  required: true,
                  type: "text" as const,
                },
              ],
            },
          };
        }
        break;
      }
      case "execution": {
        const d = result.output as ExecutionOutput;
        const firstUnknown =
          d.unknowns.find(
            (u) => u.priority === "critical" || u.priority === "high",
          ) ?? d.unknowns[0];
        if (firstUnknown) {
          return {
            type: "FormCard",
            props: {
              question: firstUnknown.question,
              fields: [
                {
                  id: firstUnknown.id.toLowerCase().replace(/[^a-z0-9]/g, "-"),
                  label: "Your answer",
                  placeholder: "Describe your plans or constraints...",
                  required: true,
                  type: "text" as const,
                },
              ],
            },
          };
        }
        break;
      }
    }
  }

  return undefined;
}

export async function prepareBlueprintInteraction({
  blueprint,
  step,
}: {
  blueprint: Blueprint;
  step: WorkflowStep;
}): Promise<
  { ok: true; prepared: boolean } | { ok: false; error: BlueprintAIError }
> {
  if (!step.uiSpec) {
    await clearPausedInteractionState(blueprint.id);
    return { ok: true, prepared: false };
  }

  try {
    const interactionPayload = JSON.stringify({
      agentIndex: step.agentIndex,
      assistantMessage: step.assistantMessage,
      uiSpec: step.uiSpec,
    });

    await storePausedInteractionState({
      blueprintId: blueprint.id,
      serializedState: interactionPayload,
    });

    return { ok: true, prepared: true };
  } catch (cause: unknown) {
    console.error(
      "[KilnSpec Interaction Agent] Failed to prepare pause:",
      cause,
    );
    return {
      ok: false,
      error: {
        type: "AgentExecutionError",
        message: "KilnSpec Interaction Agent failed to prepare user input.",
        cause,
      },
    };
  }
}

export async function resumeBlueprintInteraction({
  blueprint,
  userInput,
}: {
  blueprint: Blueprint;
  userInput: string;
}): Promise<
  { ok: true; input: string } | { ok: false; error: BlueprintAIError }
> {
  const serializedState = await loadPausedInteractionState(blueprint.id);

  if (!serializedState) {
    return { ok: true, input: userInput };
  }

  try {
    await clearPausedInteractionState(blueprint.id);
    return { ok: true, input: userInput };
  } catch (cause: unknown) {
    console.error(
      "[KilnSpec Interaction Agent] Failed to resume pause:",
      cause,
    );
    await clearPausedInteractionState(blueprint.id);
    return {
      ok: false,
      error: {
        type: "AgentExecutionError",
        message: "KilnSpec Interaction Agent failed to resume user input.",
        cause,
      },
    };
  }
}

const PRD_GENERATOR_INSTRUCTIONS =
  "You are KilnSpec's PRD generator. Write clean, implementation-ready markdown grounded in the conversation and specialist outputs. Be concrete and avoid filler.";

function createPrdGeneratorAgent(provider: ProviderId, modelName: string) {
  return new Agent({
    id: "prd-generator",
    name: "PRD Generator",
    instructions: PRD_GENERATOR_INSTRUCTIONS,
    model: getModelId(provider, modelName),
  });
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
  const keyCheck = ensureAPIKey(blueprint);

  if (!keyCheck.ok) {
    return { ok: false, error: keyCheck.error };
  }

  try {
    const contextManager = new ContextManager(blueprint.id);
    await contextManager.getAll();

    const sessionHistory = toSessionHistoryString(messages);
    const injectedContext = contextManager.buildInjectionContext("prd");

    const prompt = [
      injectedContext,
      `Session history:\n${sessionHistory}`,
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

    const provider = getProvider(blueprint);
    const prdGeneratorAgent = createPrdGeneratorAgent(
      provider,
      blueprint.modelName,
    );

    const result = await prdGeneratorAgent.generate(prompt, {
      maxSteps: 8,
    });

    const output = result.text?.trim();

    if (!output) {
      throw new Error("PRD Generator produced no markdown output.");
    }

    await contextManager.set("prd_content", output);

    return { ok: true, content: output };
  } catch (cause: unknown) {
    console.error("[PRD Generator] Agent execution failed:", cause);
    return {
      ok: false,
      error: {
        type: "AgentExecutionError",
        message: "PRD Generator failed to generate markdown.",
        cause,
      },
    };
  }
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

export {
  type WorkflowStep,
  type BlueprintAIError,
  type SpecialistOutput,
  SPECIALIST_AGENT_NAMES,
};
