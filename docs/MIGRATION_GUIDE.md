# Mastra to LangGraph + Vercel AI SDK Migration Guide

## Overview

This document outlines the migration from Mastra to a transparent, modular agent architecture using **LangGraph for orchestration** and **Vercel AI SDK for model calls**.

## Architecture Comparison

### Before (Mastra)
```
Mastra Agent Framework
├── Agent abstractions (black box)
├── Workflow orchestration (hidden)
├── Tool execution (wrapped)
└── Model calls via Mastra's system
```

### After (LangGraph + Vercel AI SDK)
```
Explicit Agent Architecture
├── LangGraph StateGraph (orchestration)
│   ├── Nodes (explicit agent logic)
│   ├── Edges (explicit routing)
│   └── State (typed, reducers)
├── Vercel AI SDK (model calls)
│   ├── generateText (structured output)
│   ├── tool() helper (type-safe tools)
│   └── Direct Groq integration
└── Standalone tools (simple functions)
```

## Key Benefits

### 1. **Provider Agnostic with Groq as Primary**
- Direct Groq support via `@ai-sdk/groq`
- No OpenAI-compatibility layer issues
- Easy provider switching via `ModelConfig`

### 2. **Transparent Orchestration**
- LangGraph StateGraph shows exact flow
- Nodes are just async functions
- Edges define routing explicitly
- No hidden abstractions

### 3. **Type Safety**
- Full TypeScript types end-to-end
- Zod schemas for validation
- Vercel AI SDK type inference

### 4. **Modular & Extensible**
- Add specialists: create file in `specialists/`
- Add tools: export from `tools/`
- Modify routing: update `orchestrator.ts` edges

### 5. **Easy Debugging**
- Each node logs independently
- State transitions are explicit
- Tool calls are synchronous and traceable

## Directory Structure

```
src/agents/
├── index.ts                    # Main exports
├── state.ts                    # LangGraph state definition
├── model.ts                    # Groq/OpenAI provider config
├── orchestrator.ts             # LangGraph graph & nodes
├── types/
│   └── index.ts               # Shared types
├── specialists/
│   ├── feasibility-analyst.ts
│   ├── architecture-planner.ts
│   ├── risk-analyst.ts
│   └── execution-planner.ts
└── tools/
    └── file-tools.ts          # Vercel AI SDK tools
```

## Migration Mapping

### Mastra Agent → LangGraph Node

**Before (Mastra):**
```typescript
const agent = new Agent({
  id: "feasibility-analyst",
  name: "Feasibility Analyst",
  instructions: INSTRUCTIONS,
  model: getModelId(provider, modelName),
});

const result = await agent.generate(prompt, {
  structuredOutput: { schema: feasibilitySchema },
});
```

**After (Vercel AI SDK + LangGraph):**
```typescript
import { generateText } from "ai";
import { getModel } from "../model";

const model = getModel({ provider: "groq", modelName: "llama-3.3-70b-versatile" });

const result = await generateText({
  model,
  messages: [{ role: "user", content: prompt }],
  maxSteps: 5,
});

// Manual JSON parsing with validation
const validated = feasibilitySchema.parse(JSON.parse(result.text));
```

### Mastra Tool → Vercel AI SDK Tool

**Before (Mastra):**
```typescript
import { createTool } from "@mastra/core/tools";

export const createSessionFileTool = createTool({
  id: "create-session-file",
  description: "Create a file",
  inputSchema: z.object({ ... }),
  outputSchema: z.object({ ... }),
  execute: async ({ ... }) => { ... },
});
```

**After (Vercel AI SDK):**
```typescript
import { tool } from "ai";

export const createSessionFileTool = tool({
  description: "Create a file",
  parameters: z.object({ ... }),  // Changed from inputSchema
  execute: async ({ ... }) => { ... },
});
```

### Mastra Workflow → LangGraph StateGraph

**Before (Mastra):**
```typescript
// Hidden orchestration, parallel execution inferred
const result = await agent.generate(prompt, {
  tools: [tool1, tool2, tool3],
});
```

**After (LangGraph):**
```typescript
import { StateGraph, START, END } from "@langchain/langgraph";

const graph = new StateGraph(BlueprintState)
  .addNode("planSpecialists", planNode)
  .addNode("executeSpecialists", executeNode)
  .addEdge(START, "planSpecialists")
  .addConditionalEdges("planSpecialists", shouldContinue, ["executeSpecialists", END])
  .addEdge("executeSpecialists", "planSpecialists")
  .compile();

const result = await graph.invoke({ blueprintId, messages, ... });
```

## Usage Examples

### Running the Orchestrator

```typescript
import { runBlueprintOrchestrator } from "@/agents";

const result = await runBlueprintOrchestrator({
  blueprintId: "blueprint-123",
  userInput: "Build a todo app with real-time collaboration",
  provider: "groq",
  modelName: "llama-3.3-70b-versatile",
  seedMessages: [
    { role: "user", content: "Previous message" },
    { role: "assistant", content: "Previous response" },
  ],
});

if (result.ok) {
  console.log("Specialist results:", result.results);
} else {
  console.error("Error:", result.error);
}
```

### Adding a New Specialist

1. **Create specialist file:**

