"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { submitBlueprintMessageAction } from "@/app/actions/blueprint";
import { MarkdownPreview } from "@/components/markdown-preview";
import {
  ChatMessageCard,
  Conversation,
  ConversationContent,
  PromptComposer,
  SuggestionChip,
} from "@/components/ui/ai-chat";
import type {
  AgentRun,
  Blueprint,
  BlueprintDocument,
  BlueprintMessage,
} from "@/db/schema";
import {
  AGENTS,
  type AgentStatus,
  type ConfirmCardSpec,
  type UiSpec,
} from "@/lib/blueprint";
import {
  serializeChoiceResponse,
  serializeConfirmResponse,
  serializeFormResponse,
} from "@/lib/blueprint-engine";

type WorkspaceMessage = Pick<
  BlueprintMessage,
  "id" | "role" | "content" | "uiSpec" | "agentIndex" | "createdAt"
>;

interface BlueprintWorkspaceProps {
  blueprint: Blueprint;
  messages: WorkspaceMessage[];
  agentRuns: AgentRun[];
  documents: BlueprintDocument[];
}

function deriveAgentStatuses(
  messages: WorkspaceMessage[],
  runs: AgentRun[],
  pendingAgentIndex: number | null,
): Record<number, AgentStatus> {
  return Object.fromEntries(
    AGENTS.map((agent) => {
      if (pendingAgentIndex === agent.index) {
        return [agent.index, "Running"];
      }

      const hasRun = runs.some((run) => run.agentIndex === agent.index);

      if (!hasRun) {
        return [agent.index, "Idle"];
      }

      const latestAssistantMessage = [...messages]
        .reverse()
        .find(
          (message) =>
            message.role === "assistant" &&
            message.agentIndex === agent.index &&
            message.uiSpec,
        );

      const latestUserMessage = [...messages]
        .reverse()
        .find((message) => message.role === "user");
      const awaitingInput =
        latestAssistantMessage &&
        (!latestUserMessage ||
          new Date(latestAssistantMessage.createdAt).getTime() >
            new Date(latestUserMessage.createdAt).getTime());

      return [agent.index, awaitingInput ? "Needs Input" : "Complete"];
    }),
  );
}

function getStatusColor(status: AgentStatus): string {
  switch (status) {
    case "Running":
      return "var(--status-running)";
    case "Complete":
      return "var(--status-complete)";
    case "Needs Input":
      return "var(--status-needs-input)";
    default:
      return "var(--status-idle)";
  }
}

function statusBadge(status: AgentStatus) {
  return status.toLowerCase().replace(/\s+/g, " ");
}

function formatRoleLabel(
  role: WorkspaceMessage["role"],
  agentIndex: number | null,
) {
  if (role === "agent_output" && agentIndex) {
    return (
      AGENTS.find((agent) => agent.index === agentIndex)?.name ?? "Specialist"
    );
  }

  return role === "assistant" ? "Orchestrator" : "You";
}

interface UiSpecRendererProps {
  spec: UiSpec;
  disabled: boolean;
  onChoice: (value: string) => void;
  onForm: (values: Record<string, string>) => void;
  onConfirm: (value: boolean, spec: ConfirmCardSpec) => void;
}

