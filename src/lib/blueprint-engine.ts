import type { ConfirmCardSpec } from "@/lib/blueprint";

function clampSnippet(value: string, maxLength = 220) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength - 1)}...`
    : normalized;
}

export function deriveBlueprintTitle(input: string) {
  const title = clampSnippet(
    input
      .replace(/[^\w\s-]/g, " ")
      .split(/\s+/)
      .slice(0, 7)
      .join(" "),
    48,
  );

  return title || "Untitled Blueprint";
}

export function splitDocumentSections(content: string) {
  const normalizedContent = content.trim();

  if (!normalizedContent) {
    return [];
  }

  const [header, ...bodySections] = normalizedContent.split("\n## ");

  return [
    header,
    ...bodySections.map((section) =>
      section.startsWith("##") ? section : `## ${section}`,
    ),
  ].filter(Boolean);
}

export function serializeFormResponse(values: Record<string, string>) {
  return Object.entries(values)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");
}

export function serializeChoiceResponse(value: string) {
  return `selection: ${value}`;
}

export function serializeConfirmResponse(
  value: boolean,
  spec: ConfirmCardSpec,
) {
  return `confirmation: ${value ? spec.props.confirmLabel : spec.props.cancelLabel}`;
}
