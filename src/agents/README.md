# KilnSpec Agent System

**Built with LangGraph + Vercel AI SDK**

A transparent, modular multi-agent system for blueprint generation using LangGraph for orchestration and Vercel AI SDK for model calls with primary Groq support.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   User Request                          │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│              LangGraph Orchestrator                      │
│  ┌──────────────────────────────────────────────────┐  │
│  │  StateGraph (Explicit Node & Edge Routing)      │  │
│  └──────────────────────────────────────────────────┘  │
└────────────┬────────────────────────────────────────────┘
             │
             ▼
┌────────────────────────────────────────────────────────┐
│           Specialist Agents (Parallel)                 │
├────────────┬────────────┬──────────┬───────────────────┤
│ Feasibility│Architecture│   Risk   │   Execution       │
│  Analyst   │  Planner   │ Analyst  │   Planner         │
└────────────┴────────────┴──────────┴───────────────────┘
             │                │                │
             ▼                ▼                ▼
┌────────────────────────────────────────────────────────┐
│             Vercel AI SDK + Groq                       │
│  ┌──────────────────────────────────────────────────┐ │
│  │   generateText() with structured outputs         │ │
│  └──────────────────────────────────────────────────┘ │
└────────────┬───────────────────────────────────────────┘
             │
             ▼
┌────────────────────────────────────────────────────────┐
│         Context Manager (Redis/Valkey)                 │
│  Persistent state across invocations                  │
└────────────────────────────────────────────────────────┘
```

## Features

### ✅ Provider Agnostic with Groq Primary
- Direct Groq support via `@ai-sdk/groq`
- No OpenAI-compatibility layer issues
- Fallback to OpenAI when needed
- 3-5x faster inference with Groq

### ✅ Transparent Orchestration
- LangGraph StateGraph with explicit nodes and edges
- No black box abstractions
- Easy to debug and visualize
- Clear state transitions

### ✅ Type-Safe Tools
- Vercel AI SDK `tool()` helper
- Zod schemas for validation
- Full TypeScript inference
- Runtime type checking

### ✅ Modular Architecture
- Add specialists by creating a file
- Tools are standalone functions
- Shared state via LangGraph reducers
- Independent testing

### ✅ Fast Iteration
- Hot reload compatible
- No compilation step for changes
- Direct model calls
- Minimal abstraction overhead

## Quick Start

### 1. Environment Setup

```bash
# Required
GROQ_API_KEY=gsk_your_groq_api_key_here

# Optional (fallback)
OPENAI_API_KEY=sk_your_openai_api_key_here
```

### 2. Run the Orchestrator

```typescript
import { runBlueprintOrchestrator } from "@/agents";

const result = await runBlueprintOrchestrator({
  blueprintId: "blueprint-123",
  userInput: "Build a real-time chat app with WebSockets",
  provider: "groq",
  modelName: "llama-3.3-70b-versatile",
  seedMessages: [],
});

if (result.ok) {
  console.log("Results:", result.results);
  // Access specialist outputs, formatted messages, etc.
} else {
  console.error("Error:", result.error);
}
```

### 3. Generate a PRD

```typescript
import { generatePRD } from "@/agents";

const result = await generatePRD({
  blueprintId: "blueprint-123",
  messages: conversationHistory,
  modelConfig: {
    provider: "groq",
    modelName: "llama-3.3-70b-versatile",
  },
});

if (result.ok) {
  console.log("PRD Markdown:", result.content);
}
```

## Project Structure

```
src/agents/
├── index.ts                          # Main exports
├── state.ts                          # LangGraph state definition
├── model.ts                          # Provider configuration
├── orchestrator.ts                   # LangGraph graph + routing
├── prd-generator.ts                  # PRD generation agent
├── compat.ts                         # Backward compatibility layer
├── types/
│   └── index.ts                     # Shared TypeScript types
├── specialists/
│   ├── feasibility-analyst.ts       # Complexity & dependencies
│   ├── architecture-planner.ts      # System design
│   ├── risk-analyst.ts              # Risk identification
│   └── execution-planner.ts         # Roadmap & phases
└── tools/
    └── file-tools.ts                # Session file operations
