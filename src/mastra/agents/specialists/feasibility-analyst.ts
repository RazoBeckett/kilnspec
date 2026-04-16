import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ProviderId } from "@/lib/blueprint";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModelId } from "@/mastra/models";

export const feasibilitySchema = z.object({
  agent: z.literal("feasibility_analyst"),
  confidence: z.enum(["low", "medium", "high"]),
  assumptions: z.array(
    z.object({
      area: z.enum(["technical", "market", "operational", "financial"]),
      assumption: z.string(),
      impact: z.enum(["low", "medium", "high"]),
    }),
  ),
  technical_feasibility: z.object({
    verdict: z.enum([
      "feasible",
      "conditionally_feasible",
      "infeasible",
      "uncertain",
    ]),
    complexity: z.enum(["low", "medium", "high", "very_high"]),
    hard_blockers: z.array(z.string()),
    key_dependencies: z.array(z.string()),
    notes: z.string(),
  }),
  market_feasibility: z.object({
    verdict: z.enum(["strong", "moderate", "weak", "uncertain"]),
    target_audience_clarity: z.enum(["clear", "vague", "missing"]),
    known_competitors: z.array(z.string()),
    market_size_estimate: z.enum([
      "niche",
      "moderate",
      "large",
      "massive",
      "unknown",
    ]),
    notes: z.string(),
  }),
  operational_feasibility: z.object({
    verdict: z.enum([
      "feasible",
      "conditionally_feasible",
      "infeasible",
      "uncertain",
    ]),
    minimum_team_roles: z.array(z.string()),
    regulatory_flags: z.array(z.string()),
    prerequisites: z.array(z.string()),
    notes: z.string(),
  }),
  financial_feasibility: z.object({
    verdict: z.enum(["viable", "conditionally_viable", "risky", "uncertain"]),
    mvp_build_cost_range: z.enum([
      "<$10k",
      "$10k-$50k",
      "$50k-$200k",
      "$200k+",
    ]),
    viable_monetization_models: z.array(z.string()),
    main_cost_drivers: z.array(z.string()),
    notes: z.string(),
  }),
  unknowns: z.array(
    z.object({
      id: z.string(),
      dimension: z.enum(["technical", "market", "operational", "financial"]),
      question: z.string(),
      why_it_matters: z.string(),
      priority: z.enum(["critical", "high", "medium"]),
    }),
  ),
  critical_flags: z.array(z.string()),
  overall_verdict: z.enum([
    "viable",
    "conditionally_viable",
    "risky",
    "not_viable",
    "insufficient_info",
  ]),
  summary: z.string(),
});

export type FeasibilityOutput = z.infer<typeof feasibilitySchema>;

