import Link from "next/link";
import { createBlueprintAction } from "@/app/actions/blueprint";
import { ProviderModelForm } from "@/components/provider-model-form";
import { getUserPreferences } from "@/db/queries";
import {
  getDefaultModel,
  isModelForProvider,
  isProviderId,
} from "@/lib/blueprint";
import { requireSession } from "@/lib/session";

export default async function NewBlueprintPage() {
  const session = await requireSession();
  const preferences = await getUserPreferences(session.user.id);
  const provider =
    preferences && isProviderId(preferences.defaultProvider)
      ? preferences.defaultProvider
      : "openai";
  const model =
    preferences && isModelForProvider(provider, preferences.defaultModel)
      ? preferences.defaultModel
      : getDefaultModel(provider);

  return (
    <main className="mx-auto w-full max-w-5xl px-12 py-12">
      <section className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-8">
        <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
          New blueprint
        </p>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-[family-name:var(--font-barlow)] text-[2.25rem] font-black uppercase tracking-[0.04em] text-[var(--text-primary)]">
              Lock the model before the session starts
            </h1>
            <p className="mt-4 max-w-2xl font-[family-name:var(--font-ibm-mono)] text-sm leading-7 text-[var(--text-muted)]">
              The selected provider and model stay fixed for the blueprint so
              the conversation, agent outputs, and generated PRD stay internally
              consistent.
            </p>
          </div>
          <Link
            className="border-2 border-[var(--border-strong)] bg-transparent px-6 py-3 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] transition hover:bg-[var(--bg-inverted)] hover:text-[var(--text-inverted)]"
            href="/dashboard"
          >
            Back to dashboard
          </Link>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-6">
            <ProviderModelForm
              action={createBlueprintAction}
              initialModel={model}
              initialProvider={provider}
              note="Default preferences are applied automatically, and the model is intentionally locked once the session begins."
              submitLabel="Start blueprint session"
              titleEnabled
            />
          </div>

          <div className="border-2 border-dashed border-[var(--border-subtle)] p-6">
            <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Build order
            </p>
            <div className="mt-6 space-y-4 font-[family-name:var(--font-ibm-mono)] text-sm leading-7 text-[var(--text-muted)]">
              <p>1. Persist the blueprint shell and greet the user in chat.</p>
              <p>
                2. Capture the raw idea, then walk through the four specialist
                passes.
              </p>
              <p>
                3. Stream PRD generation into the document pane and save{" "}
                <code className="text-[var(--text-primary)]">PRD.md</code> into
                the file list.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
