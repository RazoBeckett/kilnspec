export const MODEL_CATALOG = {
  openai: ["gpt-4o", "gpt-4o-mini"],
  anthropic: ["claude-sonnet-4-20250514", "claude-haiku"],
  groq: ["llama-3.3-70b-versatile", "mixtral-8x7b"],
  google: ["gemini-2.0-flash", "gemini-1.5-pro"],
  mistral: ["mistral-large", "mistral-small"],
} as const;

export type ProviderId = keyof typeof MODEL_CATALOG;
export type ModelName = (typeof MODEL_CATALOG)[ProviderId][number];

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  groq: "Groq",
  google: "Google",
  mistral: "Mistral",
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
export type AgentStatus = "Idle" | "Running" | "Complete" | "Needs Input";

export interface ChoiceOption {
  label: string;
  value: string;
  description: string;
}

export interface ChoiceCardSpec {
  type: "ChoiceCard";
  props: {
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
    question: string;
    fields: FormField[];
  };
}

export interface ConfirmCardSpec {
  type: "ConfirmCard";
  props: {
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
    status: "idle" | "running" | "complete" | "needs-input";
    message: string;
  };
}

export type UiSpec =
  | ChoiceCardSpec
  | FormCardSpec
  | ConfirmCardSpec
  | SummaryCardSpec
  | AgentStatusCardSpec;

export function getDefaultModel(provider: ProviderId): string {
  return MODEL_CATALOG[provider][0];
}

export function isProviderId(value: string): value is ProviderId {
  return value in MODEL_CATALOG;
}

export function isModelForProvider(
  provider: ProviderId,
  value: string,
): value is ModelName {
  return MODEL_CATALOG[provider].some((modelName) => modelName === value);
}
