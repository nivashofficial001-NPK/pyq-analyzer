import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { enqueuePaperExtraction } from "@/lib/pipeline/extract";

export async function POST(
  _request: Request,
  context: { params: Promise<{ paperId: string }> }
) {
  const { paperId } = await context.params;
  const [paper] = await db
    .select({ id: schema.papers.id })
    .from(schema.papers)
    .where(eq(schema.papers.id, paperId));
  if (!paper) {
    return NextResponse.json({ error: "Paper not found." }, { status: 404 });
  }

  await db
    .update(schema.papers)
    .set({
      status: "queued",
      errorMessage: null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.papers.id, paperId));

  enqueuePaperExtraction([paperId]);

  return NextResponse.json({ queued: 1, paperId }, { status: 202 });
}
