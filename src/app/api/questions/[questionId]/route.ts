import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { normalizeQuestionText } from "@/lib/pipeline/normalize";

const updateQuestionSchema = z.object({
  number: z.string().trim().max(24).nullable().optional(),
  part: z.string().trim().max(16).nullable().optional(),
  subPart: z.string().trim().max(16).nullable().optional(),
  textOriginal: z.string().trim().min(1).max(4000).optional(),
  language: z.enum(["en", "ta", "mixed"]).optional(),
  marks: z.coerce.number().int().min(0).max(200).nullable().optional(),
  page: z.coerce.number().int().min(1).max(200).optional(),
  isEitherOr: z.boolean().optional(),
  needsReview: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ questionId: string }> }
) {
  const { questionId } = await context.params;
  const [existing] = await db
    .select()
    .from(schema.questions)
    .where(eq(schema.questions.id, questionId));
  if (!existing) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update." },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.textOriginal !== undefined) {
    updates.textNormalized = normalizeQuestionText(parsed.data.textOriginal);
  }

  await db
    .update(schema.questions)
    .set(updates)
    .where(eq(schema.questions.id, questionId));

  const [updated] = await db
    .select()
    .from(schema.questions)
    .where(eq(schema.questions.id, questionId));

  return NextResponse.json({ question: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ questionId: string }> }
) {
  const { questionId } = await context.params;
  const [existing] = await db
    .select({ id: schema.questions.id })
    .from(schema.questions)
    .where(eq(schema.questions.id, questionId));
  if (!existing) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }

  await db
    .update(schema.questions)
    .set({ isDeleted: true })
    .where(eq(schema.questions.id, questionId));

  return NextResponse.json({ deleted: true });
}
