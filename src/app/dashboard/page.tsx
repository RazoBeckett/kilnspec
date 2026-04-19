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
    <main className="mx-auto max-w-6xl px-8 py-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-8">
        <div>
          <span className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
            Your workspace
          </span>
          <h1 className="mt-2 font-[family-name:var(--font-barlow)] text-4xl font-black uppercase tracking-wide text-[var(--text-primary)]">
            Blueprints
          </h1>
          {preferences ? (
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Default model:{" "}
              <span className="text-[var(--text-secondary)]">
                {PROVIDER_LABELS[preferences.defaultProvider as ProviderId]} /{" "}
                {preferences.defaultModel}
              </span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/settings"
            className="border border-[var(--border-strong)] px-4 py-2 text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)] transition hover:border-[var(--border-focus)] hover:text-[var(--text-primary)]"
          >
            Settings
          </Link>
          <Link
            href="/blueprint/new"
            className="border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-xs font-medium uppercase tracking-wider text-white transition hover:opacity-90"
          >
            New blueprint
          </Link>
        </div>
      </div>

      {/* Blueprint grid */}
      <div className="mt-8">
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-6 border border-dashed border-[var(--border-subtle)] py-20 text-center">
            <div>
              <p className="font-[family-name:var(--font-barlow)] text-xl font-bold uppercase tracking-wide text-[var(--text-primary)]">
                No blueprints yet
              </p>
              <p className="mt-2 max-w-xs text-sm leading-6 text-[var(--text-muted)]">
                Create your first session to start generating product
                specifications.
              </p>
            </div>
            <Link
              href="/blueprint/new"
              className="border border-[var(--accent)] bg-[var(--accent)] px-6 py-2.5 text-xs font-medium uppercase tracking-wider text-white transition hover:opacity-90"
            >
              Start first blueprint
            </Link>
          </div>
        ) : (
          <div className="grid gap-px border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-2 xl:grid-cols-3">
            {history.map((blueprint) => (
              <Link
                key={blueprint.id}
                href={`/blueprint/${blueprint.id}`}
                className="group flex flex-col bg-[var(--bg-surface)] p-6 transition hover:bg-[var(--bg-elevated)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    {blueprint.status}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {new Intl.DateTimeFormat("en", {
                      dateStyle: "medium",
                    }).format(blueprint.updatedAt)}
                  </span>
                </div>

                <h2 className="mt-4 font-[family-name:var(--font-barlow)] text-lg font-bold uppercase tracking-wide text-[var(--text-primary)] transition group-hover:text-[var(--accent)]">
                  {blueprint.title ?? "Untitled Blueprint"}
                </h2>

                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  {PROVIDER_LABELS[blueprint.modelProvider as ProviderId]} /{" "}
                  {blueprint.modelName}
                </p>

                <div className="mt-6 flex items-center gap-1.5">
                  <span className="h-px flex-1 bg-[var(--border-subtle)] transition group-hover:bg-[var(--accent)]" />
                  <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] transition group-hover:text-[var(--accent)]">
                    Resume →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
