import { AIMessage, HumanMessage } from "@langchain/core/messages";
import {
  type ConditionalEdgeRouter,
  END,
  type GraphNode,
  START,
  StateGraph,
} from "@langchain/langgraph";
import { type ContextKey, ContextManager } from "@/lib/context-manager";
import { ensureAPIKey, type ModelConfig, type ProviderId } from "./model";
import {
  type ArchitectureOutput,
  executeArchitecturePlanner,
  formatArchitectureOutput,
} from "./specialists/architecture-planner";
import {
  type ExecutionOutput,
  executeExecutionPlanner,
  formatExecutionOutput,
} from "./specialists/execution-planner";
import {
  executeFeasibilityAnalyst,
  type FeasibilityOutput,
  formatFeasibilityOutput,
} from "./specialists/feasibility-analyst";
import {
  executeRiskAnalyst,
  formatRiskOutput,
  type RiskOutput,
} from "./specialists/risk-analyst";
import { BlueprintState } from "./state";
import type { SpecialistId, SpecialistResult } from "./types";

interface SpecialistConfig {
  id: SpecialistId;
  agentIndex: number;
  requires: ContextKey[];
  produces: ContextKey;
  name: string;
}

const SPECIALIST_CONFIGS: Record<SpecialistId, SpecialistConfig> = {
  feasibility: {
    id: "feasibility",
    agentIndex: 1,
    requires: ["original_idea"],
    produces: "feasibility_analysis",
    name: "Feasibility Analyst",
  },
  architecture: {
    id: "architecture",
    agentIndex: 2,
    requires: [
      "original_idea",
      "clarified_requirements",
      "feasibility_analysis",
    ],
    produces: "architecture_plan",
    name: "Architecture Planner",
  },
  risk: {
    id: "risk",
    agentIndex: 3,
    requires: ["original_idea", "feasibility_analysis", "architecture_plan"],
    produces: "risk_assessment",
    name: "Risk Analyst",
  },
  execution: {
    id: "execution",
    agentIndex: 4,
    requires: [
      "original_idea",
      "feasibility_analysis",
      "architecture_plan",
      "risk_assessment",
    ],
    produces: "execution_roadmap",
    name: "Execution Planner",
  },
};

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
    "prd_content",
  ]);
}

function getReadySpecialists(
  completedIndices: Set<number>,
  availableContext: Set<ContextKey>,
): SpecialistId[] {
  const ready: SpecialistId[] = [];

  for (const [id, config] of Object.entries(SPECIALIST_CONFIGS)) {
    if (completedIndices.has(config.agentIndex)) continue;

    const depsSatisfied = config.requires.every((dep) =>
      availableContext.has(dep),
    );

    if (depsSatisfied) {
      ready.push(id as SpecialistId);
    }
  }

  return ready;
}

function toSessionHistoryString(
  messages: Array<{ role: string; content: string }>,
): string {
  return messages
    .filter((m) => m.content.trim())
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n");
}

const planSpecialistsNode: GraphNode<typeof BlueprintState> = async (state) => {
  const contextManager = new ContextManager(state.blueprintId);
  await contextManager.getAll();

  const completedIndices = state.completedSpecialists;
  const completedSet = new Set(
    Array.from(completedIndices).map((id) => SPECIALIST_CONFIGS[id].agentIndex),
  );
  const availableContext = getAvailableContextKeys(contextManager);
  const readySpecialists = getReadySpecialists(completedSet, availableContext);

  return {
    pendingSpecialists: readySpecialists,
  };
};

async function executeSpecialist(
  specialistId: SpecialistId,
  userInput: string,
  sessionHistory: string,
  contextManager: ContextManager,
  modelConfig: ModelConfig,
): Promise<SpecialistResult | null> {
  const config = SPECIALIST_CONFIGS[specialistId];

  try {
    let output:
      | FeasibilityOutput
      | ArchitectureOutput
      | RiskOutput
      | ExecutionOutput;
    let runOutput: string;

    switch (specialistId) {
      case "feasibility": {
        output = await executeFeasibilityAnalyst({
          userInput,
          sessionHistory,
          contextManager,
          modelConfig,
        });
        runOutput = formatFeasibilityOutput(output as FeasibilityOutput);
        break;
      }
      case "architecture": {
        output = await executeArchitecturePlanner({
          userInput,
          sessionHistory,
          contextManager,
          modelConfig,
        });
        runOutput = formatArchitectureOutput(output as ArchitectureOutput);
        break;
      }
      case "risk": {
        output = await executeRiskAnalyst({
          userInput,
          sessionHistory,
          contextManager,
          modelConfig,
        });
        runOutput = formatRiskOutput(output as RiskOutput);
        break;
      }
      case "execution": {
        output = await executeExecutionPlanner({
          userInput,
          sessionHistory,
          contextManager,
          modelConfig,
        });
        runOutput = formatExecutionOutput(output as ExecutionOutput);
        break;
      }
    }

    const agentMessage = formatSpecialistAgentMessage(specialistId, output);

    return {
      specialistId,
      output,
      runOutput,
      agentMessage,
    };
  } catch (err) {
    console.error(`[${config.name}] Execution failed:`, err);
    return null;
  }
}

