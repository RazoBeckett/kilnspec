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
    <main className="mx-auto w-full max-w-5xl px-4 py-8 lg:px-6">
      <section className="rounded-[2.4rem] border border-[color:var(--border-strong)] bg-[color:var(--panel)] p-6 shadow-[0_24px_80px_rgba(5,8,18,0.12)] lg:p-8">
        <p className="text-xs uppercase tracking-[0.28em] text-[color:var(--muted-foreground)]">
          New blueprint
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-4xl text-[color:var(--foreground)]">
              Lock the model before the session starts
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[color:var(--muted-foreground)]">
              The selected provider and model stay fixed for the blueprint so
              the conversation, agent outputs, and generated PRD stay internally
              consistent.
            </p>
          </div>
          <Link
            className="rounded-full border border-[color:var(--border-strong)] px-4 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-[color:var(--accent)]"
            href="/dashboard"
          >
            Back to dashboard
          </Link>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[2rem] border border-[color:var(--border-strong)] bg-[color:var(--panel-strong)] p-6">
            <ProviderModelForm
              action={createBlueprintAction}
              initialModel={model}
              initialProvider={provider}
              note="Default preferences are applied automatically, and the model is intentionally locked once the session begins."
              submitLabel="Start blueprint session"
              titleEnabled
            />
          </div>

          <div className="rounded-[2rem] border border-dashed border-[color:var(--border)] bg-[color:var(--panel-strong)] p-6">
            <p className="text-xs uppercase tracking-[0.28em] text-[color:var(--muted-foreground)]">
              Build order
            </p>
            <div className="mt-4 grid gap-3 text-sm leading-7 text-[color:var(--muted-foreground)]">
              <p>1. Persist the blueprint shell and greet the user in chat.</p>
              <p>
                2. Capture the raw idea, then walk through the four specialist
                passes.
              </p>
              <p>
                3. Stream PRD generation into the document pane and save
                `PRD.md` into the file list.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
