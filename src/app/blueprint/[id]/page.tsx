import { notFound } from "next/navigation";
import { BlueprintWorkspace } from "@/components/blueprint/workspace";
import { getBlueprintWorkspace } from "@/db/queries";
import { requireSession } from "@/lib/session";

export default async function BlueprintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;
  const workspace = await getBlueprintWorkspace(id, session.user.id);

  if (!workspace) {
    notFound();
  }

  return (
    <main className="h-[calc(100vh-3rem)] overflow-hidden">
      <BlueprintWorkspace
        agentRuns={workspace.agentRuns}
        blueprint={workspace.blueprint}
        documents={workspace.documents}
        messages={workspace.messages}
      />
    </main>
  );
}
