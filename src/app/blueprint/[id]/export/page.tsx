import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdownRenderer } from "@/components/ui/markdown-renderer";
import { getBlueprintWorkspace } from "@/db/queries";
import { requireSession } from "@/lib/session";

export default async function ExportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;
  const workspace = await getBlueprintWorkspace(id, session.user.id);

  if (!workspace || !workspace.documents[0]) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 lg:px-6">
      <section className="rounded-[2.2rem] border border-[color:var(--border-strong)] bg-[color:var(--panel)] p-6 shadow-[0_24px_80px_rgba(5,8,18,0.12)] lg:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-[color:var(--muted-foreground)]">
              Export
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl text-[color:var(--foreground)]">
              {workspace.documents[0].filename}
            </h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              className="rounded-full border border-[color:var(--border-strong)] px-4 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-[color:var(--accent)]"
              href={`/api/blueprints/${workspace.blueprint.id}/document`}
            >
              Download Markdown
            </a>
            <Link
              className="rounded-full bg-[color:var(--accent)] px-4 py-3 text-sm font-semibold text-[color:var(--accent-foreground)] transition hover:brightness-110"
              href={`/blueprint/${workspace.blueprint.id}`}
            >
              Back to session
            </Link>
          </div>
        </div>

        <div className="mt-8 rounded-[2rem] border border-[color:var(--border-strong)] bg-[color:var(--panel-strong)] p-6 print:border-none print:bg-white">
          <MarkdownRenderer>{workspace.documents[0].content}</MarkdownRenderer>
        </div>
      </section>
    </main>
  );
}
