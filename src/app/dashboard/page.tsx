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
    <main className="mx-auto w-full max-w-7xl px-4 py-8 lg:px-6">
      <section className="rounded-[2.2rem] border border-[color:var(--border-strong)] bg-[color:var(--panel)] p-6 shadow-[0_24px_80px_rgba(5,8,18,0.12)] lg:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-[color:var(--muted-foreground)]">
              Dashboard
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl text-[color:var(--foreground)]">
              Blueprint history
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[color:var(--muted-foreground)]">
              Every session stays private, resumable, and tied to the model you
              selected at creation time.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              className="rounded-full border border-[color:var(--border-strong)] px-4 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-[color:var(--accent)]"
              href="/settings"
            >
              Settings
            </Link>
            <Link
              className="rounded-full bg-[color:var(--accent)] px-4 py-3 text-sm font-semibold text-[color:var(--accent-foreground)] transition hover:brightness-110"
              href="/blueprint/new"
            >
              New blueprint
            </Link>
          </div>
        </div>

        <div className="mt-6 rounded-[1.6rem] border border-dashed border-[color:var(--border)] bg-[color:var(--panel-strong)] px-4 py-4 text-sm text-[color:var(--muted-foreground)]">
          Default model:{" "}
          <span className="font-semibold text-[color:var(--foreground)]">
            {preferences
              ? `${PROVIDER_LABELS[preferences.defaultProvider as ProviderId]} / ${preferences.defaultModel}`
              : "OpenAI / gpt-4o"}
          </span>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {history.length === 0 ? (
            <div className="rounded-[2rem] border border-dashed border-[color:var(--border)] bg-[color:var(--panel-strong)] p-6">
              <p className="text-xs uppercase tracking-[0.28em] text-[color:var(--muted-foreground)]">
                Empty state
              </p>
              <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl text-[color:var(--foreground)]">
                No blueprints yet
              </h2>
              <p className="mt-3 text-sm leading-7 text-[color:var(--muted-foreground)]">
                Start a session to generate the first PRD and the file list,
                agent history, and document preview will populate automatically.
              </p>
            </div>
          ) : (
            history.map((blueprint) => (
              <Link
                className="rounded-[2rem] border border-[color:var(--border-strong)] bg-[color:var(--panel-strong)] p-6 transition hover:-translate-y-0.5 hover:border-[color:var(--accent)]"
                href={`/blueprint/${blueprint.id}`}
                key={blueprint.id}
              >
                <p className="text-xs uppercase tracking-[0.28em] text-[color:var(--muted-foreground)]">
                  {blueprint.status}
                </p>
                <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl text-[color:var(--foreground)]">
                  {blueprint.title ?? "Untitled Blueprint"}
                </h2>
                <p className="mt-4 text-sm text-[color:var(--muted-foreground)]">
                  {PROVIDER_LABELS[blueprint.modelProvider as ProviderId]} /{" "}
                  {blueprint.modelName}
                </p>
                <p className="mt-6 text-xs uppercase tracking-[0.24em] text-[color:var(--muted-foreground)]">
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
