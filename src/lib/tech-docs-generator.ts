import { Agent, run } from "@openai/agents";
import { Result, TaggedError } from "better-result";
import OpenAI from "openai";
import type { Blueprint } from "@/db/schema";
import { getProviderFromModel } from "@/lib/blueprint";
import { valkey } from "@/lib/valkey";

class TechDocsGenerationError extends TaggedError("TechDocsGenerationError")<{
  message: string;
  docType: string;
  cause: unknown;
}>() {}

export type BlueprintAIError = TechDocsGenerationError;

export const TECH_DOC_TYPES = [
  "api-reference",
  "data-model",
  "setup-guide",
  "developer-guide",
  "deployment-runbook",
] as const;

export type TechDocType = (typeof TECH_DOC_TYPES)[number];

export const TECH_DOC_FILENAMES: Record<TechDocType, string> = {
  "api-reference": "api-reference.md",
  "data-model": "data-model.md",
  "setup-guide": "setup-guide.md",
  "developer-guide": "developer-guide.md",
  "deployment-runbook": "deployment-runbook.md",
};

export const TECH_DOC_LABELS: Record<TechDocType, string> = {
  "api-reference": "API Reference",
  "data-model": "Data Model",
  "setup-guide": "Setup Guide",
  "developer-guide": "Developer Guide",
  "deployment-runbook": "Deployment Runbook",
};

const TECH_DOC_INSTRUCTIONS: Record<TechDocType, string> = {
  "api-reference":
    "Generate an API reference document. Include: endpoints with HTTP methods, request/response schemas in JSON, authentication requirements, error codes, and example requests/responses. Use markdown with clear headers and code blocks.",
  "data-model":
    "Generate a data model document. Include: all database entities with fields and types, primary keys and foreign keys, relationships between entities (one-to-one, one-to-many, many-to-many), indexes, and any constraints. Use markdown tables for clarity.",
  "setup-guide":
    "Generate a setup guide document. Include: prerequisites and requirements, environment variables with descriptions and examples, step-by-step local development setup, how to run migrations and seeds, and common troubleshooting tips. Use numbered lists for steps.",
  "developer-guide":
    "Generate a developer guide document. Include: project directory structure and file organization, coding conventions and patterns used, how to add new features/modules, testing guidelines, and code review standards. Use markdown headers and code examples.",
  "deployment-runbook":
    "Generate a deployment runbook document. Include: build and deployment commands, environment configuration for production, required environment variables, health checks and monitoring, rollback procedures, and post-deployment verification steps. Use clear sections and checklists.",
};

const TECH_DOC_SYSTEM_PROMPT = `You are KilnSpec's technical documentation generator. Generate comprehensive, implementation-ready technical documentation based on session context. Write in clear, professional technical writing style. Use markdown formatting with headers, lists, tables, and code blocks as appropriate.`;

const CONTEXT_KEY_PREFIX = "kilnspec:blueprint:techdocs";

function getTechDocsContextKey(blueprintId: string) {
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

function createTechDocsAgent(docType: TechDocType) {
  return new Agent({
    name: `Tech Docs ${docType} Generator`,
    instructions: [TECH_DOC_SYSTEM_PROMPT, TECH_DOC_INSTRUCTIONS[docType]].join(
      "\n\n",
    ),
  });
}

async function generateSingleDoc(
  blueprint: Blueprint,
  docType: TechDocType,
  context: string,
): Promise<Result<string, TechDocsGenerationError>> {
  const _client = getOpenAIClient(blueprint);
  const agent = createTechDocsAgent(docType);

  const prompt = `Based on the following PRD content, architecture plan, and execution roadmap, generate the ${TECH_DOC_LABELS[docType]}:

${context}

Generate the ${TECH_DOC_LABELS[docType]} now. Return the complete markdown document with no preamble.`;

  try {
    const result = await run(agent, prompt, {
      maxTurns: 5,
    });

    const output =
      typeof result.finalOutput === "string" ? result.finalOutput.trim() : "";

    if (!output) {
      return Result.err(
        new TechDocsGenerationError({
          message: `${TECH_DOC_LABELS[docType]} produced no output.`,
          docType,
          cause: new Error("Empty output"),
        }),
      );
    }

    return Result.ok(output);
  } catch (cause: unknown) {
    console.error(`[Tech Docs Generator] ${docType} failed:`, cause);
    return Result.err(
      new TechDocsGenerationError({
        message: `Failed to generate ${TECH_DOC_LABELS[docType]}.`,
        docType,
        cause,
      }),
    );
  }
}

export interface TechDocsGenerationResult {
  docType: TechDocType;
  filename: string;
  content: string;
  error?: string;
}

export async function generateAllTechDocs(
  blueprint: Blueprint,
  context: {
    prdContent: string;
    architecturePlan: string;
    executionRoadmap: string;
  },
): Promise<TechDocsGenerationResult[]> {
  const contextText = [
    "## PRD Content",
    context.prdContent,
    "",
    "## Architecture Plan",
    context.architecturePlan,
    "",
    "## Execution Roadmap",
    context.executionRoadmap,
  ].join("\n");

  const results: TechDocsGenerationResult[] = [];

  for (const docType of TECH_DOC_TYPES) {
    const result = await generateSingleDoc(blueprint, docType, contextText);

    Result.match(result, {
      ok: (content) => {
        results.push({
          docType,
          filename: TECH_DOC_FILENAMES[docType],
          content,
        });

        void valkey.hset(getTechDocsContextKey(blueprint.id), docType, content);
      },
      err: (error) => {
        const errorMessage = TechDocsGenerationError.is(error)
          ? error.message
          : "Unknown error";
        results.push({
          docType,
          filename: TECH_DOC_FILENAMES[docType],
          content: "",
          error: errorMessage,
        });
      },
    });
  }

  return results;
}

export async function getStoredTechDocs(
  blueprintId: string,
): Promise<Partial<Record<TechDocType, string>>> {
  const stored = await valkey.hgetall(getTechDocsContextKey(blueprintId));
  const result: Partial<Record<TechDocType, string>> = {};

  for (const [key, value] of Object.entries(stored)) {
    if (TECH_DOC_TYPES.includes(key as TechDocType) && value) {
      result[key as TechDocType] = value;
    }
  }

  return result;
}

export function buildTechDocsErrorMessage(error: TechDocsGenerationError) {
  return `${error.message} (${error.docType})`;
}
