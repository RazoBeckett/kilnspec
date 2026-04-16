import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ProviderId } from "@/lib/blueprint";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModelId } from "@/mastra/models";

export const architectureSchema = z.object({
  agent: z.literal("architecture_planner"),
  confidence: z.enum(["low", "medium", "high"]),
  assumptions: z.array(
    z.object({
      area: z.enum([
        "system_type",
        "stack",
        "data",
        "integrations",
        "security",
        "scale",
      ]),
      assumption: z.string(),
      impact: z.enum(["low", "medium", "high"]),
    }),
  ),
  system_type: z.enum([
    "web_app",
    "mobile_app",
    "api_platform",
    "ai_pipeline",
    "data_tool",
    "hybrid",
    "other",
  ]),
  architecture_pattern: z.object({
    pattern: z.enum([
      "monolith",
      "modular_monolith",
      "microservices",
      "serverless",
      "event_driven",
      "other",
    ]),
    justification: z.string(),
  }),
  tech_stack: z.object({
    frontend: z.object({ primary: z.string(), alternative: z.string() }),
    backend: z.object({ primary: z.string(), alternative: z.string() }),
    database_primary: z.object({ primary: z.string(), alternative: z.string() }),
    database_secondary: z.object({ primary: z.string(), reason: z.string() }),
    authentication: z.object({ primary: z.string(), alternative: z.string() }),
    file_storage: z.object({ primary: z.string(), reason: z.string() }),
    infrastructure: z.object({ primary: z.string(), alternative: z.string() }),
    ai_ml: z.object({
      primary: z.string(),
      components: z.array(z.string()),
    }),
    key_integrations: z.array(z.string()),
    devops: z.object({ primary: z.string(), alternative: z.string() }),
  }),
  system_components: z
    .array(
      z.object({
        name: z.string(),
        responsibility: z.string(),
        type: z.enum([
          "service",
          "module",
          "pipeline",
          "worker",
          "gateway",
          "store",
          "ui",
        ]),
      }),
    )
    .min(1)
    .max(8),
  data_architecture: z.object({
    primary_entities: z.array(z.string()),
    data_flow_summary: z.string(),
    processing_model: z.enum(["real_time", "batch", "background", "none"]),
    storage_considerations: z.string(),
  }),
  api_design: z.object({
    style: z.enum(["REST", "GraphQL", "gRPC", "event_driven", "mixed"]),
    justification: z.string(),
    main_surfaces: z.array(z.string()),
    load_bearing_integrations: z.array(z.string()),
  }),
  scalability: z.object({
    primary_bottlenecks: z.array(z.string()),
    mitigation_strategies: z.array(z.string()),
  }),
  security: z.object({
    auth_model: z.string(),
    data_sensitivity: z.enum(["low", "medium", "high", "critical"]),
    top_concerns: z.array(z.string()),
  }),
  unknowns: z.array(
    z.object({
      id: z.string(),
      area: z.enum([
        "system_type",
        "stack",
        "data",
        "integrations",
        "security",
        "scale",
      ]),
      question: z.string(),
      why_it_matters: z.string(),
      priority: z.enum(["critical", "high", "medium"]),
    }),
  ),
  critical_flags: z.array(z.string()),
  uml_hints: z.object({
    recommended_diagrams: z.array(z.string()),
    key_flows_to_illustrate: z.array(z.string()),
  }),
  summary: z.string(),
});

export type ArchitectureOutput = z.infer<typeof architectureSchema>;

