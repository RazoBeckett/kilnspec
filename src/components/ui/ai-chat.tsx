"use client";

import type * as React from "react";

export function Conversation({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex min-h-0 flex-1 flex-col overflow-hidden ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export function ConversationContent({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex-1 space-y-4 overflow-y-auto px-6 py-6 ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export function ChatMessageCard({
  children,
  role,
  agentIndex: _agentIndex,
}: {
  children: React.ReactNode;
  role: "user" | "assistant" | "agent_output" | string;
  agentIndex?: number | null;
}) {
  if (role === "user") {
    return (
      <div className="message-enter ml-auto max-w-[85%] border-2 border-[var(--border-strong)] bg-[var(--bg-inverted)] px-5 py-4 text-[var(--text-inverted)]">
        {children}
      </div>
    );
  }

  if (role === "agent_output") {
    return (
      <div className="message-enter max-w-[92%] border-2 border-[var(--border-strong)] border-l-4 border-l-[var(--accent)] bg-[var(--bg-agent-output)] px-5 py-4 text-[var(--text-primary)]">
        {children}
      </div>
    );
  }

  return (
    <div className="message-enter max-w-[92%] border-l-[3px] border-[var(--border-strong)] bg-transparent pl-4 text-[var(--text-primary)]">
      {children}
    </div>
  );
}

export function PromptComposer({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`border-t-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-4 ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export function SuggestionChip({
  children,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      className="border-2 border-[var(--border-subtle)] bg-transparent px-3 py-2 font-[family-name:var(--font-ibm-mono)] text-xs text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}
