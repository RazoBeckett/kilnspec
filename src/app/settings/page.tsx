import { savePreferencesAction } from "@/app/actions/blueprint";
import { AccountSettingsForm } from "@/components/account-settings-form";
import { ProviderModelForm } from "@/components/provider-model-form";
import { getUserPreferences } from "@/db/queries";
import {
  getDefaultModel,
  getProviderFromModel,
  normalizeModelName,
} from "@/lib/blueprint";
import { requireSession } from "@/lib/session";

export default async function SettingsPage() {
  const session = await requireSession();
  const preferences = await getUserPreferences(session.user.id);
  const model = preferences
    ? normalizeModelName(
        getProviderFromModel(preferences.defaultModel),
        preferences.defaultModel,
      )
    : getDefaultModel();

  return (
    <main className="mx-auto max-w-3xl px-8 py-12">
      <div className="border-b border-[var(--border-subtle)] pb-8">
        <span className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
          Configuration
        </span>
        <h1 className="mt-2 font-[family-name:var(--font-barlow)] text-4xl font-black uppercase tracking-wide text-[var(--text-primary)]">
          Settings
        </h1>
      </div>

      {/* Account */}
      <section className="mt-8 border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="font-[family-name:var(--font-barlow)] text-lg font-bold uppercase tracking-wide text-[var(--text-primary)]">
          Account
        </h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Manage your profile information.
        </p>
        <div className="mt-6">
          <AccountSettingsForm
            initialEmail={session.user.email}
            initialName={session.user.name ?? ""}
          />
        </div>
      </section>

      {/* Model Preferences */}
      <section className="mt-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="font-[family-name:var(--font-barlow)] text-lg font-bold uppercase tracking-wide text-[var(--text-primary)]">
          Default model
        </h2>
        <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
          New sessions preload these values so the start flow stays fast.
        </p>
        <div className="mt-6">
          <ProviderModelForm
            action={savePreferencesAction}
            initialModel={model}
            note="This saves the default provider and model for new blueprints. Existing blueprints keep the model they were created with."
            submitLabel="Save preferences"
          />
        </div>
      </section>
    </main>
  );
}
