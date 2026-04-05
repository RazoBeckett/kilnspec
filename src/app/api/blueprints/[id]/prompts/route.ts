import { Result, TaggedError } from "better-result";
import { db } from "@/db";
import { getBlueprintWorkspace } from "@/db/queries";
import { documents } from "@/db/schema";
import {
  generatePrompts,
  getStoredPrompts,
  PROMPT_TARGETS,
} from "@/lib/prompt-generator";
import { getSessionFromHeaders } from "@/lib/session";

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
  const prdContent = workspace.documents.find((doc) => doc.docType === "prd")
    ?.content
    ? workspace.documents.find((doc) => doc.docType === "prd")?.content
    : workspace.messages
        .filter((msg) => msg.role === "assistant")
        .map((msg) => msg.content)
        .join("\n\n");

  const architecturePlan = workspace.agentRuns
    .filter((run) => run.agentIndex === 3)
    .map((run) => run.output || "")
    .join("\n\n");

  const executionRoadmap = workspace.agentRuns
    .filter((run) => run.agentIndex === 2)
    .map((run) => run.output || "")
    .join("\n\n");

  const feasibilityAnalysis = workspace.agentRuns
    .filter((run) => run.agentIndex === 1)
    .map((run) => run.output || "")
    .join("\n\n");

  const originalIdea = workspace.messages.find((msg) => msg.role === "user")
    ?.content
    ? workspace.messages.find((msg) => msg.role === "user")?.content
    : workspace.blueprint.title || "Project";

  return {
    originalIdea: originalIdea || "No original idea recorded.",
    prdContent: prdContent || "No PRD content available.",
    architecturePlan: architecturePlan || "No architecture plan generated yet.",
    executionRoadmap: executionRoadmap || "No execution roadmap generated yet.",
    feasibilityAnalysis:
      feasibilityAnalysis || "No feasibility analysis generated yet.",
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
  const stored = await getStoredPrompts(workspace.blueprint.id);

  return Response.json(
    { prompts: stored },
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

  const results = await generatePrompts(
    workspace.blueprint,
    [...PROMPT_TARGETS],
    artifactContext,
  );

  const successful = results.filter((r) => !r.error);
  const failed = results.filter((r) => r.error);

  await Result.tryPromise({
    try: async () => {
      for (const prompt of successful) {
        await db.insert(documents).values({
          blueprintId: workspace.blueprint.id,
          filename: prompt.filename,
          docType: "agent_prompt",
          content: prompt.content,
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
