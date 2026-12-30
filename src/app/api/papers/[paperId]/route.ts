import fs from "node:fs";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { resolveSafeUploadPath } from "@/lib/files";
import { updatePaperMetadataSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ paperId: string }> }
) {
  const { paperId } = await context.params;
  const [paper] = await db
    .select()
    .from(schema.papers)
    .where(eq(schema.papers.id, paperId));
  if (!paper) {
    return NextResponse.json({ error: "Paper not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updatePaperMetadataSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid year or session." },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  await db
    .update(schema.papers)
    .set({
      year: parsed.data.year,
      session: parsed.data.session,
      metadataConfirmed: true,
      updatedAt: now,
    })
    .where(eq(schema.papers.id, paperId));

  const [updated] = await db
    .select()
    .from(schema.papers)
    .where(eq(schema.papers.id, paperId));

  if (!updated) {
    return NextResponse.json({ error: "Paper not found." }, { status: 404 });
  }
  const { rawAiCache: _raw, filePath: _fp, ...safe } = updated;
  return NextResponse.json({ paper: safe });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ paperId: string }> }
) {
  const { paperId } = await context.params;
  const [paper] = await db
    .select()
    .from(schema.papers)
    .where(eq(schema.papers.id, paperId));
  if (!paper) {
    return NextResponse.json({ error: "Paper not found." }, { status: 404 });
  }

  await db.delete(schema.papers).where(eq(schema.papers.id, paperId));

  const safePath = resolveSafeUploadPath(paper.filePath);
  if (safePath) {
    try {
      fs.unlinkSync(safePath);
    } catch {
      // Ignore cleanup error
    }
  }

  return NextResponse.json({ deleted: true });
}