```

## Specialists

Each specialist:
1. **Receives** user input + session history + context from prior specialists
2. **Analyzes** using LLM with structured output (Zod schema)
3. **Returns** typed output + formatted message
4. **Saves** output to Context Manager for next specialist

### Dependency Graph

```
original_idea (user input)
    │
    ├──> Feasibility Analyst
    │       └──> feasibility_analysis
    │               │
    │               ├──> Architecture Planner
    │               │       └──> architecture_plan
    │               │               │
    │               │               ├──> Risk Analyst
    │               │               │       └──> risk_assessment
    │               │               │               │
    │               │               │               └──> Execution Planner
    │               │               │                       └──> execution_roadmap
    │               │               │
    │               │               └──> (all feed into PRD Generator)
```

## State Management

### LangGraph State (Ephemeral)
- Lives during single graph invocation
- Uses reducers for updates
- Tracks completed specialists
- Accumulates results

### Context Manager (Persistent)
- Redis/Valkey backed
- Survives across invocations
- Stores specialist outputs
- Provides context injection

## Adding a New Specialist

### 1. Create Specialist File

```typescript
// src/agents/specialists/security-analyst.ts
import { generateText } from "ai";
import { z } from "zod";
import { getModel, type ModelConfig } from "../model";

export const securitySchema = z.object({
  threats: z.array(z.string()).min(1),
  mitigations: z.array(z.string()).min(1),
  complianceRequirements: z.array(z.string()),
});

export type SecurityOutput = z.infer<typeof securitySchema>;

const SECURITY_INSTRUCTIONS = `You are a Security Analyst...`;

export async function executeSecurityAnalyst({
  userInput,
  sessionHistory,
  contextManager,
  modelConfig,
}: {
  userInput: string;
  sessionHistory: string;
  contextManager: ContextManager;
  modelConfig: ModelConfig;
}): Promise<SecurityOutput> {
  const model = getModel(modelConfig);
  
  const result = await generateText({
    model,
    messages: [{ role: "user", content: `${SECURITY_INSTRUCTIONS}\n\n${userInput}` }],
    maxSteps: 5,
  });
  
  return securitySchema.parse(JSON.parse(result.text));
}

export function formatSecurityOutput(data: SecurityOutput): string {
  return `Threats:\n${data.threats.map(t => `- ${t}`).join("\n")}`;
}
```

### 2. Update Orchestrator

```typescript
// src/agents/orchestrator.ts

// Add to SPECIALIST_CONFIGS
const SPECIALIST_CONFIGS = {
  // ... existing
  security: {
    id: "security",
    agentIndex: 5,
    requires: ["architecture_plan"],
    produces: "security_assessment",
    name: "Security Analyst",
  },
};

// Add to executeSpecialist switch
case "security": {
  output = await executeSecurityAnalyst({ ... });
  runOutput = formatSecurityOutput(output);
  break;
}
```

### 3. Export from Index

```typescript
// src/agents/index.ts
export {
  executeSecurityAnalyst,
  formatSecurityOutput,
  type SecurityOutput,
} from "./specialists/security-analyst";
```

## Tools

Tools use Vercel AI SDK's `tool()` helper for type safety.

### Creating a Tool

```typescript
import { tool } from "ai";
import { z } from "zod";

export const weatherTool = tool({
  description: "Get weather for a location",
  parameters: z.object({
    location: z.string(),
    units: z.enum(["celsius", "fahrenheit"]).default("celsius"),
  }),
  execute: async ({ location, units }) => {
    // Your implementation
    return {
      temperature: 72,
      conditions: "sunny",
      location,
    };
  },
});
```

### Using Tools

```typescript
import { generateText } from "ai";
import { getModel } from "@/agents/model";
import { weatherTool } from "@/agents/tools/weather";

const model = getModel({ provider: "groq", modelName: "llama-3.3-70b-versatile" });

