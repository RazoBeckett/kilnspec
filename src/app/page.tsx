import { headers } from "next/headers";
import Link from "next/link";
import { auth } from "@/lib/auth";

export default async function Home() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return (
    <main className="mx-auto w-full max-w-[1440px] px-12 py-16">
      {/* Hero Section - Inverted */}
      <section className="border-2 border-[var(--border-strong)] bg-[var(--bg-inverted)] px-12 py-16">
        <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
          Structured product discovery
        </p>
        <h1 className="mt-6 max-w-4xl font-[family-name:var(--font-barlow)] text-[clamp(4rem,8vw,7rem)] font-black uppercase leading-[0.9] tracking-[0.08em] text-[var(--text-inverted)]">
          Turn a raw idea into a blueprint you can build from immediately
        </h1>
        <p className="mt-8 max-w-xl font-[family-name:var(--font-ibm-mono)] text-base leading-8 text-[var(--text-muted)]">
          KilnSpec runs each concept through feasibility, architecture, risk,
          and execution passes on OpenAI models, then writes the PRD live while
          the conversation is still fresh.
        </p>

        <div className="mt-12 flex flex-wrap gap-4">
          <Link
            className="border-2 border-[var(--accent)] bg-[var(--accent)] px-6 py-3 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-inverted)] transition hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
            href={session?.user ? "/blueprint/new" : "/auth/sign-up"}
          >
            {session?.user ? "Start a blueprint" : "Create account"}
          </Link>
          <Link
            className="border-2 border-[var(--text-inverted)] bg-transparent px-6 py-3 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-inverted)] transition hover:bg-[var(--text-inverted)] hover:text-[var(--bg-inverted)]"
            href={session?.user ? "/dashboard" : "/auth/sign-in"}
          >
            {session?.user ? "Open dashboard" : "Sign in"}
          </Link>
        </div>
      </section>

      {/* Agent Overview Section - Cream */}
      <section className="mt-0 border-2 border-t-0 border-[var(--border-strong)] bg-[var(--bg-primary)] px-12 py-12">
        <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
          Specialist agents
        </p>
        <h2 className="mt-4 font-[family-name:var(--font-barlow)] text-[2.25rem] font-black uppercase tracking-[0.04em] text-[var(--text-primary)]">
          Four passes. One document.
        </h2>

        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              name: "Feasibility Analyst",
              description: "Checks buildability and blockers",
            },
            {
              name: "Architecture Planner",
              description: "Maps stack, modules, and data",
            },
            {
              name: "Risk Analyst",
              description: "Flags cost and scope risk",
            },
            {
              name: "Execution Planner",
              description: "Breaks the work into phases",
            },
          ].map((agent) => (
            <div
              className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-6"
              key={agent.name}
            >
              <div className="flex items-center gap-3">
                <span className="inline-block h-2 w-2 bg-[var(--status-idle)]" />
                <span className="font-[family-name:var(--font-barlow)] text-[13px] font-bold uppercase tracking-[0.04em] text-[var(--text-primary)]">
                  {agent.name}
                </span>
              </div>
              <p className="mt-3 font-[family-name:var(--font-ibm-mono)] text-xs text-[var(--text-muted)]">
                {agent.description}
              </p>
              <span className="mt-4 inline-block font-[family-name:var(--font-ibm-mono)] text-[11px] uppercase tracking-[0.04em] text-[var(--text-muted)]">
                Ready
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Workspace Preview Section */}
      <section className="mt-0 border-2 border-t-0 border-[var(--border-strong)] bg-[var(--bg-primary)] px-12 py-12">
        <p className="max-w-2xl border-l-2 border-[var(--border-strong)] pl-6 font-[family-name:var(--font-ibm-mono)] text-sm leading-7 text-[var(--text-muted)]">
          The workspace follows the exact three-panel flow from the PRD: live
          agent rail, chat orchestration in the middle, and a document preview
          that writes into{" "}
          <code className="text-[var(--text-primary)]">PRD.md</code> on the
          right.
        </p>
      </section>
    </main>
  );
}
