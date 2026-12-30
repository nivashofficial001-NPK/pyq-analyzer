import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  detectYearAndSession,
  getMaxUploadBytes,
  resolveMimeType,
  saveUploadedFile,
  sha256Buffer,
  validateFileMagicBytes,
} from "@/lib/files";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const rows = await db
    .select()
    .from(schema.papers)
    .where(eq(schema.papers.subjectId, id))
    .orderBy(asc(schema.papers.createdAt));

  return NextResponse.json({
    papers: rows.map(({ rawAiCache: _raw, filePath: _fp, ...safe }) => safe),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: subjectId } = await context.params;
  const [subject] = await db
    .select()
    .from(schema.subjects)
    .where(eq(schema.subjects.id, subjectId));
  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const formData = await request.formData();
  const entries = formData.getAll("files");
  const files = entries.filter((item): item is File => item instanceof File);

  if (files.length === 0) {
    return NextResponse.json({ error: "Select at least one PDF, JPG, or PNG file." }, { status: 400 });
  }

  const maxBytes = getMaxUploadBytes();
  const created: Array<{
    id: string;
    originalName: string;
    mimeType: string;
    fileSize: number;
    year: number | null;
    session: string | null;
    metadataConfirmed: boolean;
    status: string;
  }> = [];
  const rejected: Array<{ fileName: string; reason: string; duplicate?: boolean }> = [];

  for (const file of files) {
    const fileName = file.name.slice(0, 200);
    if (file.size === 0) {
      rejected.push({ fileName, reason: "File is empty." });
      continue;
    }
    if (file.size > maxBytes) {
      rejected.push({
        fileName,
        reason: `Exceeds maximum size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
      });
      continue;
    }

    const mimeType = resolveMimeType(fileName, file.type);
    if (!mimeType) {
      rejected.push({ fileName, reason: "Only PDF, JPG, and PNG files are allowed." });
      continue;
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!validateFileMagicBytes(buffer, mimeType)) {
      rejected.push({ fileName, reason: "File contents do not match its declared format." });
      continue;
    }

    const fileHash = sha256Buffer(buffer);
    const [duplicate] = await db
      .select({ id: schema.papers.id, originalName: schema.papers.originalName })
      .from(schema.papers)
      .where(
        and(
          eq(schema.papers.subjectId, subjectId),
          eq(schema.papers.fileHash, fileHash)
        )
      );

    if (duplicate) {
      rejected.push({
        fileName,
        reason: `Duplicate of already uploaded file "${duplicate.originalName}".`,
        duplicate: true,
      });
      continue;
    }

    const storedPath = saveUploadedFile(buffer, mimeType);
    const detected = detectYearAndSession(fileName);
    const now = new Date().toISOString();
    const paperId = crypto.randomUUID();

    await db.insert(schema.papers).values({
      id: paperId,
      subjectId,
      originalName: fileName,
      fileHash,
      filePath: storedPath,
      mimeType,
      fileSize: buffer.length,
      year: detected.year,
      session: detected.session,
      metadataConfirmed: false,
      status: "uploaded",
      createdAt: now,
      updatedAt: now,
    });

    created.push({
      id: paperId,
      originalName: fileName,
      mimeType,
      fileSize: buffer.length,
      year: detected.year,
      session: detected.session,
      metadataConfirmed: false,
      status: "uploaded",
    });
  }

  if (created.length > 0) {
    await db
      .update(schema.subjects)
      .set({ updatedAt: new Date().toISOString() })
      .where(eq(schema.subjects.id, subjectId));
  }

  return NextResponse.json(
    { created, rejected },
    { status: created.length > 0 ? 201 : 400 }
  );
}
