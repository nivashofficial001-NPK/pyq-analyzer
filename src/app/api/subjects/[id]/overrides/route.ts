import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { groupCountAndRankSubject } from "@/lib/pipeline/group";

const overrideSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("merge"),
    sourceGroupId: z.string().min(1),
    targetGroupId: z.string().min(1),
  }),
  z.object({
    action: z.literal("split"),
    questionId: z.string().min(1),
  }),
  z.object({
    action: z.literal("not_important"),
    groupId: z.string().min(1),
  }),
  z.object({
    action: z.literal("restore"),
    groupId: z.string().min(1),
  }),
  z.object({
    action: z.literal("undo"),
  }),
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: subjectId } = await context.params;
  const body = await request.json();
  const parsed = overrideSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid action." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const now = new Date().toISOString();

  if (data.action === "undo") {
    const [latest] = await db
      .select()
      .from(schema.userOverrides)
      .where(
        and(
          eq(schema.userOverrides.subjectId, subjectId),
          eq(schema.userOverrides.undone, false)
        )
      )
      .orderBy(desc(schema.userOverrides.createdAt))
      .limit(1);

    if (!latest) {
      return NextResponse.json({ error: "Nothing to undo." }, { status: 400 });
    }

    await db
      .update(schema.userOverrides)
      .set({ undone: true })
      .where(eq(schema.userOverrides.id, latest.id));
  } else if (data.action === "merge") {
    const [src] = await db
      .select()
      .from(schema.groups)
      .where(eq(schema.groups.id, data.sourceGroupId));
    const [tgt] = await db
      .select()
      .from(schema.groups)
      .where(eq(schema.groups.id, data.targetGroupId));
    if (!src?.representativeQuestionId || !tgt?.representativeQuestionId) {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }
    await db.insert(schema.userOverrides).values({
      id: crypto.randomUUID(),
      subjectId,
      action: "merge",
      payloadJson: JSON.stringify({
        sourceRepId: src.representativeQuestionId,
        targetRepId: tgt.representativeQuestionId,
      }),
      undone: false,
      createdAt: now,
    });
  } else if (data.action === "split") {
    await db.insert(schema.userOverrides).values({
      id: crypto.randomUUID(),
      subjectId,
      action: "split",
      payloadJson: JSON.stringify({ questionId: data.questionId }),
      undone: false,
      createdAt: now,
    });
  } else {
    const [grp] = await db
      .select()
      .from(schema.groups)
      .where(eq(schema.groups.id, data.groupId));
    if (!grp?.representativeQuestionId) {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }
    await db.insert(schema.userOverrides).values({
      id: crypto.randomUUID(),
      subjectId,
      action: data.action,
      payloadJson: JSON.stringify({ repId: grp.representativeQuestionId }),
      undone: false,
      createdAt: now,
    });
  }

  // Re-apply deterministically (cached embeddings & verdicts -> fast!)
  const summary = await groupCountAndRankSubject(subjectId);
  return NextResponse.json({ ok: true, summary });
}
