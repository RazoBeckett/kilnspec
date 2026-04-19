import type {
  ChoiceCardSpec,
  ConfirmCardSpec,
  FormCardSpec,
} from "@/lib/blueprint";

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

export function serializeFormResponse(
  values: Record<string, string>,
  spec?: FormCardSpec,
) {
  const entries = Object.entries(values).map(
    ([key, value]) => [key, value.trim()] as const,
  );

  const structuredAnswers = entries
    .filter(([key, value]) => key.startsWith("answer__") && value.length > 0)
    .map(([key, value]) => ({
      questionId: key.slice("answer__".length),
      answer: value,
    }))
    .filter(({ questionId }) => questionId.length > 0);

  if (structuredAnswers.length > 0) {
    return structuredAnswers
      .flatMap(({ questionId, answer }) => [
        `question_id: ${questionId}`,
        `answer: ${answer}`,
      ])
      .join("\n");
  }

  const nonEmptyEntries = entries.filter(([, value]) => value.length > 0);
  const lines = [
    spec?.props.questionId ? `question_id: ${spec.props.questionId}` : "",
    ...nonEmptyEntries.map(([key, value]) => `${key}: ${value}`),
  ].filter(Boolean);

  return lines
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

export function serializeChoiceResponse(value: string, spec?: ChoiceCardSpec) {
  return [
    spec?.props.questionId ? `question_id: ${spec.props.questionId}` : "",
    `selection: ${value}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function serializeConfirmResponse(
  value: boolean,
  spec: ConfirmCardSpec,
) {
  return [
    spec.props.actionId ? `action_id: ${spec.props.actionId}` : "",
    `confirmation: ${value ? spec.props.confirmLabel : spec.props.cancelLabel}`,
  ]
    .filter(Boolean)
    .join("\n");
}
