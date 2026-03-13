import Link from "next/link";
import { getBlueprintHistory, getUserPreferences } from "@/db/queries";
import { PROVIDER_LABELS, type ProviderId } from "@/lib/blueprint";
import { requireSession } from "@/lib/session";

export default async function DashboardPage() {
  const session = await requireSession();
  const [history, preferences] = await Promise.all([
    getBlueprintHistory(session.user.id),
    getUserPreferences(session.user.id),
  ]);

  return (
    <main className="mx-auto w-full max-w-[1440px] px-12 py-12">
      <section className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Dashboard
            </p>
            <h1 className="mt-3 font-[family-name:var(--font-barlow)] text-[2.25rem] font-black uppercase tracking-[0.04em] text-[var(--text-primary)]">
              Blueprint history
            </h1>
            <p className="mt-4 max-w-2xl font-[family-name:var(--font-ibm-mono)] text-sm leading-7 text-[var(--text-muted)]">
              Every session stays private, resumable, and tied to the model you
              selected at creation time.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              className="border-2 border-[var(--border-strong)] bg-transparent px-6 py-3 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] transition hover:bg-[var(--bg-inverted)] hover:text-[var(--text-inverted)]"
              href="/settings"
            >
              Settings
            </Link>
            <Link
              className="border-2 border-[var(--accent)] bg-[var(--accent)] px-6 py-3 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-inverted)] transition hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
              href="/blueprint/new"
            >
              New blueprint
            </Link>
          </div>
        </div>

        <div className="mt-8 border-2 border-[var(--border-subtle)] p-4">
          <p className="font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-muted)]">
            Default model:{" "}
            <span className="font-medium text-[var(--text-primary)]">
              {preferences
                ? `${PROVIDER_LABELS[preferences.defaultProvider as ProviderId]} / ${preferences.defaultModel}`
                : "OpenAI / gpt-4o"}
            </span>
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {history.length === 0 ? (
            <div className="border-2 border-dashed border-[var(--border-subtle)] p-6">
              <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Empty state
              </p>
              <h2 className="mt-4 font-[family-name:var(--font-barlow)] text-[1.25rem] font-bold uppercase tracking-[0.04em] text-[var(--text-primary)]">
                No blueprints yet
              </h2>
              <p className="mt-4 font-[family-name:var(--font-ibm-mono)] text-sm leading-7 text-[var(--text-muted)]">
                Start a session to generate the first PRD and the file list,
                agent history, and document preview will populate automatically.
              </p>
            </div>
          ) : (
            history.map((blueprint) => (
              <Link
                className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-6 transition hover:border-[var(--accent)]"
                href={`/blueprint/${blueprint.id}`}
                key={blueprint.id}
              >
                <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  {blueprint.status}
                </p>
                <h2 className="mt-4 font-[family-name:var(--font-barlow)] text-[1.25rem] font-bold uppercase tracking-[0.04em] text-[var(--text-primary)]">
                  {blueprint.title ?? "Untitled Blueprint"}
                </h2>
                <p className="mt-4 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-muted)]">
                  {PROVIDER_LABELS[blueprint.modelProvider as ProviderId]} /{" "}
                  {blueprint.modelName}
                </p>
                <p className="mt-6 font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.04em] text-[var(--text-muted)]">
                  Updated{" "}
                  {new Intl.DateTimeFormat("en", {
                    dateStyle: "medium",
                  }).format(blueprint.updatedAt)}
                </p>
              </Link>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
