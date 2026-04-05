"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { submitBlueprintMessageAction } from "@/app/actions/blueprint";
import { LeftSidebar } from "@/components/blueprint/left-sidebar";
import { MarkdownPreview } from "@/components/markdown-preview";
import {
  ChatMessageCard,
  Conversation,
  ConversationContent,
  PromptComposer,
} from "@/components/ui/ai-chat";
import { PromptInput } from "@/components/ui/prompt-input";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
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
        return [agent.index, "running"];
      }

      const agentRuns = runs.filter((run) => run.agentIndex === agent.index);
      const hasRun = agentRuns.length > 0;

      if (!hasRun) {
        return [agent.index, "idle"];
      }

      const latestRun = agentRuns[agentRuns.length - 1];
      if (latestRun.status === "failed") {
        return [agent.index, "failed"];
      }

      if (latestRun.status === "running") {
        return [agent.index, "running"];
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

      return [agent.index, awaitingInput ? "needs-input" : "complete"];
    }),
  );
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

  const sendMessage = React.useCallback(
    async (content: string, nextAgentIndex: number | null) => {
      const normalizedContent = content.trim();

      if (!normalizedContent) {
        return;
      }

      setErrorMessage(null);
      React.startTransition(() => {
        addOptimisticMessage({
          id: `optimistic-${Date.now()}`,
          role: "user",
          content: normalizedContent,
          uiSpec: null,
          agentIndex: null,
          createdAt: new Date(),
        });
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
    <div className="grid h-[calc(100vh-56px)] lg:grid-cols-[240px_minmax(0,1fr)]">
      <div className="order-2 h-full lg:order-1">
        <LeftSidebar
          blueprintId={blueprint.id}
          documents={documents}
          agentStatuses={statuses}
        />
      </div>

      <ResizablePanelGroup
        orientation="horizontal"
        className="order-1 h-full lg:order-2"
      >
        {/* Center Panel - Chat */}
        <ResizablePanel
          defaultSize={60}
          minSize={30}
          className="flex h-full flex-col bg-[var(--bg-primary)]"
        >
          <div className="flex-shrink-0 border-b border-[var(--border-subtle)] px-6 py-4">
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
                </ChatMessageCard>
              ))}
            </ConversationContent>

            <PromptComposer>
              <PromptInput
                value={draft}
                onChange={setDraft}
                onSubmit={() => void sendMessage(draft, pendingAgentIndex)}
                placeholder="Describe the product, answer a follow-up, or refine the scope."
                disabled={isPending || isGenerating}
                showAttachment={false}
                showSearch={false}
              />
              {errorMessage ? (
                <p className="mt-3 font-mono text-sm text-accent">
                  {errorMessage}
                </p>
              ) : null}
            </PromptComposer>
          </Conversation>
        </ResizablePanel>

        <ResizableHandle withHandle />

        {/* Right Panel - Document Preview */}
        <ResizablePanel
          defaultSize={40}
          minSize={25}
          className="flex h-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-document)]"
        >
          <div className="flex-shrink-0 border-b border-[var(--border-subtle)] px-6 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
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
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {streamedDocument ? (
              <MarkdownPreview content={streamedDocument} />
            ) : (
              <div className="grid h-full place-items-center text-center">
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
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
