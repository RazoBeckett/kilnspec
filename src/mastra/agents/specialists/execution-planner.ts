import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ProviderId } from "@/lib/blueprint";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModelId } from "@/mastra/models";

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
    .max(4),
  mvpDefinition: z.string().min(12),
  launchChecklist: z.array(z.string().min(4)).min(3).max(6),
  confirmMessage: z.string().min(16),
  confirmLabel: z.string().min(2),
  cancelLabel: z.string().min(2),
  assistantMessage: z.string().min(24),
});

export type ExecutionOutput = z.infer<typeof executionSchema>;

const EXECUTION_INSTRUCTIONS = `You are the Execution Planner for KilnSpec. Produce a realistic phased roadmap, keep scope tight, and prepare the user for final PRD generation.

You must respond with a JSON object that exactly matches this schema:
{
  "summary": "string (min 48 chars)",
  "phases": [{ "name": "string", "goal": "string (min 8 chars)", "duration": "string" }] (3-4 items),
  "mvpDefinition": "string (min 12 chars)",
  "launchChecklist": ["string (min 4 chars)"] (3-6 items),
  "confirmMessage": "string (min 16 chars)",
  "confirmLabel": "string (min 2 chars)",
  "cancelLabel": "string (min 2 chars)",
  "assistantMessage": "string (min 24 chars)"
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
