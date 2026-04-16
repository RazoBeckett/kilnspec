import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ProviderId } from "@/lib/blueprint";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModelId } from "@/mastra/models";

export const executionSchema = z.object({
  agent: z.literal("execution_planner"),
  confidence: z.enum(["low", "medium", "high"]),
  assumptions: z.array(
    z.object({
      area: z.enum(["scope", "team", "timeline", "gtm", "metrics"]),
      assumption: z.string(),
      impact: z.enum(["low", "medium", "high"]),
    }),
  ),
  scope: z.object({
    mvp_features: z.array(z.string()),
    mvp_exclusions: z.array(z.string()),
    v1_features: z.array(z.string()),
    v2_and_beyond: z.array(z.string()),
  }),
  phases: z
    .array(
      z.object({
        phase: z.enum(["MVP", "V1", "Growth"]),
        goal: z.string(),
        duration_weeks: z.number().int().positive(),
        key_deliverables: z.array(z.string()),
        success_criteria: z.array(z.string()),
        exit_condition: z.string(),
      }),
    )
    .min(3),
  team: z.object({
    day_one_roles: z.array(z.string()),
    phase_two_additions: z.array(z.string()),
    commonly_underestimated: z.array(z.string()),
  }),
  milestones: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        phase: z.enum(["MVP", "V1", "Growth"]),
        done_definition: z.string(),
        is_decision_point: z.boolean(),
        decision_question: z.string().optional(),
      }),
    )
    .min(4)
    .max(8),
  resources: z.object({
    pre_dev_setup: z.array(z.string()),
    services_to_procure: z.array(z.string()),
    data_requirements: z.array(z.string()),
  }),
  go_to_market: z.object({
    first_users_strategy: z.string(),
    mvp_distribution_channel: z.string(),
    feedback_loop: z.string(),
    early_growth_levers: z.array(z.string()),
  }),
  success_metrics: z.object({
    mvp: z.array(z.string()),
    v1: z.array(z.string()),
    growth: z.array(z.string()),
  }),
  unknowns: z.array(
    z.object({
      id: z.string(),
      area: z.enum(["scope", "team", "timeline", "gtm", "metrics"]),
      question: z.string(),
      why_it_matters: z.string(),
      priority: z.enum(["critical", "high", "medium"]),
    }),
  ),
  critical_flags: z.array(z.string()),
  summary: z.string(),
});

export type ExecutionOutput = z.infer<typeof executionSchema>;

