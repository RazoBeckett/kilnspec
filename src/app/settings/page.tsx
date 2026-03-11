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
    <main className="mx-auto w-full max-w-4xl px-4 py-8 lg:px-6">
      <section className="rounded-[2.2rem] border border-[color:var(--border-strong)] bg-[color:var(--panel)] p-6 shadow-[0_24px_80px_rgba(5,8,18,0.12)] lg:p-8">
        <p className="text-xs uppercase tracking-[0.28em] text-[color:var(--muted-foreground)]">
          Settings
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl text-[color:var(--foreground)]">
          Default model preferences
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[color:var(--muted-foreground)]">
          New sessions preload these values so the start flow stays fast and
          consistent.
        </p>

        <div className="mt-8 rounded-[2rem] border border-[color:var(--border-strong)] bg-[color:var(--panel-strong)] p-6">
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
