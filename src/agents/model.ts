import { createGroq } from "@ai-sdk/groq";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModelV1 } from "ai";

export type ProviderId = "groq" | "openai";

export interface ModelConfig {
  provider: ProviderId;
  modelName: string;
}

export function getModel(config: ModelConfig): LanguageModelV1 {
  const { provider, modelName } = config;

  if (provider === "groq") {
    const groq = createGroq({
      apiKey: process.env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1",
    });
    return groq(modelName);
  }

  const openai = createOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
  return openai(modelName);
}

export function ensureAPIKey(provider: ProviderId): {
  ok: boolean;
  error?: string;
} {
  if (provider === "groq") {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        error: "GROQ_API_KEY environment variable is required",
      };
    }
  } else {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        error: "OPENAI_API_KEY environment variable is required",
      };
    }
  }

  return { ok: true };
}
