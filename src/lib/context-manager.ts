import { z } from "zod";
import {
  clearStateNamespace,
  getStateEntries,
  getStateEntry,
  setStateEntry,
} from "@/lib/blueprint-state-store";

export const contextKeys = [
  "original_idea",
  "clarified_requirements",
  "feasibility_analysis",
  "architecture_plan",
  "risk_assessment",
  "execution_roadmap",
  "prd_content",
  "uml_specs",
  "tech_docs",
  "agent_prompts",
] as const;

export type ContextKey = (typeof contextKeys)[number];

export const agentContextSchema = z.object({
  feasibility: z.object({
    rating: z.string(),
    summary: z.string(),
    dependencies: z.array(z.string()),
    blockers: z.array(z.string()),
    followUpQuestion: z.string(),
    followUpFields: z
      .array(
        z.object({
          id: z.string(),
          label: z.string(),
          placeholder: z.string(),
        }),
      )
      .optional(),
  }),
  architecture: z.object({
    stackSummary: z.string(),
    modules: z.array(z.string()),
    entities: z.array(z.string()),
    decisionQuestion: z.string(),
    options: z
      .array(
        z.object({
          label: z.string(),
          value: z.string(),
          description: z.string(),
        }),
      )
      .optional(),
  }),
  risk: z.object({
    summary: z.string(),
    risks: z.array(
      z.object({
        title: z.string(),
        likelihood: z.string(),
        impact: z.string(),
        mitigation: z.string(),
      }),
    ),
  }),
  execution: z.object({
    summary: z.string(),
    phases: z.array(
      z.object({
        name: z.string(),
        goal: z.string(),
        duration: z.string(),
      }),
    ),
    mvpDefinition: z.string(),
    launchChecklist: z.array(z.string()),
  }),
});

export type AgentContext = z.infer<typeof agentContextSchema>;

export type AgentIndex = 1 | 2 | 3 | 4;

export const INJECTION_RULES: Record<
  | "feasibility"
  | "architecture"
  | "risk"
  | "execution"
  | "prd"
  | "uml"
  | "docs"
  | "prompt",
  ContextKey[]
> = {
  feasibility: ["original_idea"],
  architecture: [
    "original_idea",
    "clarified_requirements",
    "feasibility_analysis",
  ],
  risk: ["original_idea", "feasibility_analysis", "architecture_plan"],
  execution: [
    "original_idea",
    "feasibility_analysis",
    "architecture_plan",
    "risk_assessment",
  ],
  prd: contextKeys.filter((key): key is ContextKey => key !== "agent_prompts"),
  uml: ["architecture_plan", "execution_roadmap", "clarified_requirements"],
  docs: ["prd_content", "architecture_plan", "execution_roadmap"],
  prompt: [...contextKeys],
};

const TOKEN_ESTIMATE_CHARS = 4;
const CONTEXT_NAMESPACE = "context";

function estimateTokens(text: string): number {
  return Math.ceil(text.length / TOKEN_ESTIMATE_CHARS);
}

export class ContextManager {
  private readonly blueprintId: string;
  private contextCache: Map<ContextKey, string> = new Map();
  private totalTokensEstimate: number = 0;

  constructor(blueprintId: string) {
    this.blueprintId = blueprintId;
  }

  async get(key: ContextKey): Promise<string | null> {
    if (this.contextCache.has(key)) {
      return this.contextCache.get(key) ?? null;
    }

    const value = await getStateEntry(this.blueprintId, CONTEXT_NAMESPACE, key);
    if (value) {
      this.setCachedValue(key, value);
    }
    return value;
  }

  async set(key: ContextKey, value: string): Promise<void> {
    await setStateEntry(this.blueprintId, CONTEXT_NAMESPACE, key, value);
    this.setCachedValue(key, value);
  }

  async getMultiple(
    keys: ContextKey[],
  ): Promise<Partial<Record<ContextKey, string>>> {
    const result: Partial<Record<ContextKey, string>> = {};
    const uncachedKeys: ContextKey[] = [];

    for (const key of keys) {
      if (this.contextCache.has(key)) {
        const cached = this.contextCache.get(key);
        if (cached !== undefined) {
          result[key] = cached;
        }
      } else {
        uncachedKeys.push(key);
      }
    }

    if (uncachedKeys.length > 0) {
      const storedValues = await getStateEntries(
        this.blueprintId,
        CONTEXT_NAMESPACE,
        uncachedKeys,
      );
      for (const key of uncachedKeys) {
        const value = storedValues[key];
        if (value) {
          result[key] = value;
          this.setCachedValue(key, value);
        }
      }
    }

    return result;
  }

  async getAll(): Promise<Partial<Record<ContextKey, string>>> {
    const all = await getStateEntries(this.blueprintId, CONTEXT_NAMESPACE);
    const result: Partial<Record<ContextKey, string>> = {};
    for (const [key, value] of Object.entries(all)) {
      if (contextKeys.includes(key as ContextKey) && value) {
        result[key as ContextKey] = value;
        this.setCachedValue(key as ContextKey, value);
      }
    }
    return result;
  }

  async clear(): Promise<void> {
    await clearStateNamespace(this.blueprintId, CONTEXT_NAMESPACE);
    this.contextCache.clear();
    this.totalTokensEstimate = 0;
  }

  private setCachedValue(key: ContextKey, value: string): void {
    const previous = this.contextCache.get(key);
    if (previous) {
      this.totalTokensEstimate -= estimateTokens(previous);
    }
    this.contextCache.set(key, value);
    this.totalTokensEstimate += estimateTokens(value);
  }

  getEstimatedTokens(): number {
    return this.totalTokensEstimate;
  }

  shouldSummarize(contextWindowTokens: number): boolean {
    return this.totalTokensEstimate > contextWindowTokens * 0.8;
  }

  async summarizeIfNeeded(
    contextWindowTokens: number,
    _summarizeFn: (text: string) => Promise<string>,
  ): Promise<{ didSummarize: boolean; keysSummarized: ContextKey[] }> {
    if (!this.shouldSummarize(contextWindowTokens)) {
      return { didSummarize: false, keysSummarized: [] };
    }

    const keysToSummarize: ContextKey[] = [];
    for (const [key, value] of this.contextCache.entries()) {
      const keyTokens = estimateTokens(value);
      if (keyTokens > contextWindowTokens * 0.2) {
        keysToSummarize.push(key);
      }
    }

    return {
      didSummarize: keysToSummarize.length > 0,
      keysSummarized: keysToSummarize,
    };
  }

  buildInjectionContext(agentType: keyof typeof INJECTION_RULES): string {
    const keys = INJECTION_RULES[agentType];
    const parts: string[] = [];

    for (const key of keys) {
      const value = this.contextCache.get(key);
      if (value) {
        parts.push(`[${key}]\n${value}`);
      }
    }

    return parts.length > 0
      ? `Context from prior specialist passes:\n\n${parts.join("\n\n")}`
      : "";
  }
}

export function createContextManager(blueprintId: string): ContextManager {
  return new ContextManager(blueprintId);
}