function UiSpecRenderer({
  spec,
  disabled,
  onChoice,
  onForm,
  onConfirm,
}: UiSpecRendererProps) {
  const [formState, setFormState] = React.useState<Record<string, string>>({});

  if (spec.type === "ChoiceCard") {
    return (
      <div className="mt-4 grid gap-3">
        <p className="font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-muted)]">
          {spec.props.question}
        </p>
        {spec.props.options.map((option) => (
          <button
            className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] px-4 py-3 text-left transition hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={disabled}
            key={option.value}
            onClick={() => {
              onChoice(option.value);
            }}
            type="button"
          >
            <div className="flex items-center justify-between gap-4">
              <span className="font-[family-name:var(--font-ibm-mono)] font-medium text-[var(--text-primary)]">
                {option.label}
              </span>
              <span className="font-[family-name:var(--font-ibm-mono)] text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                select
              </span>
            </div>
            <p className="mt-2 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-muted)]">
              {option.description}
            </p>
          </button>
        ))}
      </div>
    );
  }

  if (spec.type === "FormCard") {
    return (
      <form
        className="mt-4 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          onForm(formState);
        }}
      >
        <p className="font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-muted)]">
          {spec.props.question}
        </p>
        {spec.props.fields.map((field) => (
          <label className="grid gap-2" key={field.id}>
            <span className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
              {field.label}
            </span>
            <input
              className="border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--border-focus)]"
              maxLength={field.length}
              onChange={(event) => {
                setFormState((currentState) => ({
                  ...currentState,
                  [field.id]: event.target.value,
                }));
              }}
              placeholder={field.placeholder}
              required={field.required}
              type={field.type === "number" ? "number" : "text"}
              value={formState[field.id] ?? ""}
            />
          </label>
        ))}
        <button
          className="mt-2 w-fit border-2 border-[var(--border-strong)] bg-[var(--bg-inverted)] px-6 py-2 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-inverted)] transition hover:bg-[var(--bg-primary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={disabled}
          type="submit"
        >
          Send structured answer
        </button>
      </form>
    );
  }

  if (spec.type === "ConfirmCard") {
    return (
      <div className="mt-4 border-2 border-[var(--border-strong)] bg-[var(--bg-inverted)] p-4">
        <p className="font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-inverted)]">
          {spec.props.message}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            className="border-2 border-[var(--accent)] bg-[var(--accent)] px-4 py-2 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-inverted)] transition hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={disabled}
            onClick={() => {
              onConfirm(true, spec);
            }}
            type="button"
          >
            {spec.props.confirmLabel}
          </button>
          <button
            className="border-2 border-[var(--border-subtle)] bg-transparent px-4 py-2 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={disabled}
            onClick={() => {
              onConfirm(false, spec);
            }}
            type="button"
          >
            {spec.props.cancelLabel}
          </button>
        </div>
      </div>
    );
  }

  if (spec.type === "SummaryCard") {
    return (
      <div className="mt-4 border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-4">
        <p className="font-[family-name:var(--font-barlow)] font-bold uppercase tracking-[0.04em] text-[var(--text-primary)]">
          {spec.props.title}
        </p>
        <div className="mt-4 grid gap-4">
          {spec.props.sections.map((section, index) => (
            <div key={section.label}>
              {index > 0 && (
                <hr className="mb-4 border-t border-[var(--border-strong)]" />
              )}
              <div className="flex justify-between gap-4">
                <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  {section.label}
                </p>
                <p className="font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)]">
                  {section.value}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 border-2 border-[var(--border-strong)] border-l-4 border-l-[var(--accent)] bg-[var(--bg-agent-output)] p-4">
      <p className="font-[family-name:var(--font-barlow)] text-xs font-bold uppercase tracking-[0.04em] text-[var(--text-muted)]">
        {spec.props.agentName}
      </p>
      <p className="mt-2 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)]">
        {spec.props.message}
      </p>
    </div>
  );
}

export function BlueprintWorkspace({
  blueprint,
  messages,
  agentRuns,
  documents,
}: BlueprintWorkspaceProps) {
  const router = useRouter();
  const [draft, setDraft] = React.useState("");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [streamedDocument, setStreamedDocument] = React.useState(
    documents[0]?.content ?? "",
  );
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [pendingAgentIndex, setPendingAgentIndex] = React.useState<
    number | null
  >(null);
  const [optimisticMessages, addOptimisticMessage] = React.useOptimistic(
    messages,
    (currentState, nextMessage: WorkspaceMessage) => [
      ...currentState,
      nextMessage,
    ],
  );

  const [isPending, startTransition] = React.useTransition();
  const completedAgents = new Set(agentRuns.map((run) => run.agentIndex));
  const canGenerate = completedAgents.size === AGENTS.length;
  const statuses = deriveAgentStatuses(
    optimisticMessages,
    agentRuns,
    pendingAgentIndex,
  );
  const suggestions = [
    "Summarize the core problem in one paragraph",
    "List the MVP constraints we should preserve",
    "Call out what makes this different from generic ChatGPT prompting",
  ];

  const sendMessage = React.useCallback(
    async (content: string, nextAgentIndex: number | null) => {
      const normalizedContent = content.trim();

      if (!normalizedContent) {
        return;
      }

      setErrorMessage(null);
      addOptimisticMessage({
        id: `optimistic-${Date.now()}`,
        role: "user",
        content: normalizedContent,
        uiSpec: null,
        agentIndex: null,
        createdAt: new Date(),
      });
      setDraft("");
      setPendingAgentIndex(nextAgentIndex);

      startTransition(() => {
        void submitBlueprintMessageAction(blueprint.id, normalizedContent)
          .then(() => {
            router.refresh();
          })
          .catch(() => {
            setErrorMessage("Message could not be saved. Try again.");
          })
          .finally(() => {
            setPendingAgentIndex(null);
          });
      });
    },
    [addOptimisticMessage, blueprint.id, router],
  );

  const generateDocument = React.useCallback(async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    setStreamedDocument("");

    try {
      const response = await fetch(`/api/blueprints/${blueprint.id}/generate`, {
        method: "POST",
      });

      if (!response.ok || !response.body) {
        throw new Error("Generation failed");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        const chunk = decoder.decode(value, { stream: true });
        fullContent += chunk;
        setStreamedDocument(fullContent);
      }

      router.refresh();
    } catch {
      setErrorMessage("Document generation failed. Retry when you're ready.");
    } finally {
      setIsGenerating(false);
    }
  }, [blueprint.id, router]);

  return (
    <div className="grid gap-0 px-6 pb-6 pt-4 lg:grid-cols-[240px_minmax(0,1fr)_360px]">
      {/* Left Panel - Agent Status */}
      <aside className="order-2 border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-4 lg:order-1 lg:border-r-0">
        <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
          Agents
        </p>

        <div className="mt-4 grid gap-2">
          {AGENTS.map((agent) => (
            <div
              className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-3"
              key={agent.index}
              style={
                statuses[agent.index] === "Running"
                  ? {
                      backgroundColor: "var(--bg-inverted)",
                      borderColor: "var(--accent)",
                    }
                  : {}
              }
            >
              <div className="flex items-center gap-3">
                <span
                  className={`inline-block h-2 w-2 ${statuses[agent.index] === "Running" ? "status-pulse" : ""}`}
                  style={{
                    backgroundColor: getStatusColor(statuses[agent.index]),
                  }}
                />
                <span
                  className="font-[family-name:var(--font-barlow)] text-[13px] font-bold uppercase tracking-[0.04em]"
                  style={{
                    color:
                      statuses[agent.index] === "Running"
                        ? "var(--text-inverted)"
                        : "var(--text-primary)",
                  }}
                >
                  {agent.name}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span
                  className="font-[family-name:var(--font-ibm-mono)] text-[11px]"
                  style={{
                    color:
                      statuses[agent.index] === "Running"
                        ? "var(--text-inverted)"
                        : "var(--text-muted)",
                  }}
                >
                  {agent.label}
                </span>
                <span
                  className="font-[family-name:var(--font-ibm-mono)] text-[11px] uppercase tracking-[0.04em]"
                  style={{
                    color:
                      statuses[agent.index] === "Running"
                        ? "var(--text-inverted)"
                        : "var(--text-muted)",
                  }}
                >
                  {statusBadge(statuses[agent.index])}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-3">
          <div className="flex items-center justify-between">
            <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Session files
            </p>
            <span className="font-[family-name:var(--font-ibm-mono)] text-xs text-[var(--text-muted)]">
              {documents.length}
            </span>
          </div>
          <div className="mt-3 grid gap-2">
            {documents.length === 0 ? (
              <p className="border-2 border-dashed border-[var(--border-subtle)] px-3 py-3 font-[family-name:var(--font-ibm-mono)] text-xs text-[var(--text-muted)]">
                Files appear here as the blueprint is generated.
              </p>
            ) : (
              documents.map((document) => (
                <Link
                  className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-2 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] transition hover:border-[var(--accent)]"
                  href={`/blueprint/${blueprint.id}/export`}
                  key={document.id}
                >
                  {document.filename}
                </Link>
              ))
            )}
          </div>
        </div>
      </aside>

      {/* Center Panel - Chat */}
      <section className="order-1 flex min-h-[72vh] flex-col border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] lg:order-2">
        <div className="border-b-2 border-[var(--border-strong)] px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Blueprint session
              </p>
              <h1 className="mt-2 font-[family-name:var(--font-barlow)] text-[1.25rem] font-bold uppercase tracking-[0.04em] text-[var(--text-primary)]">
                {blueprint.title ?? "Untitled Blueprint"}
              </h1>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="border-2 border-[var(--border-subtle)] px-3 py-1 font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.04em] text-[var(--text-muted)]">
                {blueprint.modelProvider}
              </span>
              <span className="border-2 border-[var(--border-subtle)] px-3 py-1 font-[family-name:var(--font-ibm-mono)] text-xs text-[var(--text-muted)]">
                {blueprint.modelName}
              </span>
            </div>
          </div>
        </div>

        <Conversation>
          <ConversationContent>
            {optimisticMessages.map((message) => (
              <ChatMessageCard
                key={message.id}
                role={message.role}
                agentIndex={message.agentIndex}
              >
                <p className="font-[family-name:var(--font-ibm-mono)] text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  {formatRoleLabel(message.role, message.agentIndex)}
                </p>
                <p className="mt-2 whitespace-pre-wrap font-[family-name:var(--font-ibm-mono)] text-sm leading-7">
                  {message.content}
                </p>
                {message.uiSpec ? (
                  <UiSpecRenderer
                    disabled={isPending || isGenerating}
                    onChoice={(value) => {
                      const nextAgent = message.agentIndex
                        ? message.agentIndex + 1
                        : null;
                      void sendMessage(
                        serializeChoiceResponse(value),
                        nextAgent,
                      );
                    }}
                    onConfirm={(value, spec) => {
                      const serialized = serializeConfirmResponse(value, spec);
                      const shouldGenerate =
                        value &&
                        spec.props.confirmLabel
                          .toLowerCase()
                          .includes("generate prd");
                      const nextAgent = shouldGenerate
                        ? null
                        : message.agentIndex
                          ? message.agentIndex + 1
                          : null;

                      if (shouldGenerate) {
                        void sendMessage(serialized, null).then(() =>
                          generateDocument(),
                        );
                        return;
                      }

                      void sendMessage(serialized, nextAgent);
                    }}
                    onForm={(values) => {
                      const nextAgent = message.agentIndex
                        ? message.agentIndex + 1
                        : null;
                      void sendMessage(
                        serializeFormResponse(values),
                        nextAgent,
                      );
                    }}
                    spec={message.uiSpec}
                  />
                ) : null}
              </ChatMessageCard>
            ))}
          </ConversationContent>

          <PromptComposer>
            <div className="mb-3 flex flex-wrap gap-2">
              {suggestions.map((suggestion) => (
                <SuggestionChip
                  disabled={isPending || isGenerating}
                  key={suggestion}
                  onClick={() => {
                    setDraft(suggestion);
                  }}
                >
                  {suggestion}
                </SuggestionChip>
              ))}
            </div>
            <form
              className="flex gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                void sendMessage(draft, pendingAgentIndex);
              }}
            >
              <textarea
                className="min-h-[76px] flex-1 resize-none border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-4 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--border-focus)]"
                onChange={(event) => {
                  setDraft(event.target.value);
                }}
                placeholder="Describe the product, answer a follow-up, or refine the scope."
                value={draft}
              />
              <button
                className="border-2 border-[var(--accent)] bg-[var(--accent)] px-5 py-4 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-inverted)] transition hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isPending || isGenerating || !draft.trim()}
                type="submit"
              >
                {isPending ? "Sending..." : "Send"}
              </button>
            </form>
            {errorMessage ? (
              <p className="mt-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--accent)]">
                {errorMessage}
              </p>
            ) : null}
          </PromptComposer>
        </Conversation>
      </section>

      {/* Right Panel - Document Preview */}
      <aside className="order-3 border-2 border-[var(--border-strong)] bg-[var(--bg-document)] p-6 lg:border-l-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-strong)] pb-4">
          <div>
            <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Live document
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-barlow)] text-[1.25rem] font-bold uppercase tracking-[0.04em] text-[var(--text-primary)]">
              PRD.md
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {documents[0] ? (
              <>
                <a
                  className="border-2 border-[var(--border-strong)] bg-transparent px-3 py-2 font-[family-name:var(--font-ibm-mono)] text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] transition hover:bg-[var(--bg-inverted)] hover:text-[var(--text-inverted)]"
                  href={`/api/blueprints/${blueprint.id}/document`}
                >
                  Markdown
                </a>
                <Link
                  className="border-2 border-[var(--border-strong)] bg-transparent px-3 py-2 font-[family-name:var(--font-ibm-mono)] text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] transition hover:bg-[var(--bg-inverted)] hover:text-[var(--text-inverted)]"
                  href={`/blueprint/${blueprint.id}/export`}
                >
                  Export
                </Link>
              </>
            ) : null}
            <button
              className={`border-2 px-3 py-2 font-[family-name:var(--font-ibm-mono)] text-xs font-medium uppercase tracking-[0.06em] transition disabled:cursor-not-allowed disabled:opacity-40 ${
                documents[0]
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--text-inverted)] hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
                  : "border-[var(--border-strong)] bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-inverted)] hover:text-[var(--text-inverted)]"
              }`}
              disabled={!canGenerate || isGenerating}
              onClick={() => {
                void generateDocument();
              }}
              type="button"
            >
              {isGenerating ? "Streaming..." : "Generate"}
            </button>
          </div>
        </div>

        <div className="mt-6 max-h-[68vh] overflow-y-auto">
          {streamedDocument ? (
            <MarkdownPreview content={streamedDocument} />
          ) : (
            <div className="grid min-h-[46vh] place-items-center text-center">
              <div className="max-w-xs">
                <p className="font-[family-name:var(--font-barlow)] text-[1.25rem] font-bold uppercase tracking-[0.04em] text-[var(--text-primary)]">
                  The document panel stays live while the blueprint is being
                  written.
                </p>
                <p className="mt-4 font-[family-name:var(--font-ibm-mono)] text-sm leading-7 text-[var(--text-muted)]">
                  Finish the four specialist passes in the center panel, then
                  stream PRD generation here.
                </p>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
