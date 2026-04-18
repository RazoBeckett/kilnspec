import type { BaseMessage } from "@langchain/core/messages";
import type { z } from "zod";

export type SpecialistId =
  | "feasibility"
  | "architecture"
  | "risk"
  | "execution";

export interface AgentContext {
  blueprintId: string;
  userInput: string;
  sessionHistory: string;
  provider: "groq" | "openai";
  modelName: string;
}

export interface SpecialistResult<T = unknown> {
  specialistId: SpecialistId;
  output: T;
  agentMessage: string;
  runOutput: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: z.ZodType;
  execute: (input: unknown, context?: unknown) => Promise<unknown>;
}

export interface AgentState {
  messages: BaseMessage[];
  blueprintId: string;
  completedSpecialists: Set<SpecialistId>;
  pendingSpecialists: SpecialistId[];
  currentStep: number;
  specialistResults: SpecialistResult[];
  finalResponse?: string;
  error?: string;
}

export type ContextKey =
  | "original_idea"
  | "clarified_requirements"
  | "feasibility_analysis"
  | "architecture_plan"
  | "risk_assessment"
  | "execution_roadmap"
  | "prd_content";
