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
          <span className="text-xs uppercase tracking-[0.28em] text-[color:var(--muted-foreground)]">
            Working title
          </span>
          <input
            className="rounded-2xl border border-[color:var(--border-strong)] bg-[color:var(--panel-strong)] px-4 py-3 text-sm text-[color:var(--foreground)] outline-none transition focus:border-[color:var(--accent)]"
            name="title"
            placeholder="Realtime product spec copilot"
            type="text"
          />
        </label>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2">
          <span className="text-xs uppercase tracking-[0.28em] text-[color:var(--muted-foreground)]">
            Provider
          </span>
          <select
            className="rounded-2xl border border-[color:var(--border-strong)] bg-[color:var(--panel-strong)] px-4 py-3 text-sm text-[color:var(--foreground)] outline-none transition focus:border-[color:var(--accent)]"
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
          <span className="text-xs uppercase tracking-[0.28em] text-[color:var(--muted-foreground)]">
            Model
          </span>
          <select
            className="rounded-2xl border border-[color:var(--border-strong)] bg-[color:var(--panel-strong)] px-4 py-3 text-sm text-[color:var(--foreground)] outline-none transition focus:border-[color:var(--accent)]"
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

      <p className="rounded-2xl border border-dashed border-[color:var(--border)] px-4 py-3 text-sm text-[color:var(--muted-foreground)]">
        {note}
      </p>

      <button
        className="inline-flex items-center rounded-full bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-[color:var(--accent-foreground)] transition hover:brightness-110"
        type="submit"
      >
        {submitLabel}
      </button>
    </form>
  );
}
