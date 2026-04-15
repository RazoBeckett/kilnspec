import { generateText } from "ai";
import { z } from "zod";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModel, type ModelConfig } from "../model";

export const riskSchema = z.object({
  summary: z.string().min(48),
  risks: z
    .array(
      z.object({
        title: z.string().min(2),
        likelihood: z.enum(["low", "medium", "high"]),
        impact: z.enum(["low", "medium", "high"]),
        mitigation: z.string().min(8),
      }),
    )
    .min(3)
    .max(6),
  confirmMessage: z.string().min(12),
  confirmLabel: z.string().min(2),
  cancelLabel: z.string().min(2),
  assistantMessage: z.string().min(24),
});

export type RiskOutput = z.infer<typeof riskSchema>;

const RISK_INSTRUCTIONS = `You are the Risk Analyst for KilnSpec. Identify real, concrete risks and mitigation strategies. Focus on technical, timeline, and resource risks.

You must respond with a JSON object that exactly matches this schema:
{
  "summary": "string (min 48 chars)",
  "risks": [{ "title": "string", "likelihood": "low" | "medium" | "high", "impact": "low" | "medium" | "high", "mitigation": "string (min 8 chars)" }] (3-6 items),
  "confirmMessage": "string (min 12 chars)",
  "confirmLabel": "string (min 2 chars)",
  "cancelLabel": "string (min 2 chars)",
  "assistantMessage": "string (min 24 chars)"
}

Do not include any text outside the JSON object.`;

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

export async function executeRiskAnalyst({
  userInput,
  sessionHistory,
  contextManager,
  modelConfig,
}: {
  userInput: string;
  sessionHistory: string;
  contextManager: ContextManager;
  modelConfig: ModelConfig;
}): Promise<RiskOutput> {
  const injectedContext = await buildRiskContext(contextManager);

  const prompt = [
    RISK_INSTRUCTIONS,
    injectedContext,
    `Session history:\n${sessionHistory}`,
    `User input: ${userInput}`,
    "Analyze this and provide your risk assessment as a JSON object.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const model = getModel(modelConfig);

  const result = await generateText({
    model,
    messages: [{ role: "user", content: prompt }],
    maxSteps: 5,
  });

  const text = result.text.trim();
  let jsonText = text;

  if (text.startsWith("```json")) {
    jsonText = text.replace(/^```json\s*/, "").replace(/```\s*$/, "");
  } else if (text.startsWith("```")) {
    jsonText = text.replace(/^```\s*/, "").replace(/```\s*$/, "");
  }

  const parsed = JSON.parse(jsonText);
  const validated = riskSchema.parse(parsed);

  return validated;
}

function formatRiskLine(risk: RiskOutput["risks"][number]): string {
  return `- ${risk.title} | likelihood: ${risk.likelihood} | impact: ${risk.impact} | mitigation: ${risk.mitigation}`;
}

export function formatRiskOutput(data: RiskOutput): string {
  return [
    data.summary,
    "Top risks:",
    data.risks.map((r) => formatRiskLine(r)).join("\n"),
  ].join("\n\n");
}
