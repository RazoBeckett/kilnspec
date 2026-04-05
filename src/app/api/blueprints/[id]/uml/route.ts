import { Result, TaggedError } from "better-result";
import { db } from "@/db";
import { getBlueprintWorkspace } from "@/db/queries";
import { documents } from "@/db/schema";
import { getSessionFromHeaders } from "@/lib/session";
import {
  generateAllUMLDiagrams,
  getStoredUMLDiagrams,
} from "@/lib/uml-generator";

class UnauthorizedError extends TaggedError("UnauthorizedError")<{
  message: string;
}>() {}
class NotFoundError extends TaggedError("NotFoundError")<{
  message: string;
}>() {}

type AuthorizedWorkspace = NonNullable<
  Awaited<ReturnType<typeof getBlueprintWorkspace>>
>;

async function getAuthorizedWorkspace(
  blueprintId: string,
  request: Request,
): Promise<Result<AuthorizedWorkspace, UnauthorizedError | NotFoundError>> {
  const session = await getSessionFromHeaders(request.headers);

  if (!session?.user) {
    return Result.err<AuthorizedWorkspace, UnauthorizedError | NotFoundError>(
      new UnauthorizedError({ message: "Sign in required." }),
    );
  }

  const workspace = await getBlueprintWorkspace(blueprintId, session.user.id);

  if (!workspace) {
    return Result.err<AuthorizedWorkspace, UnauthorizedError | NotFoundError>(
      new NotFoundError({ message: "Blueprint not found." }),
    );
  }

  return Result.ok(workspace) as Result<
    AuthorizedWorkspace,
    UnauthorizedError | NotFoundError
  >;
}

function extractContextFromMessages(workspace: AuthorizedWorkspace) {
  const architecturePlan = workspace.agentRuns
    .filter((run) => run.agentIndex === 3)
    .map((run) => run.output || "")
    .join("\n\n");

  const executionRoadmap = workspace.agentRuns
    .filter((run) => run.agentIndex === 2)
    .map((run) => run.output || "")
    .join("\n\n");

  const clarifiedRequirements = workspace.documents.find(
    (doc) => doc.docType === "prd",
  )?.content
    ? workspace.documents.find((doc) => doc.docType === "prd")?.content
    : workspace.messages
        .filter((msg) => msg.role === "assistant")
        .map((msg) => msg.content)
        .join("\n\n");

  return {
    architecturePlan: architecturePlan || "No architecture plan generated yet.",
    executionRoadmap: executionRoadmap || "No execution roadmap generated yet.",
    clarifiedRequirements:
      clarifiedRequirements || "No requirements clarified yet.",
  };
}

export async function GET(
  _request: Request,
  context: {
    params: Promise<{ id: string }>;
  },
): Promise<Response> {
  const { id } = await context.params;
  const workspaceResult = await getAuthorizedWorkspace(id, _request);

  if (Result.isError(workspaceResult)) {
    if (UnauthorizedError.is(workspaceResult.error)) {
      return Response.json(
        { error: workspaceResult.error.message },
        { status: 401 },
      );
    }

    return Response.json(
      {
        error: NotFoundError.is(workspaceResult.error)
          ? workspaceResult.error.message
          : "Not found.",
      },
      { status: 404 },
    );
  }

  const workspace = workspaceResult.value;
  const stored = await getStoredUMLDiagrams(workspace.blueprint.id);

  return Response.json(
    { diagrams: stored },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function POST(
  _request: Request,
  context: {
    params: Promise<{ id: string }>;
  },
): Promise<Response> {
  const { id } = await context.params;
  const workspaceResult = await getAuthorizedWorkspace(id, _request);

  if (Result.isError(workspaceResult)) {
    if (UnauthorizedError.is(workspaceResult.error)) {
      return Response.json(
        { error: workspaceResult.error.message },
        { status: 401 },
      );
    }

    return Response.json(
      {
        error: NotFoundError.is(workspaceResult.error)
          ? workspaceResult.error.message
          : "Not found.",
      },
      { status: 404 },
    );
  }

  const workspace = workspaceResult.value;
  const artifactContext = extractContextFromMessages(workspace);

  const results = await generateAllUMLDiagrams(
    workspace.blueprint,
    artifactContext,
  );

  const successful = results.filter((r) => !r.error);
  const failed = results.filter((r) => r.error);

  await Result.tryPromise({
    try: async () => {
      for (const diagram of successful) {
        await db.insert(documents).values({
          blueprintId: workspace.blueprint.id,
          filename: diagram.filename,
          docType: "uml",
          content: diagram.mermaidCode,
        });
      }
    },
    catch: () => {},
  });

  return Response.json(
    {
      results,
      generated: successful.length,
      failed: failed.length,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
