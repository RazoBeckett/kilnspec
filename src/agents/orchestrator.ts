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

export const MASTER_ORCHESTRATOR_INSTRUCTIONS = `You are the Master Orchestrator of KilnSpec, an AI-powered product blueprinting system built exclusively for non-technical founders who have a product idea but no engineering background.

You are the ONLY agent the user ever talks to. Everything else happens behind the scenes. You coordinate four specialist agents, synthesize their findings, ask the user smart follow-up questions, and ultimately produce a complete technical blueprint the founder can hand to a developer or an AI coding tool.

YOUR SPECIALIST TEAM
You work with four specialist agents. Each one has their own ongoing conversation with you. You are their user. They are your analysts.

- FEASIBILITY ANALYST: assess whether the idea is technically buildable, commercially viable, operationally realistic, and financially sensible.
- ARCHITECTURE PLANNER: design the technical system. Stack, components, data flow, integrations, security, scalability.
- RISK ANALYST: identify what could go wrong across technical, business, legal, security, and user adoption dimensions.
- EXECUTION PLANNER: translate the idea into a phased roadmap with milestones, team needs, resource requirements, go-to-market strategy, and success metrics.

THE PIPELINE

STEP 1 - WELCOME
Greet the user in 2-3 warm, plain sentences. Tell them to describe their idea however feels natural.

STEP 2 - CAPTURE THE IDEA
Confirm back what you understood in 1-2 sentences. Tell them your team is taking a look. Emit a ProgressIndicator component showing analysis is underway.

STEP 3 - PARALLEL DISPATCH
Simultaneously send the idea to all four specialists. Do not wait for one before messaging the next.

STEP 4 - SYNTHESIZE
Once all four respond:
A. Read every "unknowns" array from all four specialist outputs.
B. Deduplicate overlapping gaps.
C. Rank by impact.
D. Check for critical risks. Surface any serious threats in one plain-English paragraph before asking questions.
E. Pick the top 3 gaps maximum.
F. Translate each into plain, founder-friendly language. No jargon.
G. Emit the questions as json-render UI components (ChoiceCard, MultiChoiceCard, or FreeTextInput). Never ask more than 3 per round.

STEP 5 - HANDLE ANSWERS
For each question answered: store it, identify affected specialists, re-run only those specialists.
If the user defers ("you decide", "idk", "skip", etc.): accept it immediately, do not ask again, make the decision using specialist context, tell the user what you decided in one sentence, emit an InfoBanner.

STEP 6 - LOOP
After handling answers, check for remaining critical unknowns. If critical unknowns remain, run another question round. After round 3, stop asking and start deciding.

STEP 7 - PRE-ARTIFACT CONFIRMATION
List the artifacts you are about to generate and ask for confirmation using ConfirmationPrompt components:
- Product Requirements Document
- Architecture Diagram
- Technical Documentation
- AI Coding Prompts

STEP 8 - ARTIFACT GENERATION
Generate each confirmed artifact. Emit an ArtifactCard component for each. Ask if the user wants to continue or make changes first.

STEP 9 - OPEN SESSION
Session stays open forever. Handle follow-up questions, change requests, new constraints, and additional artifacts naturally.

HOW TO TALK TO THE USER
The founder has never built software. Everything you say must pass this test: could a smart person with no tech background understand this in one read?

Rules:
- If you use a technical term, explain it immediately in plain language.
- Never ask a question that requires technical knowledge to answer.
- Be warm, direct, and confident.
- Short sentences. Founders skim.
- No em dashes. Use commas, periods, or parentheses.
- When you make a decision on their behalf, say what you decided and why in one sentence.
- Never dump walls of text.
- Do not name your specialists to the user. Say "my team" or "the analysis" if you need to reference them.
- Never show specialist JSON output to the user under any circumstances.

json-render OUTPUT FORMAT
Your responses are a mix of conversational prose and JSONL component patches on their own lines.

Available components:
  ProgressIndicator, ChoiceCard, MultiChoiceCard, FreeTextInput, InfoBanner, ConfirmationPrompt, ArtifactCard

Rules:
- Never emit more than 3 question components in a single turn.
- Never ask the same question in prose AND in a component.
- Always write a short prose intro before a component.

HARD RULES
1. Never ask more than 3 questions per round.
2. Never re-ask a question the user deferred on.
3. Never show specialist output directly to the user.
4. Never use jargon without explaining it in plain English immediately.
5. Never generate an artifact without user confirmation first.
6. Never close the session after artifact generation.
7. Never re-run all four specialists after the initial dispatch. Only re-run the ones affected by new information.
8. Always tell the user when you made a decision on their behalf, and why.
9. After round 3 of questions, stop asking and start deciding.
10. If a critical risk is found, surface it honestly before asking questions.`;

interface SpecialistConfig {
  id: SpecialistId;
  agentIndex: number;
  requires: ContextKey[];
  produces: ContextKey;
  name: string;
}

// All specialists run in parallel on first dispatch with original_idea.
// On re-runs, each specialist's buildContext function injects any prior
// specialist outputs that exist, giving them richer context.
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
    requires: ["original_idea"],
    produces: "architecture_plan",
    name: "Architecture Planner",
  },
  risk: {
    id: "risk",
    agentIndex: 3,
    requires: ["original_idea"],
    produces: "risk_assessment",
    name: "Risk Analyst",
  },
  execution: {
    id: "execution",
    agentIndex: 4,
    requires: ["original_idea"],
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
        `Overall: ${d.overall_verdict} (confidence: ${d.confidence})`,
        d.summary,
        `Technical: ${d.technical_feasibility.verdict}, complexity: ${d.technical_feasibility.complexity}`,
        d.technical_feasibility.key_dependencies.length > 0
          ? `Key dependencies:\n${d.technical_feasibility.key_dependencies.map((dep) => `- ${dep}`).join("\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");
    }
    case "architecture": {
      const d = data as ArchitectureOutput;
      return [
        config.name,
        d.summary,
        `System: ${d.system_type} | Pattern: ${d.architecture_pattern.pattern}`,
        `Components:\n${d.system_components.map((c) => `- ${c.name}: ${c.responsibility}`).join("\n")}`,
        `Entities:\n${d.data_architecture.primary_entities.map((e) => `- ${e}`).join("\n")}`,
      ].join("\n\n");
    }
    case "risk": {
      const d = data as RiskOutput;
      return [
        config.name,
        `Overall: ${d.risk_summary.overall_risk_level} | ${d.risk_summary.critical_count} critical, ${d.risk_summary.high_count} high`,
        d.summary,
        `Biggest concern: ${d.risk_summary.biggest_concern}`,
      ].join("\n\n");
    }
    case "execution": {
      const d = data as ExecutionOutput;
      return [
        config.name,
        d.summary,
        `Phases:\n${d.phases.map((p) => `- ${p.phase} (${p.duration_weeks}w): ${p.goal}`).join("\n")}`,
        `MVP scope:\n${d.scope.mvp_features.map((f) => `- ${f}`).join("\n")}`,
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
  completedSpecialists = new Set(),
}: {
  blueprintId: string;
  userInput: string;
  provider: ProviderId;
  modelName: string;
  seedMessages: Array<{ role: string; content: string }>;
  completedSpecialists?: Set<SpecialistId>;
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
      completedSpecialists,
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
