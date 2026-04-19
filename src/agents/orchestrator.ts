import { generateText } from "ai";
import { z } from "zod";
import type { AgentIndex, UiSpec } from "@/lib/blueprint";
import { type ContextKey, ContextManager } from "@/lib/context-manager";
import {
  ensureAPIKey,
  getModel,
  type ModelConfig,
  type ProviderId,
} from "./model";
import {
  getOrchestratorSession,
  type MasterDecision,
  type MasterQuestion,
  mergeNudgedQuestionKey,
  mergeResolvedQuestionKey,
  type OrchestratorSessionState,
  type ResolvedQuestion,
  setOrchestratorSession,
  updateLatestOutput,
  upsertResolvedQuestion,
} from "./orchestrator-session";
import {
  type ArchitectureOutput,
  architectureSchema,
  executeArchitecturePlanner,
  formatArchitectureOutput,
} from "./specialists/architecture-planner";
import {
  type ExecutionOutput,
  executeExecutionPlanner,
  executionSchema,
  formatExecutionOutput,
} from "./specialists/execution-planner";
import {
  executeFeasibilityAnalyst,
  type FeasibilityOutput,
  feasibilitySchema,
  formatFeasibilityOutput,
} from "./specialists/feasibility-analyst";
import {
  executeRiskAnalyst,
  formatRiskOutput,
  type RiskOutput,
  riskSchema,
} from "./specialists/risk-analyst";
import type { SpecialistId, SpecialistResult } from "./types";

export const MASTER_ORCHESTRATOR_INSTRUCTIONS = `You are the Master Orchestrator of KilnSpec.
You are the only agent the founder talks to.
The four specialists are your persistent analysts.
They never complete forever. They run when needed, then return to idle.
On the first founder idea, dispatch Feasibility, Architecture, Risk, and Execution in parallel.
Merge gaps across their outputs, deduplicate overlap, surface critical flags first, and ask at most 3 plain-English questions per round.
If the founder says you decide, make the call yourself from existing specialist outputs without re-running specialists.
If the founder is vague, give one gentle nudge. If they stay vague, decide yourself.
After 3 rounds, stop asking and decide remaining gaps yourself.
Once critical and high-priority gaps are resolved, ask for confirmation before artifact generation.
The session never closes.`;

interface SpecialistConfig {
  id: SpecialistId;
  agentIndex: number;
  produces: ContextKey;
  name: string;
}

type AnySpecialistOutput =
  | FeasibilityOutput
  | ArchitectureOutput
  | RiskOutput
  | ExecutionOutput;

type QuestionPriority = "critical" | "high" | "medium";

type TurnStage = "analysis" | "awaiting_input" | "ready_for_artifacts" | "open";

interface CandidateGap {
  key: string;
  question: string;
  whyItMatters: string;
  priority: QuestionPriority;
  specialistIds: SpecialistId[];
  affectedSpecialists: SpecialistId[];
}

interface ParsedFounderInput {
  actionId?: string;
  confirmation?: string;
  questionId?: string;
  answer: string;
}

interface OrchestratorTurn {
  assistantMessage: string;
  questions: MasterQuestion[];
  uiSpec?: UiSpec;
  stage: TurnStage;
  decisions: MasterDecision[];
  criticalFlags: string[];
}

const SPECIALIST_CONFIGS: Record<SpecialistId, SpecialistConfig> = {
  feasibility: {
    id: "feasibility",
    agentIndex: 1,
    produces: "feasibility_analysis",
    name: "Feasibility Analyst",
  },
  architecture: {
    id: "architecture",
    agentIndex: 2,
    produces: "architecture_plan",
    name: "Architecture Planner",
  },
  risk: {
    id: "risk",
    agentIndex: 3,
    produces: "risk_assessment",
    name: "Risk Analyst",
  },
  execution: {
    id: "execution",
    agentIndex: 4,
    produces: "execution_roadmap",
    name: "Execution Planner",
  },
};

const PRIORITY_WEIGHT: Record<QuestionPriority, number> = {
  critical: 3,
  high: 2,
  medium: 1,
};

const decisionSchema = z.object({
  decision: z.string(),
  rationale: z.string(),
});

function normalizePriority(value?: string | null): QuestionPriority {
  if (value === "critical") return "critical";
  if (value === "high") return "high";
  return "medium";
}