const result = await generateText({
  model,
  messages: [{ role: "user", content: "What's the weather in SF?" }],
  tools: { weather: weatherTool },
  maxSteps: 5,
});

console.log("Tool results:", result.toolResults);
```

## Testing

### Test a Specialist

```typescript
import { test } from "bun:test";
import { executeFeasibilityAnalyst } from "@/agents";
import { ContextManager } from "@/lib/context-manager";

test("feasibility analyst returns valid output", async () => {
  const contextManager = new ContextManager("test-blueprint");
  await contextManager.set("original_idea", "Build a chat app");
  
  const result = await executeFeasibilityAnalyst({
    userInput: "What dependencies do we need?",
    sessionHistory: "",
    contextManager,
    modelConfig: { provider: "groq", modelName: "llama-3.3-70b-versatile" },
  });
  
  expect(result.rating).toBeDefined();
  expect(result.dependencies.length).toBeGreaterThan(0);
});
```

### Test the Orchestrator

```typescript
import { test } from "bun:test";
import { runBlueprintOrchestrator } from "@/agents";

test("orchestrator runs specialists", async () => {
  const result = await runBlueprintOrchestrator({
    blueprintId: "test-123",
    userInput: "Build a todo app",
    provider: "groq",
    modelName: "llama-3.3-70b-versatile",
    seedMessages: [],
  });
  
  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.results.length).toBeGreaterThan(0);
  }
});
```

## Performance

### Groq vs OpenAI

| Model | Provider | Tokens/sec | Latency (p50) |
|-------|----------|------------|---------------|
| Llama 3.3 70B | Groq | 300-500 | ~200ms |
| GPT-4 Turbo | OpenAI | 40-80 | ~800ms |
| GPT-4o | OpenAI | 80-120 | ~500ms |

### Optimization Tips

1. **Use Groq for speed**
   ```typescript
   modelConfig: { provider: "groq", modelName: "llama-3.3-70b-versatile" }
   ```

2. **Parallel specialist execution**
   - Automatically handled by orchestrator
   - Specialists run in parallel when dependencies met

3. **Context compression**
   ```typescript
   if (contextManager.shouldSummarize(128000)) {
     // Trigger summarization
   }
   ```

## Debugging

### Enable Logging

```typescript
// Add logging to specialists
export async function executeFeasibilityAnalyst(...) {
  console.log("[Feasibility] Starting analysis");
  const result = await generateText(...);
  console.log("[Feasibility] Result:", result);
  return validated;
}
```

### Inspect State

```typescript
const result = await blueprintGraph.invoke({ ... });
console.log("Final state:", JSON.stringify(result, null, 2));
console.log("Completed specialists:", Array.from(result.completedSpecialists));
console.log("Specialist results:", result.specialistResults);
```

### Tool Call Debugging

```typescript
const result = await generateText({
  model,
  tools: { myTool },
  messages: [...],
  experimental_onToolCallStart({ toolName, input }) {
    console.log(`Calling ${toolName} with:`, input);
  },
  experimental_onToolCallFinish({ toolName, output, error }) {
    console.log(`${toolName} finished:`, output || error);
  },
});
```

## Compatibility Layer

The `compat.ts` module provides a drop-in replacement for old Mastra functions:

```typescript
// Old (Mastra)
import { runBlueprintOrchestrator } from "@/mastra";

// New (same API, new implementation)
import { runBlueprintOrchestrator } from "@/agents/compat";

// Works identically
const result = await runBlueprintOrchestrator({ ... });
```

This allows gradual migration without breaking existing code.

## Migration from Mastra

See [MIGRATION_GUIDE.md](../docs/MIGRATION_GUIDE.md) for detailed migration instructions.

## Resources

- **LangGraph Docs**: https://docs.langchain.com/oss/javascript/langgraph/quickstart
- **Vercel AI SDK**: https://sdk.vercel.ai/docs/ai-sdk-core/overview
- **Groq Docs**: https://console.groq.com/docs/ai-sdk/
- **Example Project**: [This codebase]

## License

Same as parent project
