import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { normalizeQuestionText } from "@/lib/pipeline/normalize";

const createQuestionSchema = z.object({
  number: z.string().trim().max(24).nullable().optional().default(null),
  part: z.string().trim().max(16).nullable().optional().default(null),
  subPart: z.string().trim().max(16).nullable().optional().default(null),
  textOriginal: z.string().trim().min(2, "Question text is required").max(4000),
  language: z.enum(["en", "ta", "mixed"]).optional().default("en"),
  marks: z.coerce.number().int().min(0).max(200).nullable().optional().default(null),
  page: z.coerce.number().int().min(1).max(200).optional().default(1),
  isEitherOr: z.boolean().optional().default(false),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ paperId: string }> }
) {
  const { paperId } = await context.params;
  const [paper] = await db
    .select({
      id: schema.papers.id,
      subjectId: schema.papers.subjectId,
      originalName: schema.papers.originalName,
      mimeType: schema.papers.mimeType,
      pageCount: schema.papers.pageCount,
      year: schema.papers.year,
      session: schema.papers.session,
      status: schema.papers.status,
      errorMessage: schema.papers.errorMessage,
    })
    .from(schema.papers)
    .where(eq(schema.papers.id, paperId));

  if (!paper) {
    return NextResponse.json({ error: "Paper not found." }, { status: 404 });
  }

  const rows = await db
    .select()
    .from(schema.questions)
    .where(
      and(
        eq(schema.questions.paperId, paperId),
        eq(schema.questions.isDeleted, false)
      )
    )
    .orderBy(asc(schema.questions.page), asc(schema.questions.createdAt));

  return NextResponse.json({ paper, questions: rows });
}

export async function POST(
  request: Request,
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

  const body = await request.json();
  const parsed = createQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid question." },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  const q = parsed.data;
  await db.insert(schema.questions).values({
    id,
    paperId,
    number: q.number || null,
    part: q.part || null,
    subPart: q.subPart || null,
    textOriginal: q.textOriginal,
    textNormalized: normalizeQuestionText(q.textOriginal),
    language: q.language,
    marks: q.marks,
    page: q.page,
    isEitherOr: q.isEitherOr,
    confidence: 1,
    needsReview: false,
    createdAt: new Date().toISOString(),
  });

  const [created] = await db
    .select()
    .from(schema.questions)
    .where(eq(schema.questions.id, id));

  return NextResponse.json({ question: created }, { status: 201 });
}
