export const OPENAI_MODELS = ["gpt-5.2", "gpt-5-mini", "gpt-5-nano"] as const;

export const GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3-32b",
] as const;

export const MODEL_CATALOG = {
  openai: OPENAI_MODELS,
  groq: GROQ_MODELS,
} as const;

export const DEFAULT_PROVIDER = "openai" as const;
export const DEFAULT_MODEL = "gpt-5-mini" as const;

export type ProviderId = keyof typeof MODEL_CATALOG;
export type OpenAIModel = (typeof OPENAI_MODELS)[number];
export type GroqModel = (typeof GROQ_MODELS)[number];
export type ModelName = OpenAIModel | GroqModel;

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  groq: "Groq",
};

export const AGENTS = [
  { index: 1, name: "Feasibility Analyst", label: "Buildability and blockers" },
  {
    index: 2,
    name: "Architecture Planner",
    label: "Stack, modules, and data design",
  },
  {
    index: 3,
    name: "Risk Analyst",
    label: "Product, technical, and operational risks",
  },
  {
    index: 4,
    name: "Execution Planner",
    label: "Phases, MVP, and launch path",
  },
] as const;

export type AgentIndex = (typeof AGENTS)[number]["index"];
export type AgentStatus = "idle" | "running" | "failed";

export interface ChoiceOption {
  label: string;
  value: string;
  description: string;
}

export interface ChoiceCardSpec {
  type: "ChoiceCard";
  props: {
    questionId?: string;
    affectedAgentIndices?: AgentIndex[];
    question: string;
    options: ChoiceOption[];
  };
}

export interface FormField {
  id: string;
  label: string;
  type: "text" | "number";
  required?: boolean;
  length?: number;
  placeholder?: string;
}

export interface FormCardSpec {
  type: "FormCard";
  props: {
    questionId?: string;
    affectedAgentIndices?: AgentIndex[];
    question: string;
    fields: FormField[];
  };
}

export interface ConfirmCardSpec {
  type: "ConfirmCard";
  props: {
    actionId?: string;
    message: string;
    confirmLabel: string;
    cancelLabel: string;
  };
}

export interface SummaryCardSpec {
  type: "SummaryCard";
  props: {
    title: string;
    sections: Array<{ label: string; value: string }>;
  };
}

export interface AgentStatusCardSpec {
  type: "AgentStatusCard";
  props: {
    agentName: string;
    status: "idle" | "running" | "failed";
    message: string;
  };
}

export type UiComponentSpec =
  | ChoiceCardSpec
  | FormCardSpec
  | ConfirmCardSpec
  | SummaryCardSpec
  | AgentStatusCardSpec;

export type UiSpec = UiComponentSpec | UiComponentSpec[];

export function getDefaultModel(
  _provider: ProviderId = DEFAULT_PROVIDER,
): ModelName {
  return DEFAULT_MODEL;
}

export function isProviderId(value: string): value is ProviderId {
  return value === "openai" || value === "groq";
}

export function getProviderFromModel(modelName: string): ProviderId {
  if (GROQ_MODELS.includes(modelName as GroqModel)) {
    return "groq";
  }
  return "openai";
}

export function isModelForProvider(
  provider: ProviderId,
  value: string,
): value is ModelName {
  if (provider === "openai") {
    return OPENAI_MODELS.some((modelName) => modelName === value);
  }
  if (provider === "groq") {
    return GROQ_MODELS.some((modelName) => modelName === value);
  }
  return false;
}

export function normalizeModelName(
  provider: ProviderId,
  value: string | null | undefined,
): ModelName {
  if (provider === "groq" && value && isModelForProvider("groq", value)) {
    return value;
  }
  if (provider === "openai" && value && isModelForProvider("openai", value)) {
    return value;
  }
  return provider === "groq" ? "openai/gpt-oss-120b" : "gpt-5-mini";
}

export function normalizeOpenAIModel(
  value: string | null | undefined,
): ModelName {
  return normalizeModelName("openai", value);
}
