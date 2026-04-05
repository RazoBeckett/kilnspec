import { createTool } from "@mastra/core/tools";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { valkey } from "@/lib/valkey";

const SESSION_FILE_PREFIX = "kilnspec:blueprint:file";
const DOCUMENT_TYPES = ["prd", "tech_doc", "uml", "agent_prompt"] as const;
type DocumentType = (typeof DOCUMENT_TYPES)[number];

function getFileKey(blueprintId: string, filename: string) {
  return `${SESSION_FILE_PREFIX}:${blueprintId}:${filename}`;
}

export const createSessionFileSchema = z.object({
  blueprintId: z.string(),
  filename: z.string(),
  content: z.string(),
  docType: z.enum(DOCUMENT_TYPES).optional(),
});

export const readSessionFileSchema = z.object({
  blueprintId: z.string(),
  filename: z.string(),
});

export const listSessionFilesSchema = z.object({
  blueprintId: z.string(),
});

export const createSessionFileTool = createTool({
  id: "create-session-file",
  description:
    "Create or update a file in the session. Use for persisting PRD, UML diagrams, technical docs, or AI coding prompts.",
  inputSchema: createSessionFileSchema,
  outputSchema: z.object({
    success: z.boolean(),
    filename: z.string(),
    message: z.string(),
  }),
  execute: async ({ blueprintId, filename, content, docType }) => {
    try {
      const key = getFileKey(blueprintId, filename);
      await valkey.set(key, content);

      if (docType) {
        const existing = await db.query.documents.findFirst({
          where: and(
            eq(documents.blueprintId, blueprintId),
            eq(documents.filename, filename),
          ),
        });

        if (existing) {
          await db
            .update(documents)
            .set({ content, updatedAt: new Date() })
            .where(eq(documents.id, existing.id));
        } else {
          await db.insert(documents).values({
            blueprintId,
            filename,
            docType: docType as DocumentType,
            content,
          });
        }
      }

      return {
        success: true,
        filename,
        message: `File ${filename} created successfully.`,
      };
    } catch (err) {
      console.error("[createSessionFile] Error:", err);
      return {
        success: false,
        filename,
        message: `Failed to create file: ${err instanceof Error ? err.message : "Unknown error"}`,
      };
    }
  },
});

export const readSessionFileTool = createTool({
  id: "read-session-file",
  description: "Read the content of an existing session file by filename.",
  inputSchema: readSessionFileSchema,
  outputSchema: z.object({
    success: z.boolean(),
    filename: z.string(),
    content: z.string().optional(),
    message: z.string(),
  }),
  execute: async ({ blueprintId, filename }) => {
    try {
      const key = getFileKey(blueprintId, filename);
      const content = await valkey.get(key);

      if (content) {
        return {
          success: true,
          filename,
          content,
          message: `File ${filename} read successfully.`,
        };
      }

      const doc = await db.query.documents.findFirst({
        where: and(
          eq(documents.blueprintId, blueprintId),
          eq(documents.filename, filename),
        ),
      });

      if (doc) {
        return {
          success: true,
          filename,
          content: doc.content,
          message: `File ${filename} read from database.`,
        };
      }

      return {
        success: false,
        filename,
        content: undefined,
        message: `File ${filename} not found.`,
      };
    } catch (err) {
      console.error("[readSessionFile] Error:", err);
      return {
        success: false,
        filename,
        content: undefined,
        message: `Failed to read file: ${err instanceof Error ? err.message : "Unknown error"}`,
      };
    }
  },
});

export const listSessionFilesTool = createTool({
  id: "list-session-files",
  description: "List all files in the current session directory.",
  inputSchema: listSessionFilesSchema,
  outputSchema: z.object({
    success: z.boolean(),
    files: z.array(
      z.object({
        filename: z.string(),
        docType: z.string().nullable(),
        updatedAt: z.string().nullable(),
      }),
    ),
    message: z.string(),
  }),
  execute: async ({ blueprintId }) => {
    try {
      const docs = await db.query.documents.findMany({
        where: eq(documents.blueprintId, blueprintId),
      });

      const files = docs.map((doc) => ({
        filename: doc.filename,
        docType: doc.docType,
        updatedAt: doc.updatedAt.toISOString(),
      }));

      return {
        success: true,
        files,
        message: `Found ${files.length} files in session.`,
      };
    } catch (err) {
      console.error("[listSessionFiles] Error:", err);
      return {
        success: false,
        files: [],
        message: `Failed to list files: ${err instanceof Error ? err.message : "Unknown error"}`,
      };
    }
  },
});
