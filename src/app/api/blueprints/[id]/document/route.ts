import { Result, TaggedError } from "better-result";
import { getBlueprintWorkspace } from "@/db/queries";
import { getSessionFromHeaders } from "@/lib/session";

class NotFoundError extends TaggedError("NotFoundError")<{
  message: string;
}>() {}

export async function GET(
  request: Request,
  context: {
    params: Promise<{ id: string }>;
  },
) {
  const session = await getSessionFromHeaders(request.headers);

  if (!session?.user) {
    return Response.json({ error: "Sign in required." }, { status: 401 });
  }

  const { id } = await context.params;
  const workspace = await getBlueprintWorkspace(id, session.user.id);
  const documentResult = workspace?.documents[0]
    ? Result.ok(workspace.documents[0])
    : Result.err(new NotFoundError({ message: "Document not found." }));

  return Result.match(documentResult, {
    ok: (document) =>
      new Response(document.content, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${document.filename}"`,
          "Cache-Control": "no-store",
        },
      }),
    err: (error) =>
      Response.json(
        {
          error: NotFoundError.is(error)
            ? error.message
            : "Document unavailable.",
        },
        { status: 404 },
      ),
  });
}
