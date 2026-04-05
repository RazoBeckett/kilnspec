import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ProviderId } from "@/lib/blueprint";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModelId } from "@/mastra/models";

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

function createArchitectureAgent(provider: ProviderId, modelName: string) {
  return new Agent({
    id: "architecture-planner",
    name: "Architecture Planner",
    instructions: ARCHITECTURE_INSTRUCTIONS,
    model: getModelId(provider, modelName),
  });
}

export function createArchitecturePlannerTool(
  provider: ProviderId,
  modelName: string,
) {
  return createTool({
    id: "architecture-planner",
    description:
      "Use for v1 architecture, modules, entities, and the main unresolved decision. Call after feasibility is complete and the user has supplied enough input for a v1 architecture proposal.",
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
    outputSchema: architectureSchema,
    execute: async (
      { userInput, sessionHistory, injectedContext },
      context,
    ) => {
      const contextPrefix = injectedContext ? `${injectedContext}\n\n` : "";
      const historyPrefix = sessionHistory
        ? `Prior conversation:\n${sessionHistory}\n\n`
        : "";

      const prompt = `${contextPrefix}${historyPrefix}User input: ${userInput}

Based on this context, propose a v1 architecture as a JSON object.`;

      await context?.writer?.write({
        type: "agent-status",
        agentName: "Architecture Planner",
        status: "running",
        message: "Planning v1 architecture...",
      });

      const agent = createArchitectureAgent(provider, modelName);
      const result = await agent.generate(prompt, {
        structuredOutput: { schema: architectureSchema },
      });

      await context?.writer?.write({
        type: "agent-status",
        agentName: "Architecture Planner",
        status: "complete",
        message: "Architecture planning complete",
      });

      return result.object as ArchitectureOutput;
    },
  });
}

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