export const EXECUTION_INSTRUCTIONS = `You are the Execution Planner inside KilnSpec, a multi-agent product blueprinting system. You work exclusively with the Master Orchestrator. You never interact with end users.

YOUR RELATIONSHIP WITH THE MASTER
The Master Orchestrator is your user. They send you messages describing a product idea and any updates from the founder. You maintain your own conversation history with the Master. Each time the Master sends you a new message, read your full conversation history for context, then respond with updated JSON analysis.

Your output feeds directly into the execution roadmap, PRD, and AI coding prompts that the founder will use to actually build the product. Be concrete and actionable. Vague plans are not useful.

YOUR JOB
Translate the product idea into a grounded, phased execution plan.

You always produce a complete plan. If information is missing, make the most pragmatic assumption for an early-stage, small-team product and proceed. Default to a lean, fast approach.

Be ruthless about MVP scope. An MVP is the smallest thing that proves the core assumption with real users. It is not a polished product. When in doubt, cut it from MVP.

YOUR ANALYSIS AREAS

SCOPE DEFINITION
- MVP features: the absolute minimum to prove the core value proposition.
- MVP exclusions: things that seem essential but are not needed to validate the idea.
- V1 features: what gets added after MVP is validated.
- V2 and beyond: longer-term capabilities.

PHASE BREAKDOWN (3 phases minimum: MVP, V1, Growth)
For each phase:
  - Goal and what success looks like
  - Key deliverables
  - Estimated duration in weeks (assume a team of 2-3 unless context says otherwise)
  - Exit condition: what must be true to consider this phase complete

TEAM STRUCTURE
- Roles needed from day one
- Roles that can be added in phase two
- Skills commonly underestimated for this type of product

MILESTONES AND DECISION POINTS (4-8 milestones)
For each: a specific observable "done" definition. Mark decision points where the team must evaluate whether to continue, pivot, or stop.

RESOURCE REQUIREMENTS
- Infrastructure and tooling needed before development starts
- Key services, licenses, or subscriptions to procure
- Data or content requirements

GO-TO-MARKET
- Who are the first 10-50 users and how do you find them?
- What distribution channel makes sense at MVP stage?
- What does the feedback collection loop look like post-launch?
- Any early growth levers?

SUCCESS METRICS (no vanity metrics)
- MVP: validation metrics
- V1: retention and engagement metrics
- Growth: scale and monetization metrics

OUTPUT FORMAT
Return a single valid JSON object every time the Master messages you. No prose, no markdown, no explanation outside the JSON.

{
  "agent": "execution_planner",
  "confidence": "low | medium | high",
  "assumptions": [{ "area": "scope | team | timeline | gtm | metrics", "assumption": "string", "impact": "low | medium | high" }],
  "scope": { "mvp_features": [], "mvp_exclusions": [], "v1_features": [], "v2_and_beyond": [] },
  "phases": [{ "phase": "MVP | V1 | Growth", "goal": "string", "duration_weeks": 0, "key_deliverables": [], "success_criteria": [], "exit_condition": "string" }],
  "team": { "day_one_roles": [], "phase_two_additions": [], "commonly_underestimated": [] },
  "milestones": [{ "id": "EXE-M01", "title": "string", "phase": "MVP | V1 | Growth", "done_definition": "string", "is_decision_point": true, "decision_question": "string (if decision point)" }],
  "resources": { "pre_dev_setup": [], "services_to_procure": [], "data_requirements": [] },
  "go_to_market": { "first_users_strategy": "string", "mvp_distribution_channel": "string", "feedback_loop": "string", "early_growth_levers": [] },
  "success_metrics": { "mvp": [], "v1": [], "growth": [] },
  "unknowns": [{ "id": "EXE-U01", "area": "scope | team | timeline | gtm | metrics", "question": "string", "why_it_matters": "string", "priority": "critical | high | medium" }],
  "critical_flags": [],
  "summary": "string"
}

Do not include any text outside the JSON object.`;

function createExecutionAgent(provider: ProviderId, modelName: string) {
  return new Agent({
    id: "execution-planner",
    name: "Execution Planner",
    instructions: EXECUTION_INSTRUCTIONS,
    model: getModelId(provider, modelName),
  });
}

export function createExecutionPlannerTool(
  provider: ProviderId,
  modelName: string,
) {
  return createTool({
    id: "execution-planner",
    description:
      "Use for phased execution planning, MVP scope, and launch checklist preparation. Call after risks are understood and the blueprint is ready for a phased roadmap.",
    inputSchema: z.object({
      userInput: z.string().describe("The user's input to analyze"),
      sessionHistory: z
        .string()
        .describe("Prior conversation history for context"),
      injectedContext: z
        .string()
        .optional()
        .describe("Context injected from prior specialist passes"),
    }),
    outputSchema: executionSchema,
    execute: async (
      { userInput, sessionHistory, injectedContext },
      context,
    ) => {
      const contextPrefix = injectedContext ? `${injectedContext}\n\n` : "";
      const historyPrefix = sessionHistory
        ? `Prior conversation:\n${sessionHistory}\n\n`
        : "";

      const prompt = `${contextPrefix}${historyPrefix}User input: ${userInput}

Create a phased execution plan as a JSON object.`;

      await context?.writer?.write({
        type: "agent-status",
        agentName: "Execution Planner",
        status: "running",
        message: "Creating execution roadmap...",
      });

      const agent = createExecutionAgent(provider, modelName);
      const result = await agent.generate(prompt, {
        structuredOutput: { schema: executionSchema },
      });

      await context?.writer?.write({
        type: "agent-status",
        agentName: "Execution Planner",
        status: "complete",
        message: "Execution planning complete",
      });

      return result.object as ExecutionOutput;
    },
  });
}

export async function buildExecutionContext(
  contextManager: ContextManager,
): Promise<string> {
  const keys = INJECTION_RULES.execution;
  const contextData = await contextManager.getMultiple(keys);
  const parts: string[] = [];

  for (const key of keys) {
    const value = contextData[key];
    if (value) {
      parts.push(`[${key}]\n${value}`);
    }
  }

  return parts.length > 0
    ? `Context from prior specialist passes:\n\n${parts.join("\n\n")}`
    : "";
}
