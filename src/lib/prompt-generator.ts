import { Agent, run } from "@openai/agents";
import { Result, TaggedError } from "better-result";
import OpenAI from "openai";
import type { Blueprint } from "@/db/schema";
import { getProviderFromModel } from "@/lib/blueprint";
import { valkey } from "@/lib/valkey";

class PromptGenerationError extends TaggedError("PromptGenerationError")<{
  message: string;
  promptTarget: string;
  cause: unknown;
}>() {}

export type BlueprintAIError = PromptGenerationError;

export const PROMPT_TARGETS = [
  "claude-code",
  "copilot",
  "cursor",
  "windsurf",
  "v0",
] as const;

export type PromptTarget = (typeof PROMPT_TARGETS)[number];

export const PROMPT_FILENAMES: Record<PromptTarget, string> = {
  "claude-code": "claude-code-prompt.md",
  copilot: "copilot-instructions.md",
  cursor: ".cursorrules",
  windsurf: "windsurf-rules.md",
  v0: "v0-component-prompt.md",
};

export const PROMPT_LABELS: Record<PromptTarget, string> = {
  "claude-code": "Claude Code Prompt",
  copilot: "GitHub Copilot Instructions",
  cursor: "Cursor Rules",
  windsurf: "Windsurf Rules",
  v0: "v0 Component Prompt",
};

const PROMPT_INSTRUCTIONS: Record<PromptTarget, string> = {
  "claude-code":
    "Generate a detailed Claude Code prompt. This should be a comprehensive agentic task description that the user can paste directly into Claude Code. Include: project overview, tech stack specifics, file structure expectations, coding constraints, phase 1 scope and first tasks to implement, and explicit instructions for project initialization and scaffold. Format as a detailed markdown document.",
  copilot:
    "Generate GitHub Copilot workspace instructions. This should be formatted as a .github/copilot-instructions.md file. Include: project overview and goals, tech stack and framework conventions, coding patterns and naming conventions, what to generate and what to avoid, and database/API/UI patterns to follow. Keep it concise and scannable.",
  cursor:
    "Generate Cursor rules for .cursorrules file. Include: codebase overview and architecture, Next.js App Router conventions, ORM usage patterns (Drizzle), component structure and styling approach, API route conventions, and anti-patterns to avoid. Format as a .cursorrules file with clear sections.",
  windsurf:
    "Generate Windsurf project rules. Include: project rules and multi-file reasoning context, coding standards and patterns, how to approach feature implementation, and what boundaries to respect. Format per Windsurf's rules specification.",
  v0: "Generate a v0 by Vercel component prompt. This should be focused entirely on UI component generation. Include: design system tokens and colors, component requirements and variants, layout constraints and responsive breakpoints, typography scale, and any animation or interaction requirements. Format as a detailed component specification.",
};

const PROMPT_SYSTEM_PROMPT = `You are KilnSpec's AI coding prompt generator. Generate optimized, context-rich prompts for AI coding tools based on the full session context. Each prompt should encode the complete project context so the developer can paste it directly into their tool and begin building immediately without re-explaining anything.`;

const CONTEXT_KEY_PREFIX = "kilnspec:blueprint:prompts";

function getPromptContextKey(blueprintId: string) {
  return `${CONTEXT_KEY_PREFIX}:${blueprintId}`;
}

function getOpenAIClient(blueprint: Blueprint) {
  if (getProviderFromModel(blueprint.modelName) === "groq") {
    const client = new OpenAI({
      baseURL: "https://api.groq.com/openai/v1",
      apiKey: process.env.GROQ_API_KEY || "",
    });
    return client;
  }

  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || "",
  });
  return client;
}

function createPromptAgent(promptTarget: PromptTarget) {
  return new Agent({
    name: `Prompt Generator ${promptTarget}`,
    instructions: [
      PROMPT_SYSTEM_PROMPT,
      PROMPT_INSTRUCTIONS[promptTarget],
    ].join("\n\n"),
  });
}

async function generateSinglePrompt(
  blueprint: Blueprint,
  promptTarget: PromptTarget,
  context: string,
): Promise<Result<string, PromptGenerationError>> {
  const _client = getOpenAIClient(blueprint);
  const agent = createPromptAgent(promptTarget);

  const prompt = `Based on the complete project context below, generate the ${PROMPT_LABELS[promptTarget]}:

${context}

Generate the ${PROMPT_LABELS[promptTarget]} now. Return the complete prompt content with no preamble.`;

  try {
    const result = await run(agent, prompt, {
      maxTurns: 5,
    });

    const output =
      typeof result.finalOutput === "string" ? result.finalOutput.trim() : "";

    if (!output) {
      return Result.err(
        new PromptGenerationError({
          message: `${PROMPT_LABELS[promptTarget]} produced no output.`,
          promptTarget,
          cause: new Error("Empty output"),
        }),
      );
    }

    return Result.ok(output);
  } catch (cause: unknown) {
    console.error(`[Prompt Generator] ${promptTarget} failed:`, cause);
    return Result.err(
      new PromptGenerationError({
        message: `Failed to generate ${PROMPT_LABELS[promptTarget]}.`,
        promptTarget,
        cause,
      }),
    );
  }
}

export interface PromptGenerationResult {
  promptTarget: PromptTarget;
  filename: string;
  content: string;
  error?: string;
}

export async function generatePrompts(
  blueprint: Blueprint,
  targets: PromptTarget[],
  context: {
    originalIdea: string;
    prdContent: string;
    architecturePlan: string;
    executionRoadmap: string;
    feasibilityAnalysis: string;
  },
): Promise<PromptGenerationResult[]> {
  const contextText = [
    "## Original Idea",
    context.originalIdea,
    "",
    "## PRD Content",
    context.prdContent,
    "",
    "## Architecture Plan",
    context.architecturePlan,
    "",
    "## Execution Roadmap",
    context.executionRoadmap,
    "",
    "## Feasibility Analysis",
    context.feasibilityAnalysis,
  ].join("\n");

  const results: PromptGenerationResult[] = [];

  for (const promptTarget of targets) {
    const result = await generateSinglePrompt(
      blueprint,
      promptTarget,
      contextText,
    );

    Result.match(result, {
      ok: (content) => {
        results.push({
          promptTarget,
          filename: PROMPT_FILENAMES[promptTarget],
          content,
        });

        void valkey.hset(
          getPromptContextKey(blueprint.id),
          promptTarget,
          content,
        );
      },
      err: (error) => {
        const errorMessage = PromptGenerationError.is(error)
          ? error.message
          : "Unknown error";
        results.push({
          promptTarget,
          filename: PROMPT_FILENAMES[promptTarget],
          content: "",
          error: errorMessage,
        });
      },
    });
  }

  return results;
}

export async function getStoredPrompts(
  blueprintId: string,
): Promise<Partial<Record<PromptTarget, string>>> {
  const stored = await valkey.hgetall(getPromptContextKey(blueprintId));
  const result: Partial<Record<PromptTarget, string>> = {};

  for (const [key, value] of Object.entries(stored)) {
    if (PROMPT_TARGETS.includes(key as PromptTarget) && value) {
      result[key as PromptTarget] = value;
    }
  }

  return result;
}

export function buildPromptErrorMessage(error: PromptGenerationError) {
  return `${error.message} (${error.promptTarget})`;
}
