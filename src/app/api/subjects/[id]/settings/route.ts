import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { groupCountAndRankSubject } from "@/lib/pipeline/group";

const weightsSchema = z.object({
  weightFrequency: z.coerce.number().min(0).max(1),
  weightRecency: z.coerce.number().min(0).max(1),
  weightMarks: z.coerce.number().min(0).max(1),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();
  const parsed = weightsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid ranking weights." }, { status: 400 });
  }

  const sum =
    parsed.data.weightFrequency +
    parsed.data.weightRecency +
    parsed.data.weightMarks;
  if (sum <= 0) {
    return NextResponse.json(
      { error: "At least one weight must be greater than 0." },
      { status: 400 }
    );
  }

  await db
    .update(schema.subjects)
    .set({
      weightFrequency: parsed.data.weightFrequency,
      weightRecency: parsed.data.weightRecency,
      weightMarks: parsed.data.weightMarks,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.subjects.id, id));

  const summary = await groupCountAndRankSubject(id);
  return NextResponse.json({ ok: true, summary });
}
