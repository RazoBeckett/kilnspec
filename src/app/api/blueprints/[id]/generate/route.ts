import { setTimeout as delay } from "node:timers/promises";
import { Result, TaggedError } from "better-result";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { getBlueprintWorkspace } from "@/db/queries";
import { blueprints, documents } from "@/db/schema";
import { splitDocumentSections } from "@/lib/blueprint-engine";
import {
  buildBlueprintAiErrorMessage,
  generateBlueprintDocument,
} from "@/lib/openai-blueprint";
import { getSessionFromHeaders } from "@/lib/session";

class UnauthorizedError extends TaggedError("UnauthorizedError")<{
  message: string;
}>() {}
class NotFoundError extends TaggedError("NotFoundError")<{
  message: string;
}>() {}
class PersistenceError extends TaggedError("PersistenceError")<{
  message: string;
  cause: unknown;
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
  const contentResult = await generateBlueprintDocument({
    blueprint: workspace.blueprint,
    messages: workspace.messages,
  });

  if (Result.isError(contentResult)) {
    return Response.json(
      { error: buildBlueprintAiErrorMessage(contentResult.error) },
      { status: 500 },
    );
  }

  const sections = splitDocumentSections(contentResult.value);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let fullContent = "";

      for (const section of sections) {
        const chunk = `${section}\n\n`;
        fullContent += chunk;
        controller.enqueue(encoder.encode(chunk));
        await delay(140);
      }

      const persistenceResult = await Result.tryPromise({
        try: async () => {
          if (workspace.documents[0]) {
            await db
              .update(documents)
              .set({
                docType: "prd",
                content: fullContent.trim(),
                updatedAt: new Date(),
              })
              .where(eq(documents.id, workspace.documents[0].id));
          } else {
            await db.insert(documents).values({
              blueprintId: workspace.blueprint.id,
              filename: "PRD.md",
              docType: "prd",
              content: fullContent.trim(),
            });
          }

          await db
            .update(blueprints)
            .set({
              status: "completed",
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(blueprints.id, workspace.blueprint.id),
                eq(blueprints.userId, workspace.blueprint.userId),
              ),
            );
        },
        catch: (cause: unknown) =>
          new PersistenceError({
            message: "Unable to save PRD output.",
            cause,
          }),
      });

      Result.match(persistenceResult, {
        ok: () => {
          revalidatePath(`/blueprint/${workspace.blueprint.id}`);
          revalidatePath(`/blueprint/${workspace.blueprint.id}/export`);
          revalidatePath("/dashboard");
        },
        err: () => {},
      });

      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
