import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ProviderId } from "@/lib/blueprint";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModelId } from "@/mastra/models";

export const feasibilitySchema = z.object({
  rating: z.enum(["simple", "moderate", "complex"]),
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

export type FeasibilityOutput = z.infer<typeof feasibilitySchema>;

const FEASIBILITY_INSTRUCTIONS = `You are the Feasibility Analyst for KilnSpec. Be direct and specific. Ask only for the minimum missing information needed to move the blueprint forward.

You must respond with a JSON object that exactly matches this schema:
{
  "rating": "simple" | "moderate" | "complex",
  "summary": "string (min 48 chars)",
  "dependencies": ["string (min 2 chars)"] (2-6 items),
  "blockers": ["string (min 2 chars)"] (0-4 items),
  "followUpQuestion": "string (min 12 chars)",
  "followUpFields": [{ "id": "kebab-case", "label": "string", "placeholder": "string" }] (2-3 items),
  "assistantMessage": "string (min 24 chars)"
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
