import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { enqueueFullSubjectAnalysis } from "@/lib/pipeline/analyze";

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
    .where(eq(schema.papers.subjectId, subjectId));

  if (papers.length === 0) {
    return NextResponse.json(
      { error: "Upload at least one question paper before analyzing." },
      { status: 400 }
    );
  }

  const toQueue = papers
    .filter((p) => ["uploaded", "failed"].includes(p.status))
    .map((p) => p.id);

  if (toQueue.length > 0) {
    await db
      .update(schema.papers)
      .set({
        status: "queued",
        errorMessage: null,
        updatedAt: new Date().toISOString(),
      })
      .where(inArray(schema.papers.id, toQueue));
  } else {
    // Already extracted -> mark done papers as grouping so UI shows live progress
    const doneIds = papers.filter((p) => p.status === "done").map((p) => p.id);
    if (doneIds.length > 0) {
      await db
        .update(schema.papers)
        .set({ status: "grouping", updatedAt: new Date().toISOString() })
        .where(inArray(schema.papers.id, doneIds));
    }
  }

  enqueueFullSubjectAnalysis(subjectId);

  return NextResponse.json(
    { started: true, papersQueued: toQueue.length },
    { status: 202 }
  );
}
