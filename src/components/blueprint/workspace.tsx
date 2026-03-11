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

function agentTone(status: AgentStatus) {
  if (status === "Running") {
    return "border-sky-400/40 bg-sky-500/10 text-sky-100";
  }

  if (status === "Complete") {
    return "border-emerald-400/40 bg-emerald-500/10 text-emerald-100";
  }

  if (status === "Needs Input") {
    return "border-amber-400/40 bg-amber-500/10 text-amber-100";
  }

  return "border-white/10 bg-white/5 text-white/60";
}

function statusBadge(status: AgentStatus) {
  return status.toLowerCase().replace(/\s+/g, " ");
}

function messageBubbleTone(role: WorkspaceMessage["role"]) {
  if (role === "user") {
    return "ml-auto max-w-[85%] rounded-[1.5rem] rounded-br-md bg-[color:var(--accent)] text-[color:var(--accent-foreground)]";
  }

  if (role === "agent_output") {
    return "max-w-[92%] rounded-[1.4rem] border border-white/10 bg-white/5 text-white/80";
  }

  return "max-w-[92%] rounded-[1.5rem] rounded-bl-md border border-white/10 bg-white/8 text-white";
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
        <p className="text-sm text-white/70">{spec.props.question}</p>
        {spec.props.options.map((option) => (
          <button
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-[color:var(--accent)] hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={disabled}
            key={option.value}
            onClick={() => {
              onChoice(option.value);
            }}
            type="button"
          >
            <div className="flex items-center justify-between gap-4">
              <span className="font-semibold text-white">{option.label}</span>
              <span className="rounded-full border border-white/10 px-2 py-1 text-[10px] uppercase tracking-[0.22em] text-white/50">
                select
              </span>
            </div>
            <p className="mt-2 text-sm text-white/65">{option.description}</p>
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
        <p className="text-sm text-white/70">{spec.props.question}</p>
        {spec.props.fields.map((field) => (
          <label className="grid gap-2" key={field.id}>
            <span className="text-xs uppercase tracking-[0.22em] text-white/45">
              {field.label}
            </span>
            <input
              className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none transition focus:border-[color:var(--accent)]"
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
          className="mt-2 inline-flex w-fit items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-black transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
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
      <div className="mt-4 grid gap-3">
        <p className="text-sm text-white/70">{spec.props.message}</p>
        <div className="flex flex-wrap gap-3">
          <button
            className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-black transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={disabled}
            onClick={() => {
              onConfirm(true, spec);
            }}
            type="button"
          >
            {spec.props.confirmLabel}
          </button>
          <button
            className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-60"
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
      <div className="mt-4 rounded-[1.4rem] border border-white/10 bg-black/20 p-4">
        <p className="font-semibold text-white">{spec.props.title}</p>
        <div className="mt-3 grid gap-3">
          {spec.props.sections.map((section) => (
            <div key={section.label}>
              <p className="text-xs uppercase tracking-[0.22em] text-white/40">
                {section.label}
              </p>
              <p className="mt-1 text-sm text-white/75">{section.value}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-[1.4rem] border border-white/10 bg-black/20 p-4">
      <p className="font-semibold text-white">{spec.props.agentName}</p>
      <p className="mt-2 text-sm text-white/70">{spec.props.message}</p>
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
      setErrorMessage("Document generation failed. Retry when you’re ready.");
    } finally {
      setIsGenerating(false);
    }
  }, [blueprint.id, router]);

  return (
    <div className="grid gap-4 px-4 pb-6 pt-4 lg:grid-cols-[240px_minmax(0,1fr)_360px] lg:px-6">
      <aside className="order-2 rounded-[2rem] border border-white/10 bg-[color:var(--workspace-panel)] p-3 shadow-[0_24px_80px_rgba(0,0,0,0.35)] lg:order-1">
        <div className="grid gap-3">
          {AGENTS.map((agent) => (
            <div
              className={`rounded-[1.35rem] border px-4 py-3 ${agentTone(statuses[agent.index])}`}
              key={agent.index}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">
                    {agent.name}
                  </p>
                  <p className="mt-1 text-xs text-white/55">{agent.label}</p>
                </div>
                <span className="rounded-full border border-current/20 px-2 py-1 text-[10px] uppercase tracking-[0.24em]">
                  {statusBadge(statuses[agent.index])}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-[1.8rem] border border-white/10 bg-black/20 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.28em] text-white/40">
              Session files
            </p>
            <span className="text-xs text-white/40">{documents.length}</span>
          </div>
          <div className="mt-4 grid gap-2">
            {documents.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/10 px-3 py-4 text-sm text-white/45">
                Files appear here as the blueprint is generated.
              </p>
            ) : (
              documents.map((document) => (
                <Link
                  className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white transition hover:border-[color:var(--accent)]"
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

      <section className="order-1 flex min-h-[72vh] flex-col rounded-[2rem] border border-white/10 bg-[color:var(--workspace-panel)] shadow-[0_24px_80px_rgba(0,0,0,0.35)] lg:order-2">
        <div className="border-b border-white/8 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-white/40">
                Blueprint session
              </p>
              <h1 className="mt-2 font-[family-name:var(--font-display)] text-2xl text-white">
                {blueprint.title ?? "Untitled Blueprint"}
              </h1>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-white/10 px-3 py-1 text-xs uppercase tracking-[0.22em] text-white/60">
                {blueprint.modelProvider}
              </span>
              <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/60">
                {blueprint.modelName}
              </span>
            </div>
          </div>
        </div>

        <Conversation>
          <ConversationContent>
            {optimisticMessages.map((message) => (
              <ChatMessageCard
                className={messageBubbleTone(message.role)}
                key={message.id}
              >
                <div className="px-4 py-4">
                  <p className="text-[10px] uppercase tracking-[0.28em] text-current/60">
                    {formatRoleLabel(message.role, message.agentIndex)}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-7">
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
                        const serialized = serializeConfirmResponse(
                          value,
                          spec,
                        );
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
                </div>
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
                className="min-h-[76px] flex-1 resize-none rounded-[1.5rem] border border-white/10 bg-black/25 px-4 py-4 text-sm text-white outline-none transition focus:border-[color:var(--accent)]"
                onChange={(event) => {
                  setDraft(event.target.value);
                }}
                placeholder="Describe the product, answer a follow-up, or refine the scope."
                value={draft}
              />
              <button
                className="rounded-[1.5rem] bg-[color:var(--accent)] px-5 py-4 text-sm font-semibold text-[color:var(--accent-foreground)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isPending || isGenerating || !draft.trim()}
                type="submit"
              >
                {isPending ? "Sending..." : "Send"}
              </button>
            </form>
            {errorMessage ? (
              <p className="mt-3 text-sm text-[color:var(--danger)]">
                {errorMessage}
              </p>
            ) : null}
          </PromptComposer>
        </Conversation>
      </section>

      <aside className="order-3 rounded-[2rem] border border-white/10 bg-[color:var(--workspace-panel)] p-4 shadow-[0_24px_80px_rgba(0,0,0,0.35)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-white/40">
              Live document
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-xl text-white">
              PRD.md
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {documents[0] ? (
              <>
                <a
                  className="rounded-full border border-white/10 px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/70 transition hover:border-white/30"
                  href={`/api/blueprints/${blueprint.id}/document`}
                >
                  Markdown
                </a>
                <Link
                  className="rounded-full border border-white/10 px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/70 transition hover:border-white/30"
                  href={`/blueprint/${blueprint.id}/export`}
                >
                  Export
                </Link>
              </>
            ) : null}
            <button
              className="rounded-full bg-white px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-black transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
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

        <div className="mt-4 max-h-[68vh] overflow-y-auto rounded-[1.6rem] border border-white/10 bg-black/20 p-5">
          {streamedDocument ? (
            <MarkdownPreview content={streamedDocument} />
          ) : (
            <div className="grid min-h-[46vh] place-items-center text-center">
              <div className="max-w-xs">
                <p className="font-[family-name:var(--font-display)] text-xl text-white">
                  The document panel stays live while the blueprint is being
                  written.
                </p>
                <p className="mt-3 text-sm leading-7 text-white/60">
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
