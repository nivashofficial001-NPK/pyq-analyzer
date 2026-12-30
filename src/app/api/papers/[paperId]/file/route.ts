import fs from "node:fs";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { resolveSafeUploadPath } from "@/lib/files";

export async function GET(
  _request: Request,
  context: { params: Promise<{ paperId: string }> }
) {
  const { paperId } = await context.params;
  const [paper] = await db
    .select({
      filePath: schema.papers.filePath,
      mimeType: schema.papers.mimeType,
      originalName: schema.papers.originalName,
    })
    .from(schema.papers)
    .where(eq(schema.papers.id, paperId));

  if (!paper) {
    return NextResponse.json({ error: "Paper not found." }, { status: 404 });
  }
  const safePath = resolveSafeUploadPath(paper.filePath);
  if (!safePath) {
    return NextResponse.json({ error: "Stored file missing." }, { status: 404 });
  }

  const bytes = fs.readFileSync(safePath);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": paper.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(paper.originalName)}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
