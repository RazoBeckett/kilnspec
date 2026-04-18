"use client";

import type * as React from "react";

/**
 * Legacy suggestion chip – kept for backward compatibility.
 * New code should use `PromptSuggestions` from `@/components/ui/prompt-suggestions`.
 */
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
      className="border-2 border-[var(--border-subtle)] bg-transparent px-3 py-2 font-mono text-xs text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}
