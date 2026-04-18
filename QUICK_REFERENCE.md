# 🚀 Quick Reference: New Agent System

## Import Paths

```typescript
// ✅ NEW: Direct agent system (recommended for new code)
import { runBlueprintOrchestrator } from "@/agents";

// ✅ COMPAT: Backward compatible (for existing code)
import { runBlueprintOrchestrator } from "@/agents/compat";

// ❌ OLD: Don't use anymore
import { runBlueprintOrchestrator } from "@/mastra";
```

## Basic Usage

### Run Orchestrator

```typescript
import { runBlueprintOrchestrator } from "@/agents";

const result = await runBlueprintOrchestrator({
  blueprintId: "blueprint-123",
  userInput: "Build a chat app",
  provider: "groq",  // or "openai"
  modelName: "llama-3.3-70b-versatile",
  seedMessages: [],
});

if (result.ok) {
  console.log(result.results);
} else {
  console.error(result.error);
}
```

### Generate PRD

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
```

## Available Models

### Groq (Recommended)
- `llama-3.3-70b-versatile` - Best overall
- `llama-3.2-90b-text-preview` - Largest model
- `llama-3.1-70b-versatile` - Balanced
- `mixtral-8x7b-32768` - Fast and good

### OpenAI (Fallback)
- `gpt-4o` - Latest GPT-4
- `gpt-4-turbo` - Fast GPT-4
- `gpt-4` - Original GPT-4

## Environment Variables

```bash
# .env.local
GROQ_API_KEY=gsk_...         # Required for Groq
OPENAI_API_KEY=sk_...        # Optional fallback
```

## Specialist Outputs

### Feasibility Analyst
```typescript
{
  rating: "simple" | "moderate" | "complex",
  summary: string,
  dependencies: string[],
  blockers: string[],
  followUpQuestion: string,
  followUpFields: Array<{
    id: string,
    label: string,
    placeholder: string
  }>
}
```

### Architecture Planner
```typescript
{
  stackSummary: string,
  modules: string[],
  entities: string[],
  decisionQuestion: string,
  options: Array<{
    label: string,
    value: string,
    description: string
  }>
}
```

### Risk Analyst
```typescript
{
  summary: string,
  risks: Array<{
    title: string,
    likelihood: "low" | "medium" | "high",
    impact: "low" | "medium" | "high",
    mitigation: string
  }>,
  confirmMessage: string,
  confirmLabel: string,
  cancelLabel: string
}
```

### Execution Planner
```typescript
{
  summary: string,
  phases: Array<{
    name: string,
    goal: string,
    duration: string
  }>,
  mvpDefinition: string,
  launchChecklist: string[],
  confirmMessage: string,
  confirmLabel: string,
  cancelLabel: string
}
```

## Adding a New Specialist

1. **Create file**: `src/agents/specialists/my-analyst.ts`
2. **Define schema**: `export const mySchema = z.object({ ... })`
3. **Create executor**: `export async function executeMyAnalyst(...)`
4. **Update orchestrator**: Add to `SPECIALIST_CONFIGS` and `executeSpecialist`
5. **Export**: Add to `src/agents/index.ts`

## Creating a Tool

```typescript
import { tool } from "ai";
import { z } from "zod";

export const myTool = tool({
  description: "What this tool does",
  parameters: z.object({
    input: z.string(),
  }),
  execute: async ({ input }) => {
    // Your logic here
    return { result: input };
  },
});
```

## Testing

```typescript
// Test a specialist
import { executeFeasibilityAnalyst } from "@/agents";
import { ContextManager } from "@/lib/context-manager";

const cm = new ContextManager("test-id");
await cm.set("original_idea", "Build X");

const result = await executeFeasibilityAnalyst({
  userInput: "Question?",
  sessionHistory: "",
  contextManager: cm,
  modelConfig: { provider: "groq", modelName: "llama-3.3-70b-versatile" },
});
```

## Debugging

### Enable Logging
```typescript
console.log("[Specialist] Starting...");
const result = await generateText(...);
console.log("[Specialist] Result:", result);
```

### Inspect State
```typescript
const result = await blueprintGraph.invoke({ ... });
console.log("State:", JSON.stringify(result, null, 2));
```

### Tool Call Logging
```typescript
const result = await generateText({
  model,
  tools: { myTool },
  experimental_onToolCallStart({ toolName, input }) {
    console.log(`[${toolName}] Input:`, input);
  },
  experimental_onToolCallFinish({ toolName, output }) {
    console.log(`[${toolName}] Output:`, output);
  },
});
```

## Common Patterns

### Sequential Specialists
```typescript
// Handled automatically by orchestrator based on dependencies
const SPECIALIST_CONFIGS = {
  feasibility: {
    requires: ["original_idea"],
    produces: "feasibility_analysis",
  },
  architecture: {
    requires: ["original_idea", "feasibility_analysis"],
    produces: "architecture_plan",
  },
};
```

### Parallel Execution
```typescript
// Specialists with same dependencies run in parallel
const results = await Promise.all(
  specialists.map(id => executeSpecialist(id, ...))
);
```

### Context Management
```typescript
import { ContextManager } from "@/lib/context-manager";

const cm = new ContextManager(blueprintId);

// Set
await cm.set("key", "value");

// Get
const value = await cm.get("key");

// Get multiple
const data = await cm.getMultiple(["key1", "key2"]);

// Get all
await cm.getAll();

// Clear
await cm.clear();
```

## Performance Tips

1. **Use Groq for speed**: 3-5x faster than OpenAI
2. **Parallel specialists**: Happens automatically
3. **Cache context**: ContextManager handles this
4. **Compress long contexts**: Use `shouldSummarize()`

## File Structure

```
src/agents/
├── index.ts              # Main exports
├── state.ts              # LangGraph state
├── model.ts              # Provider config
├── orchestrator.ts       # Graph definition
├── prd-generator.ts      # PRD logic
├── compat.ts             # Backward compat
├── types/
│   └── index.ts         # Types
├── specialists/
│   ├── feasibility-analyst.ts
│   ├── architecture-planner.ts
│   ├── risk-analyst.ts
│   └── execution-planner.ts
└── tools/
    └── file-tools.ts    # Tools
```

## Cleanup

When ready to remove old Mastra code:

```bash
./scripts/cleanup-mastra.sh
```

## Documentation

- `docs/MIGRATION_GUIDE.md` - Full migration guide
- `docs/MIGRATION_SUMMARY.md` - High-level overview
- `src/agents/README.md` - Agent system docs
- `MIGRATION_COMPLETE.md` - This migration summary

## Support

- LangGraph: https://docs.langchain.com/oss/javascript/langgraph/
- Vercel AI SDK: https://sdk.vercel.ai/docs/
- Groq: https://console.groq.com/docs/

---

**Pro Tip**: Start with the compatibility layer (`@/agents/compat`) to ensure everything works, then migrate to direct usage (`@/agents`) for new code.
