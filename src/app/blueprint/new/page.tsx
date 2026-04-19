import Link from "next/link";
import { createBlueprintAction } from "@/app/actions/blueprint";
import { ProviderModelForm } from "@/components/provider-model-form";
import { getUserPreferences } from "@/db/queries";
import {
  getDefaultModel,
  getProviderFromModel,
  normalizeModelName,
} from "@/lib/blueprint";
import { requireSession } from "@/lib/session";

const BUILD_ORDER = [
  "Persist the blueprint and greet the user in the chat panel.",
  "Capture the raw idea, then walk it through the four specialist passes.",
  "Stream PRD generation into the document pane and save PRD.md to the file list.",
];

export default async function NewBlueprintPage() {
  const session = await requireSession();
  const preferences = await getUserPreferences(session.user.id);
  const model = preferences
    ? normalizeModelName(
        getProviderFromModel(preferences.defaultModel),
        preferences.defaultModel,
      )
    : getDefaultModel();

  return (
    <main className="mx-auto max-w-4xl px-8 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-8">
        <div>
          <span className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
            New blueprint
          </span>
          <h1 className="mt-2 font-[family-name:var(--font-barlow)] text-4xl font-black uppercase tracking-wide text-[var(--text-primary)]">
            Lock the model
          </h1>
          <p className="mt-2 max-w-lg text-xs leading-5 text-[var(--text-muted)]">
            The selected model stays fixed for the entire blueprint so the
            conversation, agent outputs, and generated PRD stay internally
            consistent.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="border border-[var(--border-strong)] px-4 py-2 text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)] transition hover:border-[var(--border-focus)] hover:text-[var(--text-primary)]"
        >
          ← Dashboard
        </Link>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_320px]">
        {/* Model form */}
        <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <ProviderModelForm
            action={createBlueprintAction}
            initialModel={model}
            note="Select a provider and model. Set GROQ_API_KEY or OPENAI_API_KEY in your environment. The selected model powers the full specialist workflow."
            submitLabel="Start blueprint session"
            titleEnabled
          />
        </div>

        {/* Build order info */}
        <div className="border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <p className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
            Build order
          </p>
          <ol className="mt-5 space-y-4">
            {BUILD_ORDER.map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="font-[family-name:var(--font-barlow)] text-base font-black tabular-nums text-[var(--accent)] leading-none shrink-0">
                  {i + 1}
                </span>
                <p className="text-xs leading-5 text-[var(--text-muted)]">
                  {step}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </main>
  );
}
