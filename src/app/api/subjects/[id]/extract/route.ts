import { NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { enqueuePaperExtraction } from "@/lib/pipeline/extract";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: subjectId } = await context.params;
  const [subject] = await db
    .select({ id: schema.subjects.id })
    .from(schema.subjects)
    .where(eq(schema.subjects.id, subjectId));
  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const papers = await db
    .select({ id: schema.papers.id, status: schema.papers.status })
    .from(schema.papers)
    .where(eq(schema.papers.subjectId, subjectId))
    .orderBy(asc(schema.papers.createdAt));

  const targetIds = papers
    .filter((p) => ["uploaded", "failed"].includes(p.status))
    .map((p) => p.id);

  if (targetIds.length === 0) {
    return NextResponse.json({
      queued: 0,
      message: "All papers are already extracted or currently processing.",
    });
  }

  await db
    .update(schema.papers)
    .set({
      status: "queued",
      errorMessage: null,
      updatedAt: new Date().toISOString(),
    })
    .where(inArray(schema.papers.id, targetIds));

  enqueuePaperExtraction(targetIds);

  return NextResponse.json(
    { queued: targetIds.length, paperIds: targetIds },
    { status: 202 }
  );
}
