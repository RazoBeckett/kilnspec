import { Agent, run } from "@openai/agents";
import { Result, TaggedError } from "better-result";
import OpenAI from "openai";
import type { Blueprint } from "@/db/schema";
import { getProviderFromModel } from "@/lib/blueprint";
import { valkey } from "@/lib/valkey";

class UMLGenerationError extends TaggedError("UMLGenerationError")<{
  message: string;
  diagramType: string;
  cause: unknown;
}>() {}

export type BlueprintAIError = UMLGenerationError;

export const UML_DIAGRAM_TYPES = [
  "use-case",
  "sequence",
  "er",
  "class",
  "activity",
  "component",
  "deployment",
] as const;

export type UMLDiagramType = (typeof UML_DIAGRAM_TYPES)[number];

export const UML_DIAGRAM_FILENAMES: Record<UMLDiagramType, string> = {
  "use-case": "use-case-diagram.md",
  sequence: "sequence-diagram.md",
  er: "er-diagram.md",
  class: "class-diagram.md",
  activity: "activity-diagram.md",
  component: "component-diagram.md",
  deployment: "deployment-diagram.md",
};

export const UML_DIAGRAM_LABELS: Record<UMLDiagramType, string> = {
  "use-case": "Use Case Diagram",
  sequence: "Sequence Diagram",
  er: "ER Diagram",
  class: "Class Diagram",
  activity: "Activity Diagram",
  component: "Component Diagram",
  deployment: "Deployment Diagram",
};

const UML_INSTRUCTIONS: Record<UMLDiagramType, string> = {
  "use-case":
    "You generate Mermaid use case diagrams. Format: ```mermaid\nuse case diagram\n``` sections with actors, use cases, and relationships using --> or --. Keep actors as (Actor Name) and use cases as (Use Case Description).",
  sequence:
    "You generate Mermaid sequence diagrams. Format: ```mermaid\nsequence diagram\n``` with participants as [Participant Name], arrows using ->, -->, ->>, etc., and boxes for activations. Show the full flow from actor to final response.",
  er: "You generate Mermaid entity relationship diagrams. Format: ```mermaid\nerDiagram\n``` with entities as [EntityName] and relationships using ||--o{ or similar notation. Include primary keys marked with PK and foreign keys marked with FK.",
  class:
    "You generate Mermaid class diagrams. Format: ```mermaid\nclass diagram\n``` with classes as ClassName, attributes as - attributeName: type, and methods as + methodName(): returnType. Use relationships with -->, <|--, *--, etc.",
  activity:
    "You generate Mermaid activity diagrams. Format: ```mermaid\nactivity diagram\n``` with start/end as (start)/(end), activities as [Activity Name], decisions as {Decision}, and flows with -> arrows.",
  component:
    "You generate Mermaid component diagrams. Format: ```mermaid\ncomponent diagram\n``` with components as [Component], interfaces as ()--, and dependencies using ..> or -->.",
  deployment:
    "You generate Mermaid deployment diagrams. Format: ```mermaid\ndeployment diagram\n``` with nodes as [Node Name] or [Node Name] as artifact, components inside nodes, and communication paths using --- or -->.",
};

const UML_SYSTEM_PROMPT = `You are KilnSpec's UML diagram generator. Generate precise Mermaid syntax for diagrams based on session context. Return ONLY the mermaid code block - no explanation, no markdown outside the code block. The diagram must be valid Mermaid syntax.`;

const CONTEXT_KEY_PREFIX = "kilnspec:blueprint:uml";

function getUMLContextKey(blueprintId: string) {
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

function createUMLAgent(diagramType: UMLDiagramType) {
  return new Agent({
    name: `UML ${diagramType} Generator`,
    instructions: [UML_SYSTEM_PROMPT, UML_INSTRUCTIONS[diagramType]].join(
      "\n\n",
    ),
  });
}

async function generateSingleDiagram(
  blueprint: Blueprint,
  diagramType: UMLDiagramType,
  context: string,
): Promise<Result<string, UMLGenerationError>> {
  const _client = getOpenAIClient(blueprint);
  const agent = createUMLAgent(diagramType);

  const prompt = `Based on the following architecture and execution context, generate a Mermaid ${UML_DIAGRAM_LABELS[diagramType]}:

${context}

Generate the diagram now. Return ONLY the mermaid code block.`;

  try {
    const result = await run(agent, prompt, {
      maxTurns: 5,
    });

    const output =
      typeof result.finalOutput === "string" ? result.finalOutput.trim() : "";

    if (!output) {
      return Result.err(
        new UMLGenerationError({
          message: `${UML_DIAGRAM_LABELS[diagramType]} produced no output.`,
          diagramType,
          cause: new Error("Empty output"),
        }),
      );
    }

    return Result.ok(output);
  } catch (cause: unknown) {
    console.error(`[UML Generator] ${diagramType} failed:`, cause);
    return Result.err(
      new UMLGenerationError({
        message: `Failed to generate ${UML_DIAGRAM_LABELS[diagramType]}.`,
        diagramType,
        cause,
      }),
    );
  }
}

export interface UMLGenerationResult {
  diagramType: UMLDiagramType;
  filename: string;
  mermaidCode: string;
  error?: string;
}

export async function generateAllUMLDiagrams(
  blueprint: Blueprint,
  context: {
    architecturePlan: string;
    executionRoadmap: string;
    clarifiedRequirements: string;
  },
): Promise<UMLGenerationResult[]> {
  const contextText = [
    "## Architecture Plan",
    context.architecturePlan,
    "",
    "## Execution Roadmap",
    context.executionRoadmap,
    "",
    "## Clarified Requirements",
    context.clarifiedRequirements,
  ].join("\n");

  const results: UMLGenerationResult[] = [];

  for (const diagramType of UML_DIAGRAM_TYPES) {
    const result = await generateSingleDiagram(
      blueprint,
      diagramType,
      contextText,
    );

    Result.match(result, {
      ok: (mermaidCode) => {
        results.push({
          diagramType,
          filename: UML_DIAGRAM_FILENAMES[diagramType],
          mermaidCode,
        });

        void valkey.hset(
          getUMLContextKey(blueprint.id),
          diagramType,
          mermaidCode,
        );
      },
      err: (error) => {
        results.push({
          diagramType,
          filename: UML_DIAGRAM_FILENAMES[diagramType],
          mermaidCode: "",
          error: error.message,
        });
      },
    });
  }

  return results;
}

export async function getStoredUMLDiagrams(
  blueprintId: string,
): Promise<Partial<Record<UMLDiagramType, string>>> {
  const stored = await valkey.hgetall(getUMLContextKey(blueprintId));
  const result: Partial<Record<UMLDiagramType, string>> = {};

  for (const [key, value] of Object.entries(stored)) {
    if (UML_DIAGRAM_TYPES.includes(key as UMLDiagramType) && value) {
      result[key as UMLDiagramType] = value;
    }
  }

  return result;
}

export function buildUMLGenerationErrorMessage(error: UMLGenerationError) {
  return `${error.message} (${error.diagramType})`;
}
