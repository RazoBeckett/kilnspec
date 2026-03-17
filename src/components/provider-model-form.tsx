"use client";

import * as React from "react";
import {
  GROQ_MODELS,
  getProviderFromModel,
  MODEL_CATALOG,
  type ModelName,
  normalizeModelName,
  OPENAI_MODELS,
  PROVIDER_LABELS,
  type ProviderId,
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
  const [provider, setProvider] = React.useState<ProviderId>(
    getProviderFromModel(initialModel),
  );
  const [model, setModel] = React.useState<ModelName>(
    normalizeModelName(provider, initialModel),
  );

  const handleProviderChange = (newProvider: ProviderId) => {
    setProvider(newProvider);
    const defaultModel: ModelName =
      newProvider === "groq" ? "llama-3.1-8b-instant" : "gpt-5-mini";
    setModel(defaultModel);
  };

  const providers = Object.keys(MODEL_CATALOG) as ProviderId[];

  return (
    <form action={action} className="space-y-6">
      <input name="provider" type="hidden" value={provider} />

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
            Provider
          </span>
          <select
            className="border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--border-focus)]"
            onChange={(event) => {
              handleProviderChange(event.target.value as ProviderId);
            }}
            value={provider}
          >
            {providers.map((p) => (
              <option key={p} value={p}>
                {PROVIDER_LABELS[p]}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-2">
          <span className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Model
          </span>
          <select
            className="border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--border-focus)]"
            name="model"
            onChange={(event) => {
              setModel(event.target.value as ModelName);
            }}
            value={model}
          >
            {provider === "groq"
              ? GROQ_MODELS.map((modelName) => (
                  <option key={modelName} value={modelName}>
                    {modelName}
                  </option>
                ))
              : OPENAI_MODELS.map((modelName) => (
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
