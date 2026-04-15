import { generateText } from "ai";
import { z } from "zod";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModel, type ModelConfig } from "../model";

export const executionSchema = z.object({
  summary: z.string().min(48),
  phases: z
    .array(
      z.object({
        name: z.string().min(2),
        goal: z.string().min(8),
        duration: z.string().min(2),
      }),
    )
    .min(3)
    .max(6),
  mvpDefinition: z.string().min(24),
  launchChecklist: z.array(z.string().min(2)).min(3).max(8),
  confirmMessage: z.string().min(12),
  confirmLabel: z.string().min(2),
  cancelLabel: z.string().min(2),
  assistantMessage: z.string().min(24),
});

export type ExecutionOutput = z.infer<typeof executionSchema>;

const EXECUTION_INSTRUCTIONS = `You are the Execution Planner for KilnSpec. Break down the project into realistic, actionable phases with clear deliverables and timelines.

You must respond with a JSON object that exactly matches this schema:
{
  "summary": "string (min 48 chars)",
  "phases": [{ "name": "string", "goal": "string (min 8 chars)", "duration": "string" }] (3-6 items),
  "mvpDefinition": "string (min 24 chars)",
  "launchChecklist": ["string (min 2 chars)"] (3-8 items),
  "confirmMessage": "string (min 12 chars)",
  "confirmLabel": "string (min 2 chars)",
  "cancelLabel": "string (min 2 chars)",
  "assistantMessage": "string (min 24 chars)"
}

Do not include any text outside the JSON object.`;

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

export async function executeExecutionPlanner({
  userInput,
  sessionHistory,
  contextManager,
  modelConfig,
}: {
  userInput: string;
  sessionHistory: string;
  contextManager: ContextManager;
  modelConfig: ModelConfig;
}): Promise<ExecutionOutput> {
  const injectedContext = await buildExecutionContext(contextManager);

  const prompt = [
    EXECUTION_INSTRUCTIONS,
    injectedContext,
    `Session history:\n${sessionHistory}`,
    `User input: ${userInput}`,
    "Analyze this and provide your execution roadmap as a JSON object.",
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
  const validated = executionSchema.parse(parsed);

  return validated;
}

export function formatExecutionOutput(data: ExecutionOutput): string {
  return [
    data.summary,
    "Phases:",
    data.phases.map((p) => `- ${p.name} (${p.duration}): ${p.goal}`).join("\n"),
    `MVP: ${data.mvpDefinition}`,
    `Launch checklist:\n${data.launchChecklist.map((c) => `- ${c}`).join("\n")}`,
  ].join("\n\n");
}
