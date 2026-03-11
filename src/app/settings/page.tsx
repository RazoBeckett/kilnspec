import { savePreferencesAction } from "@/app/actions/blueprint";
import { ProviderModelForm } from "@/components/provider-model-form";
import { getUserPreferences } from "@/db/queries";
import {
  getDefaultModel,
  isModelForProvider,
  isProviderId,
} from "@/lib/blueprint";
import { requireSession } from "@/lib/session";

export default async function SettingsPage() {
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
    <main className="mx-auto w-full max-w-4xl px-12 py-12">
      <section className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-8">
        <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
          Settings
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-barlow)] text-[2.25rem] font-black uppercase tracking-[0.04em] text-[var(--text-primary)]">
          Default model preferences
        </h1>
        <p className="mt-4 max-w-2xl font-[family-name:var(--font-ibm-mono)] text-sm leading-7 text-[var(--text-muted)]">
          New sessions preload these values so the start flow stays fast and
          consistent.
        </p>

        <div className="mt-8 border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-6">
          <ProviderModelForm
            action={savePreferencesAction}
            initialModel={model}
            initialProvider={provider}
            note="The saved default only pre-fills new sessions. Existing blueprints keep the model they were created with."
            submitLabel="Save preferences"
          />
        </div>
      </section>
    </main>
  );
}
