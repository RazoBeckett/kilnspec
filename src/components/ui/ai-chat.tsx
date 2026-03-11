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
      className={`flex-1 space-y-4 overflow-y-auto px-5 py-5 ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export function ChatMessageCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`w-full px-1 py-1 ${className}`.trim()}>{children}</div>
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
      className={`border-t border-white/8 bg-black/10 p-4 backdrop-blur ${className}`.trim()}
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
      className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/65 transition hover:border-[color:var(--accent)] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}
