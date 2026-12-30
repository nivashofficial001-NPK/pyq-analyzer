import fs from "node:fs";
import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { resolveSafeUploadPath } from "@/lib/files";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const [subject] = await db
    .select()
    .from(schema.subjects)
    .where(eq(schema.subjects.id, id));

  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const unitRows = await db
    .select()
    .from(schema.units)
    .where(eq(schema.units.subjectId, id))
    .orderBy(asc(schema.units.unitNumber));

  const paperRows = await db
    .select({
      id: schema.papers.id,
      subjectId: schema.papers.subjectId,
      originalName: schema.papers.originalName,
      mimeType: schema.papers.mimeType,
      fileSize: schema.papers.fileSize,
      pageCount: schema.papers.pageCount,
      year: schema.papers.year,
      session: schema.papers.session,
      metadataConfirmed: schema.papers.metadataConfirmed,
      status: schema.papers.status,
      errorMessage: schema.papers.errorMessage,
      createdAt: schema.papers.createdAt,
      updatedAt: schema.papers.updatedAt,
    })
    .from(schema.papers)
    .where(eq(schema.papers.subjectId, id))
    .orderBy(asc(schema.papers.year), asc(schema.papers.originalName));

  const qRows = await db
    .select({
      paperId: schema.questions.paperId,
      needsReview: schema.questions.needsReview,
      isDeleted: schema.questions.isDeleted,
    })
    .from(schema.questions);

  const qStats = new Map<string, { count: number; reviewCount: number }>();
  for (const q of qRows) {
    if (q.isDeleted) continue;
    const st = qStats.get(q.paperId) || { count: 0, reviewCount: 0 };
    st.count += 1;
    if (q.needsReview) st.reviewCount += 1;
    qStats.set(q.paperId, st);
  }

  const papers = paperRows.map((p) => ({
    ...p,
    questionCount: qStats.get(p.id)?.count || 0,
    reviewCount: qStats.get(p.id)?.reviewCount || 0,
  }));

  return NextResponse.json({
    subject,
    units: unitRows,
    papers,
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const [subject] = await db
    .select()
    .from(schema.subjects)
    .where(eq(schema.subjects.id, id));
  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const paperRows = await db
    .select({ filePath: schema.papers.filePath })
    .from(schema.papers)
    .where(eq(schema.papers.subjectId, id));

  await db.delete(schema.subjects).where(eq(schema.subjects.id, id));

  for (const row of paperRows) {
    const safePath = resolveSafeUploadPath(row.filePath);
    if (safePath) {
      try {
        fs.unlinkSync(safePath);
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  return NextResponse.json({ deleted: true });
}