```typescript
// src/agents/specialists/security-analyst.ts
import { generateText } from "ai";
import { z } from "zod";
import { getModel } from "../model";

export const securitySchema = z.object({
  threats: z.array(z.string()),
  recommendations: z.array(z.string()),
});

export async function executeSecurityAnalyst({ userInput, contextManager, modelConfig }) {
  const model = getModel(modelConfig);
  const result = await generateText({
    model,
    messages: [{ role: "user", content: userInput }],
  });
  
  return securitySchema.parse(JSON.parse(result.text));
}
```

2. **Update orchestrator:**

```typescript
// Add to SPECIALIST_CONFIGS in orchestrator.ts
const SPECIALIST_CONFIGS = {
  // ... existing specialists
  security: {
    id: "security",
    agentIndex: 5,
    requires: ["architecture_plan"],
    produces: "security_assessment",
    name: "Security Analyst",
  },
};

// Add case to executeSpecialist switch
case "security": {
  output = await executeSecurityAnalyst({ ... });
  runOutput = formatSecurityOutput(output);
  break;
}
```

3. **Export from index:**

```typescript
export {
  executeSecurityAnalyst,
  formatSecurityOutput,
  type SecurityOutput,
  securitySchema,
} from "./specialists/security-analyst";
```

### Using Tools

```typescript
import { generateText } from "ai";
import { getModel } from "@/agents/model";
import { createSessionFileTool, readSessionFileTool } from "@/agents/tools/file-tools";

const model = getModel({ provider: "groq", modelName: "llama-3.3-70b-versatile" });

const result = await generateText({
  model,
  messages: [{ role: "user", content: "Create a file named test.txt" }],
  tools: {
    createFile: createSessionFileTool,
    readFile: readSessionFileTool,
  },
  maxSteps: 5,
});

console.log("Tool calls:", result.toolCalls);
console.log("Tool results:", result.toolResults);
```

## Environment Variables

```bash
# Required for Groq
GROQ_API_KEY=gsk_...

# Required for OpenAI (fallback)
OPENAI_API_KEY=sk-...
```

## State Management

### LangGraph State (In-Memory)
- Managed by StateGraph during execution
- Uses reducers for state updates
- Persists across nodes in a single invocation

### Context Manager (Persistent via Redis)
- Stores specialist outputs
- Survives across invocations
- Used for context injection

```typescript
import { ContextManager } from "@/lib/context-manager";

const contextManager = new ContextManager(blueprintId);
await contextManager.set("feasibility_analysis", output);
const previous = await contextManager.get("architecture_plan");
```

## Testing

### Test a Single Specialist

```typescript
import { executeFeasibilityAnalyst } from "@/agents";
import { ContextManager } from "@/lib/context-manager";

const contextManager = new ContextManager("test-blueprint");
await contextManager.set("original_idea", "Build a chat app");

const result = await executeFeasibilityAnalyst({
  userInput: "What are the dependencies?",
  sessionHistory: "",
  contextManager,
  modelConfig: { provider: "groq", modelName: "llama-3.3-70b-versatile" },
});

console.log(result);
```

### Test the Full Graph

```typescript
import { blueprintGraph } from "@/agents";
import { HumanMessage } from "@langchain/core/messages";

const result = await blueprintGraph.invoke({
  blueprintId: "test-blueprint",
  messages: [new HumanMessage("Analyze this idea")],
  completedSpecialists: new Set(),
  pendingSpecialists: [],
  currentStep: 0,
  specialistResults: [],
});

console.log("Final state:", result);
```

## Troubleshooting

### Issue: "Module not found @langchain/langgraph"
**Solution:** Run `pnpm install @langchain/core @langchain/langgraph langchain`

### Issue: Groq API key error
**Solution:** Set `GROQ_API_KEY` in `.env.local`

### Issue: JSON parsing fails
**Solution:** Models sometimes return markdown. The specialists strip ```json blocks automatically.

### Issue: State not persisting across invocations
**Solution:** Use ContextManager for persistence. LangGraph state is per-invocation only.

## Performance Considerations

### Parallel Execution
Specialists run in parallel when dependencies are satisfied:

```typescript
const parallelResults = await Promise.all(
  pendingSpecialists.map((id) => executeSpecialist(id, ...))
);
```

### Groq Speed
Groq's inference is significantly faster than OpenAI:
- Llama 3.3 70B: ~300-500 tokens/sec
- GPT-4: ~40-80 tokens/sec

### Context Window
- Groq Llama 3.3: 128K tokens
- Use ContextManager's `shouldSummarize()` for long sessions

## Next Steps

1. **Remove Mastra dependencies:**
   ```bash
   pnpm remove @mastra/core
   ```

2. **Update API routes:**
   Replace Mastra calls with new agent system:
   ```typescript
   import { runBlueprintOrchestrator } from "@/agents";
   ```

3. **Update types:**
   Import from `@/agents` instead of `@/mastra`

4. **Test incrementally:**
   - Test specialists individually
   - Test orchestrator with mock data
   - Test full end-to-end flow

## Support

For questions or issues:
- Check LangGraph docs: https://docs.langchain.com/oss/javascript/langgraph/quickstart
- Check Vercel AI SDK docs: https://sdk.vercel.ai/docs/ai-sdk-core/overview
- Review agent source: `src/agents/`
