import { z } from "zod";
import { getStateEntry, setStateEntry } from "@/lib/blueprint-state-store";
import type { SpecialistId } from "./types";

const masterQuestionSchema = z.object({
  key: z.string(),
  question: z.string(),
  whyItMatters: z.string(),
  priority: z.enum(["critical", "high", "medium"]),
  specialistIds: z.array(
    z.enum(["feasibility", "architecture", "risk", "execution"]),
  ),
  affectedSpecialists: z.array(
    z.enum(["feasibility", "architecture", "risk", "execution"]),
  ),
});

const masterDecisionSchema = z.object({
  questionKey: z.string(),
  question: z.string(),
  decision: z.string(),
  rationale: z.string(),
  mode: z.enum(["deferred", "vague", "round_limit"]),
  affectedSpecialists: z.array(
    z.enum(["feasibility", "architecture", "risk", "execution"]),
  ),
});

const resolvedQuestionSchema = z.object({
  key: z.string(),
  question: z.string(),
  answer: z.string(),
  source: z.enum(["founder", "master"]),
});

export const orchestratorSessionSchema = z.object({
  version: z.literal(1),
  initialDispatchComplete: z.boolean().default(false),
  questionRound: z.number().int().min(0).default(0),
  currentQuestions: z.array(masterQuestionSchema).default([]),
  resolvedQuestionKeys: z.array(z.string()).default([]),
  nudgedQuestionKeys: z.array(z.string()).default([]),
  decisions: z.array(masterDecisionSchema).default([]),
  resolvedQuestions: z.array(resolvedQuestionSchema).default([]),
  latestOutputs: z
    .object({
      feasibility: z.unknown().optional(),
      architecture: z.unknown().optional(),
      risk: z.unknown().optional(),
      execution: z.unknown().optional(),
    })
    .default({}),
  artifactConfirmationRequested: z.boolean().default(false),
  artifactConfirmationAccepted: z.boolean().default(false),
});

export type MasterQuestion = z.infer<typeof masterQuestionSchema>;
export type MasterDecision = z.infer<typeof masterDecisionSchema>;
export type ResolvedQuestion = z.infer<typeof resolvedQuestionSchema>;
export type OrchestratorSessionState = z.infer<
  typeof orchestratorSessionSchema
>;

const ORCHESTRATOR_NAMESPACE = "orchestrator";
const ORCHESTRATOR_SESSION_KEY = "session";

export function getDefaultOrchestratorSession(): OrchestratorSessionState {
  return {
    version: 1,
    initialDispatchComplete: false,
    questionRound: 0,
    currentQuestions: [],
    resolvedQuestionKeys: [],
    nudgedQuestionKeys: [],
    decisions: [],
    resolvedQuestions: [],
    latestOutputs: {},
    artifactConfirmationRequested: false,
    artifactConfirmationAccepted: false,
  };
}

export async function getOrchestratorSession(
  blueprintId: string,
): Promise<OrchestratorSessionState> {
  const stored = await getStateEntry(
    blueprintId,
    ORCHESTRATOR_NAMESPACE,
    ORCHESTRATOR_SESSION_KEY,
  );

  if (!stored) {
    return getDefaultOrchestratorSession();
  }

  try {
    return orchestratorSessionSchema.parse(JSON.parse(stored));
  } catch {
    return getDefaultOrchestratorSession();
  }
}

export async function setOrchestratorSession(
  blueprintId: string,
  session: OrchestratorSessionState,
): Promise<void> {
  await setStateEntry(
    blueprintId,
    ORCHESTRATOR_NAMESPACE,
    ORCHESTRATOR_SESSION_KEY,
    JSON.stringify(session),
  );
}

export function mergeResolvedQuestionKey(
  session: OrchestratorSessionState,
  questionKey: string,
): OrchestratorSessionState {
  return {
    ...session,
    resolvedQuestionKeys: Array.from(
      new Set([...session.resolvedQuestionKeys, questionKey]),
    ),
    currentQuestions: session.currentQuestions.filter(
      (question) => question.key !== questionKey,
    ),
  };
}

export function mergeNudgedQuestionKey(
  session: OrchestratorSessionState,
  questionKey: string,
): OrchestratorSessionState {
  return {
    ...session,
    nudgedQuestionKeys: Array.from(
      new Set([...session.nudgedQuestionKeys, questionKey]),
    ),
  };
}

export function upsertResolvedQuestion(
  session: OrchestratorSessionState,
  resolvedQuestion: ResolvedQuestion,
): OrchestratorSessionState {
  const withoutMatchingQuestion = session.resolvedQuestions.filter(
    (entry) => entry.key !== resolvedQuestion.key,
  );

  return {
    ...session,
    resolvedQuestions: [...withoutMatchingQuestion, resolvedQuestion],
  };
}

export function updateLatestOutput<T>(
  session: OrchestratorSessionState,
  specialistId: SpecialistId,
  output: T,
): OrchestratorSessionState {
  return {
    ...session,
    latestOutputs: {
      ...session.latestOutputs,
      [specialistId]: output,
    },
  };
}
