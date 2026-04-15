import { tool } from "ai";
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

export const createSessionFileTool = tool({
  description:
    "Create or update a file in the blueprint session. Use for persisting PRD, UML diagrams, technical docs, or AI coding prompts.",
  parameters: z.object({
    blueprintId: z.string().describe("The blueprint ID"),
    filename: z.string().describe("The filename to create or update"),
    content: z.string().describe("The file content"),
    docType: z
      .enum(DOCUMENT_TYPES)
      .optional()
      .describe("Document type for database storage"),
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

export const readSessionFileTool = tool({
  description: "Read the content of an existing session file by filename.",
  parameters: z.object({
    blueprintId: z.string().describe("The blueprint ID"),
    filename: z.string().describe("The filename to read"),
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

export const listSessionFilesTool = tool({
  description: "List all files in the current blueprint session directory.",
  parameters: z.object({
    blueprintId: z.string().describe("The blueprint ID"),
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
