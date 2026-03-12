"use client";

import * as React from "react";
import {
  DEFAULT_PROVIDER,
  MODEL_CATALOG,
  normalizeOpenAIModel,
} from "@/lib/blueprint";

interface ProviderModelFormProps {
  action: (formData: FormData) => void | Promise<void>;
  initialModel: string;
  submitLabel: string;
  titleEnabled?: boolean;
  note: string;
}

export function ProviderModelForm({
  action,
  initialModel,
  submitLabel,
  titleEnabled = false,
  note,
}: ProviderModelFormProps) {
  const [model, setModel] = React.useState(normalizeOpenAIModel(initialModel));

  return (
    <form action={action} className="space-y-6">
      <input name="provider" type="hidden" value={DEFAULT_PROVIDER} />

      {titleEnabled ? (
        <label className="grid gap-2">
          <span className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Working title
          </span>
          <input
            className="border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--border-focus)]"
            name="title"
            placeholder="Realtime product spec copilot"
            type="text"
          />
        </label>
      ) : null}

      <div className="grid gap-4">
        <label className="grid gap-2">
          <span className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
            OpenAI model
          </span>
          <select
            className="border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--border-focus)]"
            name="model"
            onChange={(event) => {
              setModel(normalizeOpenAIModel(event.target.value));
            }}
            value={model}
          >
            {MODEL_CATALOG.openai.map((modelName) => (
              <option key={modelName} value={modelName}>
                {modelName}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="border-2 border-dashed border-[var(--border-subtle)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-muted)]">
        {note}
      </p>

      <button
        className="border-2 border-[var(--accent)] bg-[var(--accent)] px-6 py-3 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-inverted)] transition hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
        type="submit"
      >
        {submitLabel}
      </button>
    </form>
  );
}
