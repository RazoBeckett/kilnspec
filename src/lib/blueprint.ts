export const OPENAI_MODELS = ["gpt-5.2", "gpt-5-mini", "gpt-5-nano"] as const;

export const MODEL_CATALOG = {
  openai: OPENAI_MODELS,
} as const;

export const DEFAULT_PROVIDER = "openai" as const;
export const DEFAULT_MODEL = "gpt-5-mini" as const;

export type ProviderId = keyof typeof MODEL_CATALOG;
export type ModelName = (typeof OPENAI_MODELS)[number];

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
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

export function getDefaultModel(
  _provider: ProviderId = DEFAULT_PROVIDER,
): ModelName {
  return DEFAULT_MODEL;
}

export function isProviderId(value: string): value is ProviderId {
  return value === DEFAULT_PROVIDER;
}

export function isModelForProvider(
  provider: ProviderId,
  value: string,
): value is ModelName {
  return provider === DEFAULT_PROVIDER
    ? OPENAI_MODELS.some((modelName) => modelName === value)
    : false;
}

export function normalizeOpenAIModel(
  value: string | null | undefined,
): ModelName {
  return value && isModelForProvider(DEFAULT_PROVIDER, value)
    ? value
    : DEFAULT_MODEL;
}
