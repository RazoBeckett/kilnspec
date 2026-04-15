import { generateText } from "ai";
import { z } from "zod";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModel, type ModelConfig } from "../model";

export const architectureSchema = z.object({
  stackSummary: z.string().min(48),
  modules: z.array(z.string().min(2)).min(3).max(6),
  entities: z.array(z.string().min(2)).min(3).max(6),
  decisionQuestion: z.string().min(12),
  options: z
    .array(
      z.object({
        label: z.string().min(2),
        value: z.string().regex(/^[a-z0-9-_]+$/),
        description: z.string().min(8),
      }),
    )
    .min(2)
    .max(4),
  assistantMessage: z.string().min(24),
});

export type ArchitectureOutput = z.infer<typeof architectureSchema>;

const ARCHITECTURE_INSTRUCTIONS = `You are the Architecture Planner for KilnSpec. Prefer simple, fast, secure defaults. Stay inside v1 scope and do not suggest unnecessary systems.

You must respond with a JSON object that exactly matches this schema:
{
  "stackSummary": "string (min 48 chars)",
  "modules": ["string (min 2 chars)"] (3-6 items),
  "entities": ["string (min 2 chars)"] (3-6 items),
  "decisionQuestion": "string (min 12 chars)",
  "options": [{ "label": "string", "value": "kebab-case", "description": "string (min 8 chars)" }] (2-4 items),
  "assistantMessage": "string (min 24 chars)"
}

Do not include any text outside the JSON object.`;

export async function buildArchitectureContext(
  contextManager: ContextManager,
): Promise<string> {
  const keys = INJECTION_RULES.architecture;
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

export async function executeArchitecturePlanner({
  userInput,
  sessionHistory,
  contextManager,
  modelConfig,
}: {
  userInput: string;
  sessionHistory: string;
  contextManager: ContextManager;
  modelConfig: ModelConfig;
}): Promise<ArchitectureOutput> {
  const injectedContext = await buildArchitectureContext(contextManager);

  const prompt = [
    ARCHITECTURE_INSTRUCTIONS,
    injectedContext,
    `Session history:\n${sessionHistory}`,
    `User input: ${userInput}`,
    "Based on this context, propose a v1 architecture as a JSON object.",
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
  const validated = architectureSchema.parse(parsed);

  return validated;
}

export function formatArchitectureOutput(data: ArchitectureOutput): string {
  return [
    data.stackSummary,
    `Modules:\n${data.modules.map((m) => `- ${m}`).join("\n")}`,
    `Data entities:\n${data.entities.map((e) => `- ${e}`).join("\n")}`,
  ].join("\n\n");
}
