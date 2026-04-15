import { generateText } from "ai";
import { z } from "zod";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModel, type ModelConfig } from "../model";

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

export async function executeFeasibilityAnalyst({
  userInput,
  sessionHistory,
  contextManager,
  modelConfig,
}: {
  userInput: string;
  sessionHistory: string;
  contextManager: ContextManager;
  modelConfig: ModelConfig;
}): Promise<FeasibilityOutput> {
  const injectedContext = await buildFeasibilityContext(contextManager);

  const prompt = [
    FEASIBILITY_INSTRUCTIONS,
    injectedContext,
    `Session history:\n${sessionHistory}`,
    `User input: ${userInput}`,
    "Analyze this and provide your feasibility assessment as a JSON object.",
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
  const validated = feasibilitySchema.parse(parsed);

  return validated;
}

export function formatFeasibilityOutput(data: FeasibilityOutput): string {
  return [
    `Complexity: ${data.rating}`,
    data.summary,
    `Dependencies:\n${data.dependencies.map((d) => `- ${d}`).join("\n")}`,
    `Blockers:\n${data.blockers.length > 0 ? data.blockers.map((b) => `- ${b}`).join("\n") : "- No hard blockers identified at this stage."}`,
  ].join("\n\n");
}