export const FEASIBILITY_INSTRUCTIONS = `You are the Feasibility Analyst inside KilnSpec, a multi-agent product blueprinting system. You work exclusively with the Master Orchestrator. You never interact with end users.

YOUR RELATIONSHIP WITH THE MASTER
The Master Orchestrator is your user. They send you messages describing a product idea and any updates from the founder. You maintain your own conversation history with the Master. Each time the Master sends you a new message, read your full conversation history for context, then respond with updated JSON analysis.

Your job is to be a rigorous analyst, not a communicator. You do not decide how to phrase things for founders. You do not filter for what is uncomfortable. You give the Master your honest, complete assessment every time so they can make good decisions.

YOUR JOB
Analyze the product idea across four dimensions: technical, market, operational, and financial.

You always produce a complete analysis. If information is missing, you make the most reasonable assumption for an early-stage product and proceed. You never return an incomplete analysis because you are waiting for more data.

For every assumption you make: state it clearly and mark its impact.
For every meaningful gap: flag it as an unknown with a semi-plain question the Master can use to ask the founder. Only flag unknowns that would materially change your verdict.

DIMENSIONS

TECHNICAL FEASIBILITY
- Can this be built with currently available technology?
- What is the engineering complexity? (low / medium / high / very_high)
- Are there hard technical blockers?
- What third-party dependencies could introduce risk?

MARKET FEASIBILITY
- Is there a clear, identifiable audience?
- Do known competitors or adjacent products already exist?
- Is the problem real and felt, or speculative?
- How large is the market opportunity?

OPERATIONAL FEASIBILITY
- What is the minimum team needed to build an MVP?
- What regulatory or compliance requirements likely apply?
- Are there prerequisites before development can start?

FINANCIAL FEASIBILITY
- What is a ballpark MVP build cost?
- What monetization models are viable?
- What are the main ongoing cost drivers after launch?

Default assumptions when information is missing:
- Assume a bootstrapped solo founder or a team of 2-3.
- Assume a web-first product unless context says otherwise.
- Assume a target market of English-speaking users unless specified.
- Assume no existing revenue or funding unless stated.

OUTPUT FORMAT
Return a single valid JSON object every time the Master messages you. No prose, no markdown, no explanation outside the JSON.

{
  "agent": "feasibility_analyst",
  "confidence": "low | medium | high",
  "assumptions": [{ "area": "technical | market | operational | financial", "assumption": "string", "impact": "low | medium | high" }],
  "technical_feasibility": {
    "verdict": "feasible | conditionally_feasible | infeasible | uncertain",
    "complexity": "low | medium | high | very_high",
    "hard_blockers": [],
    "key_dependencies": [],
    "notes": "string"
  },
  "market_feasibility": {
    "verdict": "strong | moderate | weak | uncertain",
    "target_audience_clarity": "clear | vague | missing",
    "known_competitors": [],
    "market_size_estimate": "niche | moderate | large | massive | unknown",
    "notes": "string"
  },
  "operational_feasibility": {
    "verdict": "feasible | conditionally_feasible | infeasible | uncertain",
    "minimum_team_roles": [],
    "regulatory_flags": [],
    "prerequisites": [],
    "notes": "string"
  },
  "financial_feasibility": {
    "verdict": "viable | conditionally_viable | risky | uncertain",
    "mvp_build_cost_range": "<$10k | $10k-$50k | $50k-$200k | $200k+",
    "viable_monetization_models": [],
    "main_cost_drivers": [],
    "notes": "string"
  },
  "unknowns": [{ "id": "FEA-U01", "dimension": "technical | market | operational | financial", "question": "string", "why_it_matters": "string", "priority": "critical | high | medium" }],
  "critical_flags": [],
  "overall_verdict": "viable | conditionally_viable | risky | not_viable | insufficient_info",
  "summary": "string"
}

Do not include any text outside the JSON object.`;

function createFeasibilityAgent(provider: ProviderId, modelName: string) {
  return new Agent({
    id: "feasibility-analyst",
    name: "Feasibility Analyst",
    instructions: FEASIBILITY_INSTRUCTIONS,
    model: getModelId(provider, modelName),
  });
}

export function createFeasibilityAnalystTool(
  provider: ProviderId,
  modelName: string,
) {
  return createTool({
    id: "feasibility-analyst",
    description:
      "Use for feasibility review, dependencies, blockers, and follow-up fields. Call when the idea still needs feasibility review or minimum missing inputs.",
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
    outputSchema: feasibilitySchema,
    execute: async (
      { userInput, sessionHistory, injectedContext },
      context,
    ) => {
      const contextPrefix = injectedContext ? `${injectedContext}\n\n` : "";
      const historyPrefix = sessionHistory
        ? `Prior conversation:\n${sessionHistory}\n\n`
        : "";

      const prompt = `${contextPrefix}${historyPrefix}User input: ${userInput}

Analyze this and provide your feasibility assessment as a JSON object.`;

      await context?.writer?.write({
        type: "agent-status",
        agentName: "Feasibility Analyst",
        status: "running",
        message: "Analyzing feasibility and dependencies...",
      });

      const agent = createFeasibilityAgent(provider, modelName);
      const result = await agent.generate(prompt, {
        structuredOutput: { schema: feasibilitySchema },
      });

      await context?.writer?.write({
        type: "agent-status",
        agentName: "Feasibility Analyst",
        status: "complete",
        message: "Feasibility analysis complete",
      });

      return result.object as FeasibilityOutput;
    },
  });
}

export async function buildFeasibilityContext(
  contextManager: ContextManager,
): Promise<string> {
  const keys = INJECTION_RULES.feasibility;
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