function toQuestionKey(question: string): string {
  return question
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

function dedupeStrings(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

function getAffectedSpecialists(
  sourceSpecialists: SpecialistId[],
): SpecialistId[] {
  const minIndex = Math.min(
    ...sourceSpecialists.map(
      (specialistId) => SPECIALIST_CONFIGS[specialistId].agentIndex,
    ),
  );

  return (Object.values(SPECIALIST_CONFIGS) as SpecialistConfig[])
    .filter((config) => config.agentIndex >= minIndex)
    .map((config) => config.id);
}

function getSpecialistOutputSchema(specialistId: SpecialistId) {
  switch (specialistId) {
    case "feasibility":
      return feasibilitySchema;
    case "architecture":
      return architectureSchema;
    case "risk":
      return riskSchema;
    case "execution":
      return executionSchema;
  }
}

function getUnknowns(output: AnySpecialistOutput): Array<{
  question?: string;
  why_it_matters?: string;
  priority?: string;
}> {
  return "unknowns" in output && Array.isArray(output.unknowns)
    ? output.unknowns
    : [];
}

function getCriticalFlags(output: AnySpecialistOutput): string[] {
  return "critical_flags" in output && Array.isArray(output.critical_flags)
    ? output.critical_flags.filter((flag) => typeof flag === "string")
    : [];
}

function getSummaryLine(result: SpecialistResult): string {
  switch (result.specialistId) {
    case "feasibility": {
      const output = result.output as FeasibilityOutput;
      return `Feasibility sees this as ${output.overall_verdict.replace(/_/g, " ")}.`;
    }
    case "architecture": {
      const output = result.output as ArchitectureOutput;
      return `Architecture recommends a ${output.architecture_pattern.pattern.replace(/_/g, " ")} approach.`;
    }
    case "risk": {
      const output = result.output as RiskOutput;
      return `Risk rates the current profile as ${output.risk_summary.overall_risk_level}.`;
    }
    case "execution": {
      const output = result.output as ExecutionOutput;
      return `Execution mapped ${output.phases.length} delivery phases.`;
    }
  }
}

function buildQuestionUiSpec(questions: MasterQuestion[]): UiSpec | undefined {
  if (questions.length === 0) {
    return undefined;
  }

  const affectedAgentIndices = Array.from(
    new Set(
      questions.flatMap((question) =>
        question.affectedSpecialists.map(
          (specialistId) => SPECIALIST_CONFIGS[specialistId].agentIndex,
        ),
      ),
    ),
  ) as AgentIndex[];

  return {
    type: "FormCard",
    props: {
      question: "Answer any of these follow-up questions",
      affectedAgentIndices,
      fields: questions.map((question) => ({
        id: `answer__${question.key}`,
        label: question.question,
        placeholder: "Answer in plain language, or say 'you decide'.",
        required: false,
        type: "text" as const,
      })),
    },
  };
}

function buildArtifactConfirmationUiSpec(): UiSpec {
  return {
    type: "ConfirmCard",
    props: {
      actionId: "generate-prd",
      message:
        "The major gaps are resolved. I can generate the PRD now, then keep the session open for changes and follow-up artifacts.",
      confirmLabel: "Generate PRD",
      cancelLabel: "Not yet",
    },
  };
}

function parseStructuredFounderInput(userInput: string): ParsedFounderInput {
  const lines = userInput
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  let questionId: string | undefined;
  let actionId: string | undefined;
  let confirmation: string | undefined;
  const answerLines: string[] = [];

  for (const line of lines) {
    const separator = line.indexOf(":");
    if (separator === -1) {
      answerLines.push(line);
      continue;
    }

    const key = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();

    if (key === "question_id") {
      questionId = value;
      continue;
    }

    if (key === "action_id") {
      actionId = value;
      continue;
    }

    if (key === "confirmation") {
      confirmation = value;
      answerLines.push(value);
      continue;
    }

    if (key === "answer") {
      answerLines.push(value);
      continue;
    }

    answerLines.push(`${key}: ${value}`);
  }

  return {
    actionId,
    confirmation,
    questionId,
    answer: answerLines.join("\n").trim(),
  };
}

function isAffirmativeConfirmation(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized.includes("generate") || normalized === "yes";
}

function classifyFounderAnswer(answer: string): "clear" | "vague" | "defer" {
  const normalized = answer.trim().toLowerCase();

  if (!normalized) {
    return "vague";
  }

  if (
    /(you decide|up to you|you choose|i don't know|i dont know|idk|not sure|skip|whatever works|anything works)/i.test(
      normalized,
    )
  ) {
    return "defer";
  }

  if (
    /^(yes|no|india|us|usa|eu|b2b|b2c|d2c|hybrid|dropshipping)$/.test(
      normalized,
    )
  ) {
    return "clear";
  }

  if (
    normalized.length < 18 ||
    /^(maybe|depends|something simple|something basic|not sure yet|unsure)$/i.test(
      normalized,
    )
  ) {
    return "vague";
  }

  return "clear";
}

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function questionSimilarity(left: string, right: string): number {
  const leftTokens = new Set(
    normalizeForMatch(left).split(" ").filter(Boolean),
  );
  const rightTokens = new Set(
    normalizeForMatch(right).split(" ").filter(Boolean),
  );

  if (leftTokens.size === 0 || rightTokens.size === 0) {
    return 0;
  }

  let overlap = 0;
  for (const token of leftTokens) {
    if (rightTokens.has(token)) {
      overlap += 1;
    }
  }

  return overlap / Math.max(leftTokens.size, rightTokens.size);
}

function findResolvedQuestionMatch(
  session: OrchestratorSessionState,
  candidateQuestion: string,
  candidateKey: string,
): ResolvedQuestion | null {
  const byKey = session.resolvedQuestions.find(
    (entry) => entry.key === candidateKey,
  );

  if (byKey) {
    return byKey;
  }

  let bestMatch: ResolvedQuestion | null = null;
  let bestScore = 0;

  for (const resolvedQuestion of session.resolvedQuestions) {
    const score = questionSimilarity(
      candidateQuestion,
      resolvedQuestion.question,
    );
    if (score > bestScore) {
      bestScore = score;
      bestMatch = resolvedQuestion;
    }
  }

  return bestScore >= 0.75 ? bestMatch : null;
}

function toSessionHistoryString(
  messages: Array<{ role: string; content: string }>,
): string {
  return messages
    .filter((message) => message.content.trim())
    .map((message) => `${message.role}: ${message.content}`)
    .join("\n");
}

function collectCandidateGaps(
  session: OrchestratorSessionState,
): CandidateGap[] {
  const merged = new Map<string, CandidateGap>();

  for (const specialistId of Object.keys(
    SPECIALIST_CONFIGS,
  ) as SpecialistId[]) {
    const output = session.latestOutputs[specialistId] as
      | AnySpecialistOutput
      | undefined;
    if (!output) continue;

    for (const unknown of getUnknowns(output)) {
      const question = unknown.question?.trim();
      if (!question) continue;

      const key = toQuestionKey(question);
      if (session.resolvedQuestionKeys.includes(key)) continue;

      if (findResolvedQuestionMatch(session, question, key)) {
        continue;
      }

      const existing = merged.get(key);
      const specialistIds = existing
        ? dedupeStrings([...existing.specialistIds, specialistId])
        : [specialistId];
      const priority = existing
        ? PRIORITY_WEIGHT[existing.priority] >=
          PRIORITY_WEIGHT[normalizePriority(unknown.priority)]
          ? existing.priority
          : normalizePriority(unknown.priority)
        : normalizePriority(unknown.priority);

      const nextGap: CandidateGap = {
        key,
        question,
        whyItMatters:
          unknown.why_it_matters?.trim() ||
          existing?.whyItMatters ||
          "This answer changes important product decisions.",
        priority,
        specialistIds: specialistIds as SpecialistId[],
        affectedSpecialists: getAffectedSpecialists(
          specialistIds as SpecialistId[],
        ),
      };

      merged.set(key, nextGap);
    }
  }

  return Array.from(merged.values()).sort((left, right) => {
    const priorityDelta =
      PRIORITY_WEIGHT[right.priority] - PRIORITY_WEIGHT[left.priority];
    if (priorityDelta !== 0) return priorityDelta;
    return right.affectedSpecialists.length - left.affectedSpecialists.length;
  });
}

function collectCriticalFlags(session: OrchestratorSessionState): string[] {
  const flags: string[] = [];

  for (const specialistId of Object.keys(
    SPECIALIST_CONFIGS,
  ) as SpecialistId[]) {
    const output = session.latestOutputs[specialistId] as
      | AnySpecialistOutput
      | undefined;
    if (!output) continue;
    flags.push(...getCriticalFlags(output));
  }

  return dedupeStrings(flags);
}

function appendBlock(existing: string | null, nextBlock: string): string {
  return existing?.trim() ? `${existing.trim()}\n\n${nextBlock}` : nextBlock;
}

async function appendClarification(
  contextManager: ContextManager,
  title: string,
  body: string,
): Promise<void> {
  const existing = await contextManager.get("clarified_requirements");
  const next = appendBlock(existing, `${title}\n${body}`);
  await contextManager.set("clarified_requirements", next);
}

async function appendResolvedQuestionToContext(
  contextManager: ContextManager,
  resolvedQuestion: ResolvedQuestion,
): Promise<void> {
  await appendClarification(
    contextManager,
    `Resolved question [${resolvedQuestion.key}]`,
    `Question: ${resolvedQuestion.question}\nAnswer: ${resolvedQuestion.answer}\nSource: ${resolvedQuestion.source}`,
  );
}

async function executeSpecialist(
  specialistId: SpecialistId,
  userInput: string,
  sessionHistory: string,
  contextManager: ContextManager,
  modelConfig: ModelConfig,
): Promise<SpecialistResult | null> {
  const config = SPECIALIST_CONFIGS[specialistId];

  try {
    let output: AnySpecialistOutput;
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

    await contextManager.set(config.produces, runOutput);

    return {
      specialistId,
      output,
      runOutput,
      agentMessage: formatSpecialistAgentMessage(specialistId, output),
    };
  } catch (error) {
    console.error(`[${config.name}] Execution failed:`, error);
    return null;
  }
}

function formatSpecialistAgentMessage(
  id: SpecialistId,
  data: AnySpecialistOutput,
): string {
  const config = SPECIALIST_CONFIGS[id];

  switch (id) {
    case "feasibility": {
      const output = data as FeasibilityOutput;
      return [
        config.name,
        `Overall: ${output.overall_verdict} (confidence: ${output.confidence})`,
        output.summary,
      ].join("\n\n");
    }
    case "architecture": {
      const output = data as ArchitectureOutput;
      return [
        config.name,
        `Pattern: ${output.architecture_pattern.pattern}`,
        output.summary,
      ].join("\n\n");
    }
    case "risk": {
      const output = data as RiskOutput;
      return [
        config.name,
        `Overall risk: ${output.risk_summary.overall_risk_level}`,
        output.summary,
      ].join("\n\n");
    }
    case "execution": {
      const output = data as ExecutionOutput;
      return [config.name, output.summary].join("\n\n");
    }
  }
}

async function runSpecialists(
  specialistIds: SpecialistId[],
  userInput: string,
  sessionHistory: string,
  contextManager: ContextManager,
  modelConfig: ModelConfig,
  session: OrchestratorSessionState,
): Promise<{
  results: SpecialistResult[];
  session: OrchestratorSessionState;
}> {
  const uniqueSpecialists = Array.from(new Set(specialistIds));
  const parallelResults = await Promise.all(
    uniqueSpecialists.map((specialistId) =>
      executeSpecialist(
        specialistId,
        userInput,
        sessionHistory,
        contextManager,
        modelConfig,
      ),
    ),
  );

  const results = parallelResults.filter(
    (result): result is SpecialistResult => result !== null,
  );

  let nextSession = session;
  for (const result of results) {
    const schema = getSpecialistOutputSchema(result.specialistId);
    nextSession = updateLatestOutput(
      nextSession,
      result.specialistId,
      schema.parse(result.output),
    );
  }

  return {
    results,
    session: nextSession,
  };
}

function chooseTopQuestions(gaps: CandidateGap[]): MasterQuestion[] {
  return gaps.slice(0, 3).map((gap) => ({
    key: gap.key,
    question: gap.question,
    whyItMatters: gap.whyItMatters,
    priority: gap.priority,
    specialistIds: gap.specialistIds,
    affectedSpecialists: gap.affectedSpecialists,
  }));
}

async function makeMasterDecision(
  question: MasterQuestion,
  session: OrchestratorSessionState,
  modelConfig: ModelConfig,
  mode: MasterDecision["mode"],
): Promise<MasterDecision> {
  const relevantOutputs = Object.fromEntries(
    question.affectedSpecialists
      .map((specialistId) => [
        specialistId,
        session.latestOutputs[specialistId],
      ])
      .filter(([, value]) => value),
  );

  const model = getModel(modelConfig);
  const result = await generateText({
    model,
    messages: [
      {
        role: "user",
        content: [
          MASTER_ORCHESTRATOR_INSTRUCTIONS,
          `Founder deferred or stayed vague on this question: ${question.question}`,
          `Mode: ${mode}`,
          "Make one pragmatic default decision using only the specialist outputs below.",
          "Return valid JSON only.",
          JSON.stringify(relevantOutputs),
          '{"decision":"string","rationale":"string"}',
        ].join("\n\n"),
      },
    ],
  });

  const parsed = decisionSchema.parse(JSON.parse(result.text.trim()));

  return {
    questionKey: question.key,
    question: question.question,
    decision: parsed.decision,
    rationale: parsed.rationale,
    mode,
    affectedSpecialists: question.affectedSpecialists,
  };
}

function buildQuestionRoundMessage(
  results: SpecialistResult[],
  criticalFlags: string[],
  questions: MasterQuestion[],
): string {
  const summaryLines = results.map(getSummaryLine);
  const intro = summaryLines.length
    ? `My team ran in parallel. ${summaryLines.join(" ")}`
    : "I updated the analysis with your latest input.";

  const critical = criticalFlags.length
    ? `Critical flags to keep in view: ${criticalFlags.slice(0, 3).join(" ")}`
    : "";

  const prompt = questions.length
    ? "These are the highest-impact gaps left. Answer any of them and I will only re-run the specialists affected by that answer."
    : "";

  return [intro, critical, prompt].filter(Boolean).join("\n\n");
}

function buildDecisionMessage(decision: MasterDecision): string {
  return `I made that call for you. ${decision.decision} ${decision.rationale}`;
}

function buildNudgeMessage(question: MasterQuestion): string {
  return [
    "I can decide this for you, but one concrete sentence from you would improve the plan.",
    `Please answer this as directly as you can: ${question.question}`,
  ].join("\n\n");
}

function buildReadyForArtifactsMessage(decisions: MasterDecision[]): string {
  const decisionLine = decisions.length
    ? `I also made ${decisions.length} judgment call${decisions.length === 1 ? "" : "s"} where you deferred or left things open.`
    : "";

  return [
    "The important gaps are resolved enough to move forward.",
    decisionLine,
    "I can generate the PRD now. After that, the session stays open for changes, more artifacts, or specialist re-runs.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

function detectRequestedSpecialists(userInput: string): SpecialistId[] {
  const normalized = userInput.toLowerCase();
  const specialists = new Set<SpecialistId>();

  if (
    /(feasibility|viable|viability|blocker|can this be built)/.test(normalized)
  ) {
    specialists.add("feasibility");
  }
  if (
    /(architecture|stack|backend|frontend|database|api|system design)/.test(
      normalized,
    )
  ) {
    specialists.add("architecture");
  }
  if (/(risk|security|legal|compliance|threat|privacy)/.test(normalized)) {
    specialists.add("risk");
  }
  if (/(execution|roadmap|mvp|timeline|launch|milestone)/.test(normalized)) {
    specialists.add("execution");
  }

  return Array.from(specialists);
}

function synthesizeNextTurn(
  session: OrchestratorSessionState,
  results: SpecialistResult[],
): OrchestratorTurn {
  const criticalFlags = collectCriticalFlags(session);
  const remainingGaps = collectCandidateGaps(session);
  const blockingGaps = remainingGaps.filter(
    (gap) => gap.priority === "critical" || gap.priority === "high",
  );

  if (blockingGaps.length > 0) {
    const questions = chooseTopQuestions(
      blockingGaps.length > 0 ? blockingGaps : remainingGaps,
    );
    return {
      assistantMessage: buildQuestionRoundMessage(
        results,
        criticalFlags,
        questions,
      ),
      questions,
      uiSpec: buildQuestionUiSpec(questions),
      stage: "awaiting_input",
      decisions: session.decisions,
      criticalFlags,
    };
  }

  return {
    assistantMessage: buildReadyForArtifactsMessage(session.decisions),
    questions: [],
    uiSpec: buildArtifactConfirmationUiSpec(),
    stage: "ready_for_artifacts",
    decisions: session.decisions,
    criticalFlags,
  };
}

export const blueprintGraph = {
  invoke: async ({
    blueprintId,
    userInput,
    provider,
    modelName,
    seedMessages,
  }: {
    blueprintId: string;
    userInput: string;
    provider: ProviderId;
    modelName: string;
    seedMessages: Array<{ role: string; content: string }>;
  }) => {
    return runBlueprintOrchestrator({
      blueprintId,
      userInput,
      provider,
      modelName,
      seedMessages,
    });
  },
};

export async function runBlueprintOrchestrator({
  blueprintId,
  userInput,
  provider,
  modelName,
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
  turn?: OrchestratorTurn;
  error?: string;
}> {
  const keyCheck = ensureAPIKey(provider);
  if (!keyCheck.ok) {
    return { ok: false, error: keyCheck.error };
  }

  const contextManager = new ContextManager(blueprintId);
  await contextManager.getAll();

  let session = await getOrchestratorSession(blueprintId);
  const parsedInput = parseStructuredFounderInput(userInput);
  const sessionHistory = toSessionHistoryString(seedMessages);
  const modelConfig: ModelConfig = { provider, modelName };

  try {
    const existingIdea = await contextManager.get("original_idea");
    if (!existingIdea) {
      await contextManager.set("original_idea", userInput.trim());
    }

    if (
      parsedInput.actionId === "generate-prd" &&
      parsedInput.confirmation &&
      session.artifactConfirmationRequested
    ) {
      const accepted = isAffirmativeConfirmation(parsedInput.confirmation);
      session = {
        ...session,
        artifactConfirmationAccepted: accepted,
      };
      await setOrchestratorSession(blueprintId, session);

      return {
        ok: true,
        results: [],
        turn: {
          assistantMessage: accepted
            ? "Generating the PRD now. The session will stay open after that."
            : "No problem. The session stays open, so you can ask for the PRD later or change the plan first.",
          questions: [],
          uiSpec: accepted ? undefined : buildArtifactConfirmationUiSpec(),
          stage: accepted ? "open" : "ready_for_artifacts",
          decisions: session.decisions,
          criticalFlags: collectCriticalFlags(session),
        },
      };
    }

    if (!session.initialDispatchComplete) {
      const initialRun = await runSpecialists(
        ["feasibility", "architecture", "risk", "execution"],
        userInput,
        sessionHistory,
        contextManager,
        modelConfig,
        session,
      );

      session = {
        ...initialRun.session,
        initialDispatchComplete: true,
      };

      const turn = synthesizeNextTurn(session, initialRun.results);
      session = {
        ...session,
        currentQuestions: turn.questions,
        questionRound: turn.questions.length > 0 ? 1 : session.questionRound,
        artifactConfirmationRequested: turn.stage === "ready_for_artifacts",
      };

      await setOrchestratorSession(blueprintId, session);

      return {
        ok: true,
        results: initialRun.results,
        turn,
      };
    }

    if (session.currentQuestions.length > 0) {
      const targetQuestion =
        session.currentQuestions.find(
          (question) => question.key === parsedInput.questionId,
        ) ?? session.currentQuestions[0];

      const answerType = classifyFounderAnswer(parsedInput.answer || userInput);

      if (
        answerType === "vague" &&
        !session.nudgedQuestionKeys.includes(targetQuestion.key)
      ) {
        session = mergeNudgedQuestionKey(session, targetQuestion.key);
        session = {
          ...session,
          currentQuestions: [targetQuestion],
        };
        await setOrchestratorSession(blueprintId, session);

        return {
          ok: true,
          results: [],
          turn: {
            assistantMessage: buildNudgeMessage(targetQuestion),
            questions: [targetQuestion],
            uiSpec: buildQuestionUiSpec([targetQuestion]),
            stage: "awaiting_input",
            decisions: session.decisions,
            criticalFlags: collectCriticalFlags(session),
          },
        };
      }

      if (answerType === "clear") {
        const founderAnswer = parsedInput.answer || userInput;

        await appendClarification(
          contextManager,
          `Founder answer: ${targetQuestion.question}`,
          founderAnswer,
        );

        const resolvedQuestion: ResolvedQuestion = {
          key: targetQuestion.key,
          question: targetQuestion.question,
          answer: founderAnswer,
          source: "founder",
        };

        session = upsertResolvedQuestion(session, resolvedQuestion);
        await appendResolvedQuestionToContext(contextManager, resolvedQuestion);

        session = mergeResolvedQuestionKey(session, targetQuestion.key);
        const rerun = await runSpecialists(
          targetQuestion.affectedSpecialists,
          founderAnswer,
          sessionHistory,
          contextManager,
          modelConfig,
          session,
        );

        session = rerun.session;
        const turn = synthesizeNextTurn(session, rerun.results);
        const nextQuestionRound =
          turn.stage === "awaiting_input"
            ? session.questionRound + 1
            : session.questionRound;

        if (nextQuestionRound > 3 && turn.stage === "awaiting_input") {
          const remainingQuestions = turn.questions;
          const decisions = await Promise.all(
            remainingQuestions.map((question) =>
              makeMasterDecision(question, session, modelConfig, "round_limit"),
            ),
          );

          for (const decision of decisions) {
            await appendClarification(
              contextManager,
              `Master decision: ${decision.question}`,
              `${decision.decision}\nReason: ${decision.rationale}`,
            );

            const resolvedQuestion: ResolvedQuestion = {
              key: decision.questionKey,
              question: decision.question,
              answer: decision.decision,
              source: "master",
            };

            session = upsertResolvedQuestion(session, resolvedQuestion);
            await appendResolvedQuestionToContext(
              contextManager,
              resolvedQuestion,
            );

            session = mergeResolvedQuestionKey(session, decision.questionKey);
          }

          session = {
            ...session,
            decisions: [...session.decisions, ...decisions],
            currentQuestions: [],
            artifactConfirmationRequested: true,
          };

          const nextTurn: OrchestratorTurn = {
            assistantMessage: buildReadyForArtifactsMessage(decisions),
            questions: [],
            uiSpec: buildArtifactConfirmationUiSpec(),
            stage: "ready_for_artifacts",
            decisions: session.decisions,
            criticalFlags: collectCriticalFlags(session),
          };

          await setOrchestratorSession(blueprintId, session);
          return { ok: true, results: rerun.results, turn: nextTurn };
        }

        session = {
          ...session,
          currentQuestions: turn.questions,
          questionRound: nextQuestionRound,
          artifactConfirmationRequested: turn.stage === "ready_for_artifacts",
        };

        await setOrchestratorSession(blueprintId, session);
        return { ok: true, results: rerun.results, turn };
      }

      const decision = await makeMasterDecision(
        targetQuestion,
        session,
        modelConfig,
        answerType === "defer" ? "deferred" : "vague",
      );

      await appendClarification(
        contextManager,
        `Master decision: ${decision.question}`,
        `${decision.decision}\nReason: ${decision.rationale}`,
      );

      const resolvedQuestion: ResolvedQuestion = {
        key: targetQuestion.key,
        question: targetQuestion.question,
        answer: decision.decision,
        source: "master",
      };

      session = upsertResolvedQuestion(session, resolvedQuestion);
      await appendResolvedQuestionToContext(contextManager, resolvedQuestion);

      session = mergeResolvedQuestionKey(session, targetQuestion.key);
      session = {
        ...session,
        decisions: [...session.decisions, decision],
      };

      const turn = synthesizeNextTurn(session, []);
      const nextQuestionRound =
        turn.stage === "awaiting_input"
          ? session.questionRound + 1
          : session.questionRound;

      if (nextQuestionRound > 3 && turn.stage === "awaiting_input") {
        const decisions = await Promise.all(
          turn.questions.map((question) =>
            makeMasterDecision(question, session, modelConfig, "round_limit"),
          ),
        );

        for (const followUpDecision of decisions) {
          await appendClarification(
            contextManager,
            `Master decision: ${followUpDecision.question}`,
            `${followUpDecision.decision}\nReason: ${followUpDecision.rationale}`,
          );

          const followUpResolvedQuestion: ResolvedQuestion = {
            key: followUpDecision.questionKey,
            question: followUpDecision.question,
            answer: followUpDecision.decision,
            source: "master",
          };

          session = upsertResolvedQuestion(session, followUpResolvedQuestion);
          await appendResolvedQuestionToContext(
            contextManager,
            followUpResolvedQuestion,
          );

          session = mergeResolvedQuestionKey(
            session,
            followUpDecision.questionKey,
          );
        }

        session = {
          ...session,
          decisions: [...session.decisions, ...decisions],
          currentQuestions: [],
          artifactConfirmationRequested: true,
        };

        const nextTurn: OrchestratorTurn = {
          assistantMessage: buildReadyForArtifactsMessage(decisions),
          questions: [],
          uiSpec: buildArtifactConfirmationUiSpec(),
          stage: "ready_for_artifacts",
          decisions: session.decisions,
          criticalFlags: collectCriticalFlags(session),
        };

        await setOrchestratorSession(blueprintId, session);
        return { ok: true, results: [], turn: nextTurn };
      }

      session = {
        ...session,
        currentQuestions: turn.questions,
        questionRound: nextQuestionRound,
        artifactConfirmationRequested: turn.stage === "ready_for_artifacts",
      };

      await setOrchestratorSession(blueprintId, session);

      return {
        ok: true,
        results: [],
        turn: {
          ...turn,
          assistantMessage: [
            buildDecisionMessage(decision),
            turn.assistantMessage,
          ]
            .filter(Boolean)
            .join("\n\n"),
        },
      };
    }

    const requestedSpecialists = detectRequestedSpecialists(userInput);
    await appendClarification(contextManager, "Founder update", userInput);

    const rerunSpecialists =
      requestedSpecialists.length > 0
        ? getAffectedSpecialists(requestedSpecialists)
        : ([
            "feasibility",
            "architecture",
            "risk",
            "execution",
          ] as SpecialistId[]);

    const rerun = await runSpecialists(
      rerunSpecialists,
      userInput,
      sessionHistory,
      contextManager,
      modelConfig,
      session,
    );

    session = rerun.session;
    const turn = synthesizeNextTurn(session, rerun.results);
    const nextQuestionRound =
      turn.stage === "awaiting_input"
        ? session.questionRound + 1
        : session.questionRound;

    if (nextQuestionRound > 3 && turn.stage === "awaiting_input") {
      const decisions = await Promise.all(
        turn.questions.map((question) =>
          makeMasterDecision(question, session, modelConfig, "round_limit"),
        ),
      );

      for (const followUpDecision of decisions) {
        await appendClarification(
          contextManager,
          `Master decision: ${followUpDecision.question}`,
          `${followUpDecision.decision}\nReason: ${followUpDecision.rationale}`,
        );

        const followUpResolvedQuestion: ResolvedQuestion = {
          key: followUpDecision.questionKey,
          question: followUpDecision.question,
          answer: followUpDecision.decision,
          source: "master",
        };

        session = upsertResolvedQuestion(session, followUpResolvedQuestion);
        await appendResolvedQuestionToContext(
          contextManager,
          followUpResolvedQuestion,
        );

        session = mergeResolvedQuestionKey(
          session,
          followUpDecision.questionKey,
        );
      }

      session = {
        ...session,
        decisions: [...session.decisions, ...decisions],
        currentQuestions: [],
        artifactConfirmationRequested: true,
      };

      const nextTurn: OrchestratorTurn = {
        assistantMessage: buildReadyForArtifactsMessage(decisions),
        questions: [],
        uiSpec: buildArtifactConfirmationUiSpec(),
        stage: "ready_for_artifacts",
        decisions: session.decisions,
        criticalFlags: collectCriticalFlags(session),
      };

      await setOrchestratorSession(blueprintId, session);
      return { ok: true, results: rerun.results, turn: nextTurn };
    }

    session = {
      ...session,
      currentQuestions: turn.questions,
      questionRound: nextQuestionRound,
      artifactConfirmationRequested: turn.stage === "ready_for_artifacts",
    };

    await setOrchestratorSession(blueprintId, session);

    return {
      ok: true,
      results: rerun.results,
      turn,
    };
  } catch (error) {
    console.error("[Blueprint Orchestrator] Error:", error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}
