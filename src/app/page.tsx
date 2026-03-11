import { headers } from "next/headers";
import Link from "next/link";
import { auth } from "@/lib/auth";

export default async function Home() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 lg:px-6">
      <section className="overflow-hidden rounded-[2.6rem] border border-[color:var(--border-strong)] bg-[color:var(--panel)] p-6 shadow-[0_24px_80px_rgba(5,8,18,0.12)] lg:p-8">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-[color:var(--muted-foreground)]">
              Structured product discovery
            </p>
            <h1 className="mt-4 max-w-4xl font-[family-name:var(--font-display)] text-5xl leading-[0.95] text-[color:var(--foreground)] lg:text-7xl">
              Turn a raw idea into a blueprint you can build from immediately.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-[color:var(--muted-foreground)]">
              KilnSpec runs each concept through feasibility, architecture,
              risk, and execution passes, then writes the PRD live while the
              conversation is still fresh.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                className="rounded-full bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-[color:var(--accent-foreground)] transition hover:brightness-110"
                href={session?.user ? "/blueprint/new" : "/auth/sign-up"}
              >
                {session?.user ? "Start a blueprint" : "Create account"}
              </Link>
              <Link
                className="rounded-full border border-[color:var(--border-strong)] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-[color:var(--accent)]"
                href={session?.user ? "/dashboard" : "/auth/sign-in"}
              >
                {session?.user ? "Open dashboard" : "Sign in"}
              </Link>
            </div>
          </div>

          <div className="rounded-[2rem] border border-[color:var(--border-strong)] bg-[color:var(--panel-strong)] p-5">
            <div className="grid gap-3">
              {[
                "Feasibility Analyst",
                "Architecture Planner",
                "Risk Analyst",
                "Execution Planner",
              ].map((agent, index) => (
                <div
                  className="rounded-[1.4rem] border border-[color:var(--border-strong)] bg-[color:var(--surface-soft)] px-4 py-4"
                  key={agent}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[color:var(--foreground)]">
                        {agent}
                      </p>
                      <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">
                        {index === 0
                          ? "Checks buildability and blockers"
                          : index === 1
                            ? "Maps stack, modules, and data"
                            : index === 2
                              ? "Flags cost and scope risk"
                              : "Breaks the work into phases"}
                      </p>
                    </div>
                    <span className="rounded-full border border-[color:var(--border)] px-2 py-1 text-[10px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">
                      Ready
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-[1.6rem] border border-dashed border-[color:var(--border)] px-4 py-5 text-sm text-[color:var(--muted-foreground)]">
              The workspace follows the exact three-panel flow from the PRD:
              live agent rail, chat orchestration in the middle, and a document
              preview that writes into `PRD.md` on the right.
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
