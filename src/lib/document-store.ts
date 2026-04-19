import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { type DocumentType, documents } from "@/db/schema";

export async function getLatestDocumentByFilename(
  blueprintId: string,
  filename: string,
  docType?: DocumentType,
) {
  const whereCondition = docType
    ? and(
        eq(documents.blueprintId, blueprintId),
        eq(documents.filename, filename),
        eq(documents.docType, docType),
      )
    : and(
        eq(documents.blueprintId, blueprintId),
        eq(documents.filename, filename),
      );

  const [doc] = await db
    .select()
    .from(documents)
    .where(whereCondition)
    .orderBy(desc(documents.updatedAt))
    .limit(1);

  return doc ?? null;
}

export async function upsertDocumentByFilename({
  blueprintId,
  filename,
  docType,
  content,
}: {
  blueprintId: string;
  filename: string;
  docType: DocumentType;
  content: string;
}): Promise<void> {
  const existing = await getLatestDocumentByFilename(blueprintId, filename);

  if (existing) {
    await db
      .update(documents)
      .set({
        docType,
        content,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, existing.id));
    return;
  }

  await db.insert(documents).values({
    blueprintId,
    filename,
    docType,
    content,
  });
}

export async function getLatestDocumentsByType(
  blueprintId: string,
  docType: DocumentType,
  filenames?: string[],
): Promise<Record<string, string>> {
  if (filenames && filenames.length === 0) {
    return {};
  }

  const whereCondition = filenames
    ? and(
        eq(documents.blueprintId, blueprintId),
        eq(documents.docType, docType),
        inArray(documents.filename, filenames),
      )
    : and(
        eq(documents.blueprintId, blueprintId),
        eq(documents.docType, docType),
      );

  const rows = await db
    .select({
      filename: documents.filename,
      content: documents.content,
    })
    .from(documents)
    .where(whereCondition)
    .orderBy(desc(documents.updatedAt));

  return rows.reduce<Record<string, string>>((acc, row) => {
    if (acc[row.filename] === undefined) {
      acc[row.filename] = row.content;
    }
    return acc;
  }, {});
}
