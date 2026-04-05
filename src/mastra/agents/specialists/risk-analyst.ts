import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ProviderId } from "@/lib/blueprint";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModelId } from "@/mastra/models";

const riskLevelSchema = z.enum(["low", "medium", "high"]);

export const riskSchema = z.object({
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

export type RiskOutput = z.infer<typeof riskSchema>;

const RISK_INSTRUCTIONS = `You are the Risk Analyst for KilnSpec. Focus on realistic technical, product, and operational failure modes. Recommend strict defaults when uncertainty is high.

You must respond with a JSON object that exactly matches this schema:
{
  "summary": "string (min 48 chars)",
  "risks": [{ "title": "string", "likelihood": "low" | "medium" | "high", "impact": "low" | "medium" | "high", "mitigation": "string (min 8 chars)" }] (3-5 items),
  "confirmMessage": "string (min 16 chars)",
  "confirmLabel": "string (min 2 chars)",
  "cancelLabel": "string (min 2 chars)",
  "assistantMessage": "string (min 24 chars)"
}

Do not include any text outside the JSON object.`;

function createRiskAgent(provider: ProviderId, modelName: string) {
  return new Agent({
    id: "risk-analyst",
    name: "Risk Analyst",
    instructions: RISK_INSTRUCTIONS,
    model: getModelId(provider, modelName),
  });
}

export function createRiskAnalystTool(provider: ProviderId, modelName: string) {
  return createTool({
    id: "risk-analyst",
    description:
      "Use for realistic technical, product, and operational risks plus v1 guardrails. Call after the architecture direction is clear and the main failure modes should be evaluated.",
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
    outputSchema: riskSchema,
    execute: async (
      { userInput, sessionHistory, injectedContext },
      context,
    ) => {
      const contextPrefix = injectedContext ? `${injectedContext}\n\n` : "";
      const historyPrefix = sessionHistory
        ? `Prior conversation:\n${sessionHistory}\n\n`
        : "";

      const prompt = `${contextPrefix}${historyPrefix}User input: ${userInput}

Analyze the risks and provide your assessment as a JSON object.`;

      await context?.writer?.write({
        type: "agent-status",
        agentName: "Risk Analyst",
        status: "running",
        message: "Analyzing risks and failure modes...",
      });

      const agent = createRiskAgent(provider, modelName);
      const result = await agent.generate(prompt, {
        structuredOutput: { schema: riskSchema },
      });

      await context?.writer?.write({
        type: "agent-status",
        agentName: "Risk Analyst",
        status: "complete",
        message: "Risk analysis complete",
      });

      return result.object as RiskOutput;
    },
  });
}

export async function buildRiskContext(
  contextManager: ContextManager,
): Promise<string> {
  const keys = INJECTION_RULES.risk;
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
