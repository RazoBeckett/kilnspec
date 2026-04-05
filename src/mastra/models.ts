import type { ProviderId } from "@/lib/blueprint";

export function getModelId(provider: ProviderId, modelName: string): string {
  if (modelName.includes("/")) {
    return modelName;
  }
  return `${provider}/${modelName}`;
}
