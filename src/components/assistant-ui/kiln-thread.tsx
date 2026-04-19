"use client";

import {
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  type MessageState,
  ThreadPrimitive,
  useAuiState,
} from "@assistant-ui/react";
import { MarkdownTextPrimitive } from "@assistant-ui/react-markdown";
import { ArrowDown, Bot, Send, Square, User, Zap } from "lucide-react";
import * as React from "react";
import { useKilnContext } from "@/components/blueprint/kiln-runtime-provider";
import type {
  ChoiceCardSpec,
  ConfirmCardSpec,
  FormCardSpec,
  UiComponentSpec,
  UiSpec,
} from "@/lib/blueprint";
import { AGENTS } from "@/lib/blueprint";
import { cn } from "@/lib/utils";

/* ── Metadata helpers ─────────────────────────── */

interface MessageCustomMeta {
  originalRole?: string;
  agentIndex?: number | null;
  uiSpec?: UiSpec | null;
}

function getCustomMeta(msg: MessageState): MessageCustomMeta {
  return (msg.metadata?.custom ?? {}) as MessageCustomMeta;
}

/* ── UiSpec renderers ─────────────────────────── */

function ChoiceCardRenderer({
  spec,
  disabled,
}: {
  spec: ChoiceCardSpec;
  disabled: boolean;
}) {
  const { handleChoice } = useKilnContext();
  return (
    <div className="mt-4 space-y-2">
      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
        {spec.props.question}
      </p>
      <div className="grid gap-2">
        {spec.props.options.map((option) => (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            onClick={() => handleChoice(option.value, spec)}
            className="group flex items-start gap-3 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-left transition hover:border-[var(--accent)] hover:bg-[var(--accent-surface)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="mt-0.5 h-3.5 w-3.5 shrink-0 border border-[var(--border-strong)] transition group-hover:border-[var(--accent)]" />
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {option.label}
              </p>
              {option.description ? (
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {option.description}
                </p>
              ) : null}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function FormCardRenderer({
  spec,
  disabled,
}: {
  spec: FormCardSpec;
  disabled: boolean;
}) {
  const { handleForm } = useKilnContext();
  const [formState, setFormState] = React.useState<Record<string, string>>({});

  return (
    <form
      className="mt-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        handleForm(formState, spec);
        setFormState({});
      }}
    >
      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
        {spec.props.question}
      </p>
      {spec.props.fields.map((field) => (
        <label key={field.id} className="block space-y-1">
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            {field.label}
          </span>
          <input
            type={field.type === "number" ? "number" : "text"}
            required={field.required}
            maxLength={field.length}
            placeholder={field.placeholder}
            value={formState[field.id] ?? ""}
            onChange={(e) =>
              setFormState((s) => ({ ...s, [field.id]: e.target.value }))
            }
            className="w-full border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
          />
        </label>
      ))}
      <button
        type="submit"
        disabled={disabled}
        className="flex items-center gap-1.5 border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-xs font-medium uppercase tracking-wider text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Send size={11} />
        Submit answer
      </button>
    </form>
  );
}

function ConfirmCardRenderer({
  spec,
  disabled,
}: {
  spec: ConfirmCardSpec;
  disabled: boolean;
}) {
  const { handleConfirm } = useKilnContext();
  return (
    <div className="mt-4 border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4">
      <p className="text-sm text-[var(--text-primary)]">{spec.props.message}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => handleConfirm(true, spec)}
          className="border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-xs font-medium uppercase tracking-wider text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {spec.props.confirmLabel}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => handleConfirm(false, spec)}
          className="border border-[var(--border-strong)] bg-transparent px-4 py-2 text-xs font-medium uppercase tracking-wider text-[var(--text-muted)] transition hover:border-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {spec.props.cancelLabel}
        </button>
      </div>
    </div>
  );
}

function UiSpecComponent({
  spec,
  disabled,
}: {
  spec: UiComponentSpec;
  disabled: boolean;
}) {
  if (spec.type === "ChoiceCard")
    return <ChoiceCardRenderer spec={spec} disabled={disabled} />;
  if (spec.type === "FormCard")
    return <FormCardRenderer spec={spec} disabled={disabled} />;
  if (spec.type === "ConfirmCard")
    return <ConfirmCardRenderer spec={spec} disabled={disabled} />;

  if (spec.type === "SummaryCard") {
    return (
      <div className="mt-4 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {spec.props.title}
        </p>
        <div className="mt-3 divide-y divide-[var(--border-subtle)]">
          {spec.props.sections.map((section) => (
            <div
              key={section.label}
              className="flex justify-between gap-4 py-2 first:pt-0 last:pb-0"
            >
              <span className="text-xs text-[var(--text-muted)]">
                {section.label}
              </span>
              <span className="text-xs text-[var(--text-primary)]">
                {section.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 border-l-2 border-[var(--accent)] bg-[var(--accent-surface)] px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
        {spec.props.agentName}
      </p>
      <p className="mt-1.5 text-sm text-[var(--text-primary)]">
        {spec.props.message}
      </p>
    </div>
  );
}

function UiSpecList({
  uiSpec,
  disabled,
}: {
  uiSpec: UiSpec;
  disabled: boolean;
}) {
  const specs = Array.isArray(uiSpec) ? uiSpec : [uiSpec];
  return (
    <div className="mt-3 space-y-3">
      {specs.map((spec, i) => (
        <UiSpecComponent
          key={`${spec.type}-${i}`}
          spec={spec}
          disabled={disabled}
        />
      ))}
    </div>
  );
}

/* ── Message text part components ─────────────── */

function UserTextContent() {
  const text = useAuiState((s) => {
    const part = s.part;
    return "text" in part ? part.text : "";
  });
  return (
    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
      {text}
    </p>
  );
}

function AssistantMarkdownContent() {
  return (
    <MarkdownTextPrimitive
      smooth
      className="text-sm leading-relaxed text-[var(--text-primary)] [&_h1]:mb-3 [&_h1]:font-[family-name:var(--font-barlow)] [&_h1]:text-base [&_h1]:font-bold [&_h1]:uppercase [&_h1]:tracking-wide [&_h2]:mb-2 [&_h2]:font-[family-name:var(--font-barlow)] [&_h2]:text-sm [&_h2]:font-bold [&_h2]:uppercase [&_h2]:tracking-wide [&_h3]:mb-1 [&_h3]:font-semibold [&_code]:rounded-none [&_code]:bg-[var(--bg-elevated)] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[var(--accent)] [&_code]:text-xs [&_li]:my-0.5 [&_ol]:my-2 [&_ol]:pl-5 [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-none [&_pre]:border [&_pre]:border-[var(--border-subtle)] [&_pre]:bg-[var(--bg-elevated)] [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_strong]:font-semibold [&_strong]:text-[var(--text-primary)] [&_ul]:my-2 [&_ul]:pl-5"
    />
  );
}

/* ── UserMessage ──────────────────────────────── */

function UserMessage() {
  return (
    <div className="message-enter flex justify-end px-4 py-2">
      <div className="flex max-w-[80%] flex-col items-end gap-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            You
          </span>
          <div className="flex h-5 w-5 items-center justify-center bg-[var(--accent)]">
            <User size={10} className="text-white" />
          </div>
        </div>
        <div className="border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3">
          <MessagePrimitive.Parts components={{ Text: UserTextContent }} />
        </div>
      </div>
    </div>
  );
}

/* ── AssistantMessage ─────────────────────────── */

function AssistantMessage() {
  const msg = useAuiState((s) => s.message);
  const hasTextContent = useAuiState((s) =>
    s.message.content.some(
      (part) =>
        part.type === "text" &&
        typeof part.text === "string" &&
        part.text.trim().length > 0,
    ),
  );
  const meta = getCustomMeta(msg);
  const { isPending } = useKilnContext();

  const isAgentOutput = meta.originalRole === "agent_output";
  const agentName =
    isAgentOutput && meta.agentIndex != null
      ? (AGENTS.find((a) => a.index === meta.agentIndex)?.name ?? "Specialist")
      : null;
  const hasUiSpec = Boolean(meta.uiSpec);
  const shouldRenderContentBlock = hasTextContent || hasUiSpec;

  if (!shouldRenderContentBlock) {
    return null;
  }

  return (
    <div className="message-enter flex gap-3 px-4 py-2">
      <div className="mt-0.5 shrink-0">
        <div
          className={cn(
            "flex h-6 w-6 items-center justify-center",
            isAgentOutput
              ? "border border-[var(--accent)] bg-[var(--accent-surface)]"
              : "border border-[var(--border-strong)] bg-[var(--bg-elevated)]",
          )}
        >
          {isAgentOutput ? (
            <Zap size={10} className="text-[var(--accent)]" />
          ) : (
            <Bot size={10} className="text-[var(--text-muted)]" />
          )}
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            {agentName ?? "Orchestrator"}
          </span>
          {isAgentOutput ? (
            <span className="border border-[var(--accent)] px-1.5 py-px text-[9px] uppercase tracking-wider text-[var(--accent)]">
              specialist
            </span>
          ) : null}
        </div>

        {shouldRenderContentBlock ? (
          <div
            className={cn(
              "border px-4 py-3",
              isAgentOutput
                ? "border-l-2 border-l-[var(--accent)] border-t-[var(--border-subtle)] border-r-[var(--border-subtle)] border-b-[var(--border-subtle)] bg-[var(--bg-surface)]"
                : "border-[var(--border-subtle)] bg-transparent",
            )}
          >
            {hasTextContent ? (
              <MessagePrimitive.Parts
                components={{ Text: AssistantMarkdownContent }}
              />
            ) : null}
            {meta.uiSpec ? (
              <UiSpecList uiSpec={meta.uiSpec} disabled={isPending} />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ── Composer ─────────────────────────────────── */

function KilnComposer() {
  return (
    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
      <ComposerPrimitive.Root className="flex items-end gap-2">
        <ComposerPrimitive.Input
          autoFocus
          placeholder="Describe your product idea, answer a question, or refine the scope…"
          className="flex-1 resize-none border border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none min-h-[48px] max-h-[200px]"
          rows={1}
        />
        <AuiIf condition={(s) => !s.thread.isRunning}>
          <ComposerPrimitive.Send className="flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--accent)] bg-[var(--accent)] text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
            <Send size={15} />
          </ComposerPrimitive.Send>
        </AuiIf>
        <AuiIf condition={(s) => s.thread.isRunning}>
          <ComposerPrimitive.Cancel className="flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-[var(--border-focus)] hover:text-[var(--text-primary)]">
            <Square size={13} />
          </ComposerPrimitive.Cancel>
        </AuiIf>
      </ComposerPrimitive.Root>
    </div>
  );
}

/* ── Welcome screen ───────────────────────────── */

function ThreadWelcome() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-8 px-8 py-16 text-center">
      <div className="border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
        <Bot size={32} className="text-[var(--accent)]" />
      </div>
      <div className="max-w-sm">
        <h3 className="font-[family-name:var(--font-barlow)] text-2xl font-bold uppercase tracking-wide text-[var(--text-primary)]">
          Start the conversation
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
          Describe your product idea below. Four specialist agents —
          feasibility, architecture, risk, and execution — will analyze it in
          parallel.
        </p>
      </div>
      <div className="grid w-full max-w-sm grid-cols-2 gap-2">
        {[
          "A B2B SaaS for invoice automation",
          "A mobile app for language learning",
          "An API marketplace for developers",
          "A no-code workflow builder",
        ].map((suggestion) => (
          <div
            key={suggestion}
            className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-left text-xs text-[var(--text-muted)]"
          >
            {suggestion}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Running indicator ────────────────────────── */

function RunningIndicator() {
  return (
    <div className="flex gap-3 px-4 py-2">
      <div className="mt-0.5 shrink-0">
        <div className="flex h-6 w-6 items-center justify-center border border-[var(--border-strong)] bg-[var(--bg-elevated)]">
          <Bot size={10} className="text-[var(--accent)] status-pulse" />
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Orchestrator
          </span>
        </div>
        <div className="flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="inline-block h-1.5 w-1.5 bg-[var(--accent)] status-pulse"
              style={{ animationDelay: `${i * 0.25}s` }}
            />
          ))}
          <span className="ml-2 text-xs text-[var(--text-muted)]">
            Thinking…
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── Main Thread export ───────────────────────── */

export function KilnThread() {
  return (
    <ThreadPrimitive.Root className="flex h-full min-h-0 flex-col bg-[var(--bg-base)]">
      <ThreadPrimitive.Viewport className="min-h-0 flex-1 overflow-y-auto">
        <AuiIf condition={(s) => s.thread.isEmpty}>
          <ThreadWelcome />
        </AuiIf>

        <AuiIf condition={(s) => !s.thread.isEmpty}>
          <div className="h-4" />
        </AuiIf>

        <ThreadPrimitive.Messages
          components={{
            UserMessage,
            AssistantMessage,
          }}
        />

        <AuiIf condition={(s) => s.thread.isRunning}>
          <RunningIndicator />
        </AuiIf>

        <div className="h-4" />
      </ThreadPrimitive.Viewport>

      {/* Composer: always pinned below the scroll area */}
      <div className="relative shrink-0">
        <ThreadPrimitive.ScrollToBottom asChild>
          <button
            type="button"
            className="absolute -top-9 right-4 flex h-7 w-7 items-center justify-center border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)] shadow-sm transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-0"
          >
            <ArrowDown size={13} />
          </button>
        </ThreadPrimitive.ScrollToBottom>
        <KilnComposer />
      </div>
    </ThreadPrimitive.Root>
  );
}
