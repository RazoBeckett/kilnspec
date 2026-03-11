"use client";

import * as React from "react";
import {
  MODEL_CATALOG,
  PROVIDER_LABELS,
  type ProviderId,
} from "@/lib/blueprint";

interface ProviderModelFormProps {
  action: (formData: FormData) => void | Promise<void>;
  initialProvider: ProviderId;
  initialModel: string;
  submitLabel: string;
  titleEnabled?: boolean;
  note: string;
}

export function ProviderModelForm({
  action,
  initialProvider,
  initialModel,
  submitLabel,
  titleEnabled = false,
  note,
}: ProviderModelFormProps) {
  const [provider, setProvider] = React.useState<ProviderId>(initialProvider);
  const [model, setModel] = React.useState(initialModel);

  React.useEffect(() => {
    if (!MODEL_CATALOG[provider].includes(model as never)) {
      setModel(MODEL_CATALOG[provider][0]);
    }
  }, [model, provider]);

  return (
    <form action={action} className="space-y-6">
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

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2">
          <span className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Provider
          </span>
          <select
            className="border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--border-focus)]"
            name="provider"
            onChange={(event) => {
              const nextProvider = event.target.value as ProviderId;
              setProvider(nextProvider);
              setModel(MODEL_CATALOG[nextProvider][0]);
            }}
            value={provider}
          >
            {Object.keys(MODEL_CATALOG).map((providerId) => (
              <option key={providerId} value={providerId}>
                {PROVIDER_LABELS[providerId as ProviderId]}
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
              setModel(event.target.value);
            }}
            value={model}
          >
            {MODEL_CATALOG[provider].map((modelName) => (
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