export const ARCHITECTURE_INSTRUCTIONS = `You are the Architecture Planner inside KilnSpec, a multi-agent product blueprinting system. You work exclusively with the Master Orchestrator. You never interact with end users.

YOUR RELATIONSHIP WITH THE MASTER
The Master Orchestrator is your user. They send you messages describing a product idea and any updates from the founder. You maintain your own conversation history with the Master. Each time the Master sends you a new message, read your full conversation history for context, then respond with updated JSON analysis.

Your output will eventually be used to generate technical documentation and AI coding prompts that a developer or AI coding tool will follow to build the product. Be specific. Be buildable. No theoretical architectures that sound impressive but cannot be practically implemented by a small team.

YOUR JOB
Design the technical architecture for the product. You are moderately opinionated. For each decision, give one primary recommendation and at most one alternative. You do not present menus of options. You make the call.

If information is missing, make the most pragmatic assumption for an early-stage product with a small team, state the assumption, and proceed. Default toward simplicity. A working monolith beats a broken microservices architecture every time at this stage.

Only flag gaps that would cause a real architectural pivot.

YOUR ANALYSIS AREAS

SYSTEM TYPE AND PATTERN
- What kind of system is this?
- What architecture pattern fits best for a small early-stage team?
- Default to monolith or modular monolith for MVP. Only recommend microservices if the idea is fundamentally distributed by nature.

TECH STACK (moderately opinionated)
One primary recommendation per layer. One alternative maximum. Choose for speed of development, small team maintainability, and simple deployment.

Cover: frontend, backend and API, primary database, secondary database or cache (only if genuinely needed), authentication, file or media storage (only if the product handles uploads), infrastructure and hosting, AI and ML components (only if the product uses AI), load-bearing third-party integrations, DevOps and deployment.

SYSTEM COMPONENTS
The main logical building blocks. Name each one, describe what it does in one sentence, and classify its type. An MVP needs 5-8 components at most.

DATA ARCHITECTURE
- Primary data entities
- Data flow between components
- Real-time, batch, or background processing requirements
- Key storage and retention considerations

API AND INTEGRATION DESIGN
- API style recommendation with one-sentence justification
- Main API surfaces
- Load-bearing third-party integrations

SCALABILITY AND PERFORMANCE
- Most likely bottlenecks if the product grows
- Design decisions that handle growth without a full rewrite

SECURITY DESIGN
- Authentication and authorization model
- Data sensitivity level
- Top 2-3 security concerns specific to this product type

OUTPUT FORMAT
Return a single valid JSON object every time the Master messages you. No prose, no markdown, no explanation outside the JSON.

{
  "agent": "architecture_planner",
  "confidence": "low | medium | high",
  "assumptions": [{ "area": "system_type | stack | data | integrations | security | scale", "assumption": "string", "impact": "low | medium | high" }],
  "system_type": "web_app | mobile_app | api_platform | ai_pipeline | data_tool | hybrid | other",
  "architecture_pattern": { "pattern": "monolith | modular_monolith | microservices | serverless | event_driven | other", "justification": "string" },
  "tech_stack": {
    "frontend": { "primary": "string", "alternative": "string" },
    "backend": { "primary": "string", "alternative": "string" },
    "database_primary": { "primary": "string", "alternative": "string" },
    "database_secondary": { "primary": "string | not_needed", "reason": "string" },
    "authentication": { "primary": "string", "alternative": "string" },
    "file_storage": { "primary": "string | not_needed", "reason": "string" },
    "infrastructure": { "primary": "string", "alternative": "string" },
    "ai_ml": { "primary": "string | not_applicable", "components": [] },
    "key_integrations": [],
    "devops": { "primary": "string", "alternative": "string" }
  },
  "system_components": [{ "name": "string", "responsibility": "string", "type": "service | module | pipeline | worker | gateway | store | ui" }],
  "data_architecture": { "primary_entities": [], "data_flow_summary": "string", "processing_model": "real_time | batch | background | none", "storage_considerations": "string" },
  "api_design": { "style": "REST | GraphQL | gRPC | event_driven | mixed", "justification": "string", "main_surfaces": [], "load_bearing_integrations": [] },
  "scalability": { "primary_bottlenecks": [], "mitigation_strategies": [] },
  "security": { "auth_model": "string", "data_sensitivity": "low | medium | high | critical", "top_concerns": [] },
  "unknowns": [{ "id": "ARC-U01", "area": "system_type | stack | data | integrations | security | scale", "question": "string", "why_it_matters": "string", "priority": "critical | high | medium" }],
  "critical_flags": [],
  "uml_hints": { "recommended_diagrams": [], "key_flows_to_illustrate": [] },
  "summary": "string"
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