function formatSpecialistAgentMessage(
  id: SpecialistId,
  data: FeasibilityOutput | ArchitectureOutput | RiskOutput | ExecutionOutput,
): string {
  const config = SPECIALIST_CONFIGS[id];

  switch (id) {
    case "feasibility": {
      const d = data as FeasibilityOutput;
      return [
        config.name,
        `Complexity: ${d.rating}`,
        d.summary,
        `Dependencies:\n${d.dependencies.map((dep) => `- ${dep}`).join("\n")}`,
      ].join("\n\n");
    }
    case "architecture": {
      const d = data as ArchitectureOutput;
      return [
        config.name,
        d.stackSummary,
        `Modules:\n${d.modules.map((m) => `- ${m}`).join("\n")}`,
        `Data entities:\n${d.entities.map((e) => `- ${e}`).join("\n")}`,
      ].join("\n\n");
    }
    case "risk": {
      const d = data as RiskOutput;
      return [
        config.name,
        d.summary,
        "Top risks:",
        d.risks
          .map(
            (r) =>
              `- ${r.title} | likelihood: ${r.likelihood} | impact: ${r.impact} | mitigation: ${r.mitigation}`,
          )
          .join("\n"),
      ].join("\n\n");
    }
    case "execution": {
      const d = data as ExecutionOutput;
      return [
        config.name,
        d.summary,
        "Phases:",
        d.phases
          .map((p) => `- ${p.name} (${p.duration}): ${p.goal}`)
          .join("\n"),
        `MVP: ${d.mvpDefinition}`,
      ].join("\n\n");
    }
  }
}

const executeSpecialistsNode: GraphNode<typeof BlueprintState> = async (
  state,
) => {
  if (state.pendingSpecialists.length === 0) {
    return { finalResponse: "No specialists ready to execute." };
  }

  const lastMessage = state.messages[state.messages.length - 1];
  const userInput =
    lastMessage && "content" in lastMessage
      ? (lastMessage.content as string)
      : "";

  const sessionHistory = toSessionHistoryString(
    state.messages.map((m) => ({
      role: "role" in m && typeof m.role === "string" ? m.role : "user",
      content: "content" in m && typeof m.content === "string" ? m.content : "",
    })),
  );

  const contextManager = new ContextManager(state.blueprintId);
  await contextManager.getAll();

  const modelConfig: ModelConfig = {
    provider: "groq" as ProviderId,
    modelName: "llama-3.3-70b-versatile",
  };

  const parallelResults = await Promise.all(
    state.pendingSpecialists.map((id) =>
      executeSpecialist(
        id,
        userInput,
        sessionHistory,
        contextManager,
        modelConfig,
      ),
    ),
  );

  const validResults = parallelResults.filter(
    (r): r is NonNullable<typeof r> => r !== null,
  );

  if (validResults.length === 0) {
    return { error: "All specialist executions failed." };
  }

  for (const result of validResults) {
    const config = SPECIALIST_CONFIGS[result.specialistId];
    await contextManager.set(config.produces, result.runOutput);
  }

  const completedIds = new Set(validResults.map((r) => r.specialistId));

  const responseMessage = buildOrchestratorResponse(validResults);

  return {
    specialistResults: validResults,
    completedSpecialists: completedIds,
    pendingSpecialists: [],
    currentStep: 1,
    messages: [new AIMessage(responseMessage)],
  };
};

function buildOrchestratorResponse(results: SpecialistResult[]): string {
  const summaries = results.map((r) => {
    switch (r.specialistId) {
      case "feasibility":
        return `Feasibility: ${(r.output as FeasibilityOutput).rating} complexity`;
      case "architecture":
        return `Architecture: proposed ${(r.output as ArchitectureOutput).modules.length} modules`;
      case "risk":
        return `Risk: identified ${(r.output as RiskOutput).risks.length} risks`;
      case "execution":
        return `Execution: ${(r.output as ExecutionOutput).phases.length} phases planned`;
      default:
        return "";
    }
  });

  return [
    "I've analyzed your input across multiple specialist domains.",
    `${summaries.join(". ")}.`,
    "Review the specialist findings above.",
  ].join(" ");
}

const shouldContinue: ConditionalEdgeRouter<
  typeof BlueprintState,
  "executeSpecialists"
> = (state) => {
  if (state.error) {
    return END;
  }

  if (state.pendingSpecialists.length > 0) {
    return "executeSpecialists";
  }

  if (state.completedSpecialists.size >= 4) {
    return END;
  }

  return "planSpecialists";
};

export const blueprintGraph = new StateGraph(BlueprintState)
  .addNode("planSpecialists", planSpecialistsNode)
  .addNode("executeSpecialists", executeSpecialistsNode)
  .addEdge(START, "planSpecialists")
  .addConditionalEdges("planSpecialists", shouldContinue, [
    "executeSpecialists",
    END,
  ])
  .addEdge("executeSpecialists", "planSpecialists")
  .compile();

export async function runBlueprintOrchestrator({
  blueprintId,
  userInput,
  provider: _provider,
  modelName: _modelName,
  seedMessages,
}: {
  blueprintId: string;
  userInput: string;
  provider: ProviderId;
  modelName: string;
  seedMessages: Array<{ role: string; content: string }>;
}): Promise<{
  ok: boolean;
  results?: SpecialistResult[];
  error?: string;
}> {
  const keyCheck = ensureAPIKey(_provider);
  if (!keyCheck.ok) {
    return { ok: false, error: keyCheck.error };
  }

  try {
    const messages = seedMessages.map((m) =>
      m.role === "user"
        ? new HumanMessage(m.content)
        : new AIMessage(m.content),
    );
    messages.push(new HumanMessage(userInput));

    const result = await blueprintGraph.invoke({
      blueprintId,
      messages,
      completedSpecialists: new Set(),
      pendingSpecialists: [],
      currentStep: 0,
      specialistResults: [],
    });

    if (result.error) {
      return { ok: false, error: result.error };
    }

    return {
      ok: true,
      results: result.specialistResults,
    };
  } catch (err) {
    console.error("[Blueprint Orchestrator] Error:", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unknown error occurred",
    };
  }
}
