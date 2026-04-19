import Link from "next/link";
import { getOptionalSession } from "@/lib/session";

const AGENTS = [
  {
    index: "01",
    name: "Feasibility Analyst",
    label: "Can it be built?",
    description:
      "Assesses technical buildability, market timing, and structural blockers before a single line gets written.",
  },
  {
    index: "02",
    name: "Architecture Planner",
    label: "How is it structured?",
    description:
      "Maps the system architecture, data flows, module boundaries, and the stack that supports them.",
  },
  {
    index: "03",
    name: "Risk Analyst",
    label: "What could go wrong?",
    description:
      "Flags cost overruns, scope creep, integration failures, and regulatory landmines before they surface.",
  },
  {
    index: "04",
    name: "Execution Planner",
    label: "What gets built first?",
    description:
      "Sequences the work into phases, surfaces the critical path, and estimates delivery milestones.",
  },
];

const STEPS = [
  {
    n: "1",
    title: "Describe the idea",
    body: "Start with a raw product concept — no formality required.",
  },
  {
    n: "2",
    title: "Specialists analyze",
    body: "Four agents run in parallel, each interrogating your concept from a different axis.",
  },
  {
    n: "3",
    title: "Answer follow-ups",
    body: "The orchestrator surfaces the highest-impact gaps and asks targeted questions.",
  },
  {
    n: "4",
    title: "Generate the PRD",
    body: "Once the critical questions are resolved, stream the full document into the preview pane.",
  },
];

export default async function Home() {
  const session = await getOptionalSession();

  return (
    <main>
      {/* ── Hero ──────────────────────────────── */}
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-6xl px-8 py-20 md:py-28">
          <div className="flex flex-col gap-3">
            <span className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
              Structured product discovery
            </span>
            <h1 className="max-w-3xl font-[family-name:var(--font-barlow)] text-[clamp(3rem,7vw,6rem)] font-black uppercase leading-[0.92] tracking-[0.02em] text-[var(--text-primary)]">
              Turn a raw idea into a blueprint you can ship from
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-7 text-[var(--text-muted)]">
              KilnSpec runs your product concept through four specialist AI
              agents — feasibility, architecture, risk, and execution — in
              parallel, then generates a production-ready PRD while the
              conversation is still live.
            </p>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href={session?.user ? "/blueprint/new" : "/auth/sign-up"}
              className="border border-[var(--accent)] bg-[var(--accent)] px-6 py-3 text-sm font-medium uppercase tracking-wider text-white transition hover:opacity-90"
            >
              {session?.user ? "New blueprint" : "Get started free"}
            </Link>
            <Link
              href={session?.user ? "/dashboard" : "/auth/sign-in"}
              className="border border-[var(--border-strong)] bg-transparent px-6 py-3 text-sm font-medium uppercase tracking-wider text-[var(--text-primary)] transition hover:border-[var(--border-focus)] hover:text-[var(--accent)]"
            >
              {session?.user ? "Open dashboard" : "Sign in"}
            </Link>
          </div>
        </div>
      </section>

      {/* ── Agent grid ────────────────────────── */}
      <section className="border-b border-[var(--border-subtle)]">
        <div className="mx-auto max-w-6xl px-8 py-16">
          <div className="mb-10 flex items-end justify-between gap-4">
            <div>
              <span className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
                Specialist agents
              </span>
              <h2 className="mt-2 font-[family-name:var(--font-barlow)] text-3xl font-black uppercase tracking-wide text-[var(--text-primary)]">
                Four passes. One document.
              </h2>
            </div>
            <span className="hidden text-xs text-[var(--text-muted)] sm:block">
              Run in parallel on every session
            </span>
          </div>

          <div className="grid gap-px border border-[var(--border-subtle)] bg-[var(--border-subtle)] md:grid-cols-2 lg:grid-cols-4">
            {AGENTS.map((agent) => (
              <div
                key={agent.index}
                className="flex flex-col gap-4 bg-[var(--bg-surface)] p-6 transition hover:bg-[var(--bg-elevated)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-[family-name:var(--font-barlow)] text-4xl font-black tabular-nums text-[var(--border-strong)] leading-none">
                    {agent.index}
                  </span>
                  <span className="mt-1 inline-block h-2 w-2 bg-[var(--status-idle)]" />
                </div>
                <div>
                  <p className="font-[family-name:var(--font-barlow)] text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]">
                    {agent.name}
                  </p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wider text-[var(--accent)]">
                    {agent.label}
                  </p>
                </div>
                <p className="mt-auto text-xs leading-5 text-[var(--text-muted)]">
                  {agent.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ──────────────────────── */}
      <section className="border-b border-[var(--border-subtle)]">
        <div className="mx-auto max-w-6xl px-8 py-16">
          <span className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
            How it works
          </span>
          <h2 className="mt-2 font-[family-name:var(--font-barlow)] text-3xl font-black uppercase tracking-wide text-[var(--text-primary)]">
            From idea to PRD in minutes
          </h2>

          <div className="mt-10 grid gap-px border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <div key={step.n} className="bg-[var(--bg-surface)] p-6">
                <span className="font-[family-name:var(--font-barlow)] text-3xl font-black tabular-nums text-[var(--accent)] leading-none">
                  {step.n}
                </span>
                <p className="mt-3 font-[family-name:var(--font-barlow)] text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]">
                  {step.title}
                </p>
                <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────── */}
      <section className="bg-[var(--bg-elevated)]">
        <div className="mx-auto max-w-6xl px-8 py-16">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-[family-name:var(--font-barlow)] text-2xl font-black uppercase tracking-wide text-[var(--text-primary)]">
                Ready to build?
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                No credit card required to start.
              </p>
            </div>
            <Link
              href={session?.user ? "/blueprint/new" : "/auth/sign-up"}
              className="w-fit border border-[var(--accent)] bg-[var(--accent)] px-8 py-3 text-sm font-medium uppercase tracking-wider text-white transition hover:opacity-90"
            >
              {session?.user ? "Start a blueprint" : "Create free account"}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
