import { tool } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { documents } from "@/db/schema";
import {
  getLatestDocumentByFilename,
  upsertDocumentByFilename,
} from "@/lib/document-store";

const DOCUMENT_TYPES = [
  "prd",
  "tech_doc",
  "uml",
  "agent_prompt",
  "session_file",
] as const;
type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const createSessionFileTool = tool({
  description:
    "Create or update a file in the blueprint session. Use for persisting PRD, UML diagrams, technical docs, or AI coding prompts.",
  inputSchema: z.object({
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
      const resolvedDocType: DocumentType = docType ?? "session_file";
      await upsertDocumentByFilename({
        blueprintId,
        filename,
        docType: resolvedDocType,
        content,
      });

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
  inputSchema: z.object({
    blueprintId: z.string().describe("The blueprint ID"),
    filename: z.string().describe("The filename to read"),
  }),
  execute: async ({ blueprintId, filename }) => {
    try {
      const doc = await getLatestDocumentByFilename(blueprintId, filename);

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
  inputSchema: z.object({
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
