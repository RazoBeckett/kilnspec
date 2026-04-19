"use client";

import { Download, FileText, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { submitBlueprintMessageAction } from "@/app/actions/blueprint";
import { KilnThread } from "@/components/assistant-ui/kiln-thread";
import { KilnRuntimeProvider } from "@/components/blueprint/kiln-runtime-provider";
import { LeftSidebar } from "@/components/blueprint/left-sidebar";
import { MarkdownRenderer } from "@/components/ui/markdown-renderer";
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
import { AGENTS, type AgentStatus } from "@/lib/blueprint";
import type { KilnWorkspaceMessage } from "./kiln-runtime-provider";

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
  runs: AgentRun[],
  pendingAgentIndices: number[],
): Record<number, AgentStatus> {
  return Object.fromEntries(
    AGENTS.map((agent) => {
      if (pendingAgentIndices.includes(agent.index))
        return [agent.index, "running"];
      const agentRuns = runs.filter((r) => r.agentIndex === agent.index);
      if (!agentRuns.length) return [agent.index, "idle"];
      const latest = agentRuns[agentRuns.length - 1];
      if (latest.status === "failed") return [agent.index, "failed"];
      if (latest.status === "running") return [agent.index, "running"];
      return [agent.index, "idle"];
    }),
  );
}

/* ── Document panel ──────────────────────────── */

interface DocumentPanelProps {
  blueprintId: string;
  documents: BlueprintDocument[];
  streamedDocument: string;
  isGenerating: boolean;
  onGenerate: () => void;
}

