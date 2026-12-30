import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createSubjectSchema } from "@/lib/validation";

export async function GET() {
  const subjectRows = await db
    .select()
    .from(schema.subjects)
    .orderBy(desc(schema.subjects.updatedAt));

  const allPapers = await db
    .select({
      subjectId: schema.papers.subjectId,
      year: schema.papers.year,
    })
    .from(schema.papers);

  const allUnits = await db
    .select({ subjectId: schema.units.subjectId })
    .from(schema.units);

  const paperStats = new Map<
    string,
    { count: number; minYear: number | null; maxYear: number | null }
  >();
  for (const p of allPapers) {
    const stat = paperStats.get(p.subjectId) || {
      count: 0,
      minYear: null,
      maxYear: null,
    };
    stat.count += 1;
    if (p.year !== null) {
      stat.minYear = stat.minYear === null ? p.year : Math.min(stat.minYear, p.year);
      stat.maxYear = stat.maxYear === null ? p.year : Math.max(stat.maxYear, p.year);
    }
    paperStats.set(p.subjectId, stat);
  }

  const unitCounts = new Map<string, number>();
  for (const u of allUnits) {
    unitCounts.set(u.subjectId, (unitCounts.get(u.subjectId) || 0) + 1);
  }

  const subjects = subjectRows.map((s) => {
    const ps = paperStats.get(s.id) || { count: 0, minYear: null, maxYear: null };
    return {
      id: s.id,
      name: s.name,
      code: s.code,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      paperCount: ps.count,
      unitCount: unitCounts.get(s.id) || 0,
      minYear: ps.minYear,
      maxYear: ps.maxYear,
    };
  });

  return NextResponse.json({ subjects });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createSubjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid subject input." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const subjectId = crypto.randomUUID();
    const { name, code, units } = parsed.data;

    await db.insert(schema.subjects).values({
      id: subjectId,
      name,
      code: code || null,
      weightFrequency: 0.5,
      weightRecency: 0.25,
      weightMarks: 0.25,
      createdAt: now,
      updatedAt: now,
    });

    for (const unit of units) {
      await db
        .insert(schema.units)
        .values({
          id: crypto.randomUUID(),
          subjectId,
          unitNumber: unit.unitNumber,
          title: unit.title,
          keywords: unit.keywords,
        })
        .onConflictDoNothing();
    }

    const [created] = await db
      .select()
      .from(schema.subjects)
      .where(eq(schema.subjects.id, subjectId));

    return NextResponse.json({ subject: created }, { status: 201 });
  } catch (err) {
    console.error("Failed to create subject", err);
    return NextResponse.json({ error: "Could not create subject." }, { status: 500 });
  }
}
