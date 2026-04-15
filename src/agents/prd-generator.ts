import { generateText } from "ai";
import type { BlueprintMessage } from "@/db/schema";
import { ContextManager } from "@/lib/context-manager";
import { getModel, type ModelConfig } from "./model";

const PRD_GENERATOR_INSTRUCTIONS = `You are KilnSpec's PRD generator. Write clean, implementation-ready markdown grounded in the conversation and specialist outputs. Be concrete and avoid filler.

Generate the final PRD in markdown only. Use exactly these sections:
1. Problem Statement
2. Proposed Solution
3. Target Users
4. Functional Requirements
5. Non-Functional Requirements
6. Recommended Tech Stack
7. System Architecture
8. Data Model
9. Risk Register
10. Execution Roadmap
11. MVP Definition
12. Launch Checklist
13. Open Questions

Do not wrap the markdown in code fences.`;

function toSessionHistoryString(messages: BlueprintMessage[]): string {
  return messages
    .filter((m) => m.content.trim())
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n");
}

export async function generatePRD({
  blueprintId,
  messages,
  modelConfig,
}: {
  blueprintId: string;
  messages: BlueprintMessage[];
  modelConfig: ModelConfig;
}): Promise<{ ok: true; content: string } | { ok: false; error: string }> {
  try {
    const contextManager = new ContextManager(blueprintId);
    await contextManager.getAll();

    const sessionHistory = toSessionHistoryString(messages);
    const injectedContext = contextManager.buildInjectionContext("prd");

    const prompt = [
      PRD_GENERATOR_INSTRUCTIONS,
      injectedContext,
      `Session history:\n${sessionHistory}`,
    ].join("\n\n");

    const model = getModel(modelConfig);

    const result = await generateText({
      model,
      messages: [{ role: "user", content: prompt }],
      maxSteps: 8,
    });

    const output = result.text?.trim();

    if (!output) {
      throw new Error("PRD Generator produced no markdown output.");
    }

    let cleanedOutput = output;
    if (output.startsWith("```markdown")) {
      cleanedOutput = output
        .replace(/^```markdown\s*/, "")
        .replace(/```\s*$/, "");
    } else if (output.startsWith("```")) {
      cleanedOutput = output.replace(/^```\s*/, "").replace(/```\s*$/, "");
    }

    await contextManager.set("prd_content", cleanedOutput);

    return { ok: true, content: cleanedOutput };
  } catch (cause: unknown) {
    console.error("[PRD Generator] Agent execution failed:", cause);
    return {
      ok: false,
      error:
        cause instanceof Error
          ? cause.message
          : "PRD generation failed with unknown error",
    };
  }
}