function DocumentPanel({
  blueprintId,
  documents,
  streamedDocument,
  isGenerating,
  onGenerate,
}: DocumentPanelProps) {
  const hasContent = streamedDocument.length > 0;
  const hasDoc = documents[0] != null;

  return (
    <div className="flex h-full flex-col bg-[var(--bg-surface)]">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <FileText size={14} className="text-[var(--text-muted)]" />
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Live document
            </p>
            <h2 className="font-[family-name:var(--font-barlow)] text-base font-bold uppercase tracking-wide text-[var(--text-primary)]">
              PRD.md
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasDoc ? (
            <>
              <a
                href={`/api/blueprints/${blueprintId}/document`}
                className="flex items-center gap-1.5 border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] transition hover:border-[var(--border-focus)] hover:text-[var(--text-primary)]"
              >
                <Download size={11} />
                .md
              </a>
              <Link
                href={`/blueprint/${blueprintId}/export`}
                className="flex items-center gap-1.5 border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] transition hover:border-[var(--border-focus)] hover:text-[var(--text-primary)]"
              >
                Export
              </Link>
            </>
          ) : null}

          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="flex items-center gap-1.5 border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Loader2 size={11} className="animate-spin" />
                Streaming…
              </>
            ) : (
              <>
                <Sparkles size={11} />
                {hasDoc ? "Regenerate" : "Generate"}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        {hasContent ? (
          <div className="prose prose-sm max-w-none [&_h1]:font-[family-name:var(--font-barlow)] [&_h1]:font-bold [&_h1]:uppercase [&_h1]:tracking-wide [&_h2]:font-[family-name:var(--font-barlow)] [&_h2]:font-bold [&_h2]:uppercase [&_code]:rounded-none [&_pre]:rounded-none">
            <MarkdownRenderer>{streamedDocument}</MarkdownRenderer>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <div className="border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
              <FileText size={28} className="text-[var(--text-muted)]" />
            </div>
            <div>
              <p className="font-[family-name:var(--font-barlow)] text-base font-bold uppercase tracking-wide text-[var(--text-primary)]">
                Document pending
              </p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-[var(--text-muted)]">
                Resolve the key questions in the chat panel, then click Generate
                to stream the full PRD here.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Workspace ───────────────────────────────── */

export function BlueprintWorkspace({
  blueprint,
  messages,
  agentRuns,
  documents,
}: BlueprintWorkspaceProps) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [streamedDocument, setStreamedDocument] = React.useState(
    documents[0]?.content ?? "",
  );
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [pendingAgentIndices, setPendingAgentIndices] = React.useState<
    number[]
  >([]);
  const [isPending, setIsPending] = React.useState(false);

  const [optimisticMessages, addOptimisticMessage] = React.useOptimistic(
    messages as KilnWorkspaceMessage[],
    (state, next: KilnWorkspaceMessage) => [...state, next],
  );

  const statuses = deriveAgentStatuses(agentRuns, pendingAgentIndices);

  const sendMessage = React.useCallback(
    async (content: string, agentIndices: number[] = []) => {
      const normalized = content.trim();
      if (!normalized) return;

      setErrorMessage(null);
      React.startTransition(() => {
        addOptimisticMessage({
          id: `optimistic-${Date.now()}`,
          role: "user",
          content: normalized,
          uiSpec: null,
          agentIndex: null,
          createdAt: new Date(),
        });
      });
      // If no specific agent indices were provided (chat composer runs),
      // default pending agents to all known agents so the sidebar shows
      // running states. Preserve existing behavior when agentIndices is provided.
      setPendingAgentIndices(
        agentIndices.length ? agentIndices : AGENTS.map((a) => a.index),
      );
      setIsPending(true);

      try {
        await submitBlueprintMessageAction(blueprint.id, normalized);
        router.refresh();
      } catch {
        setErrorMessage("Message could not be saved. Try again.");
      } finally {
        setIsPending(false);
        setPendingAgentIndices([]);
      }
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
      if (!response.ok || !response.body) throw new Error("Generation failed");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        full += decoder.decode(value, { stream: true });
        setStreamedDocument(full);
      }
      router.refresh();
    } catch {
      setErrorMessage("Document generation failed. Retry when ready.");
    } finally {
      setIsGenerating(false);
    }
  }, [blueprint.id, router]);

  return (
    <KilnRuntimeProvider
      blueprintId={blueprint.id}
      messages={optimisticMessages}
      isPending={isPending}
      isGenerating={isGenerating}
      onSendMessage={sendMessage}
      onGenerateDocument={generateDocument}
    >
      <div className="grid h-full min-h-0 lg:grid-cols-[220px_minmax(0,1fr)]">
        {/* Left sidebar */}
        <div className="order-2 h-full min-h-0 border-r border-[var(--border-subtle)] lg:order-1">
          <LeftSidebar
            blueprintId={blueprint.id}
            documents={documents}
            agentStatuses={statuses}
          />
        </div>

        {/* Main panels */}
        <div className="order-1 h-full min-h-0 lg:order-2">
          <ResizablePanelGroup orientation="horizontal" className="h-full">
            {/* Chat panel */}
            <ResizablePanel
              defaultSize={58}
              minSize={30}
              className="flex h-full min-h-0 flex-col"
            >
              {/* Chat header */}
              <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Blueprint session
                    </p>
                    <h1 className="font-[family-name:var(--font-barlow)] text-lg font-bold uppercase tracking-wide text-[var(--text-primary)]">
                      {blueprint.title ?? "Untitled Blueprint"}
                    </h1>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="border border-[var(--border-subtle)] px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      {blueprint.modelProvider}
                    </span>
                    <span className="border border-[var(--border-subtle)] px-2 py-1 text-[10px] text-[var(--text-muted)]">
                      {blueprint.modelName}
                    </span>
                  </div>
                </div>
                {errorMessage ? (
                  <p className="mt-2 text-xs text-red-500">{errorMessage}</p>
                ) : null}
              </div>

              {/* Thread */}
              <div className="min-h-0 flex-1 overflow-hidden">
                <KilnThread />
              </div>
            </ResizablePanel>

            <ResizableHandle withHandle />

            {/* Document panel */}
            <ResizablePanel
              defaultSize={42}
              minSize={25}
              className="flex h-full min-h-0 flex-col"
            >
              <DocumentPanel
                blueprintId={blueprint.id}
                documents={documents}
                streamedDocument={streamedDocument}
                isGenerating={isGenerating}
                onGenerate={() => void generateDocument()}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>
    </KilnRuntimeProvider>
  );
}
