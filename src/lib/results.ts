import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { countGroupOccurrences, type CountableMember } from "@/lib/pipeline/count";

export interface ResultGroupDTO {
  id: string;
  representativeQuestionId: string | null;
  displayText: string;
  timesAsked: number;
  score: number;
  priorityLabel: string;
  rankReason: string;
  isNotImportant: boolean;
  distinctYears: number[];
  latestYear: number | null;
  maxMarks: number | null;
  language: string;
  occurrences: CountableMember[];
}

export interface SubjectResultsDTO {
  subject: {
    id: string;
    name: string;
    code: string | null;
    weightFrequency: number;
    weightRecency: number;
    weightMarks: number;
  };
  totalPapers: number;
  donePapers: number;
  minYear: number | null;
  maxYear: number | null;
  repeatedCount: number;
  groups: ResultGroupDTO[];
  canUndo: boolean;
}

export async function getSubjectResults(subjectId: string): Promise<SubjectResultsDTO | null> {
  const [subject] = await db
    .select()
    .from(schema.subjects)
    .where(eq(schema.subjects.id, subjectId));
  if (!subject) return null;

  const papers = await db
    .select()
    .from(schema.papers)
    .where(eq(schema.papers.subjectId, subjectId));
  const paperMap = new Map(papers.map((p) => [p.id, p]));
  const donePapers = papers.filter((p) => p.status === "done");
  const years = papers.map((p) => p.year).filter((y): y is number => y !== null);

  const groupRows = await db
    .select()
    .from(schema.groups)
    .where(eq(schema.groups.subjectId, subjectId))
    .orderBy(desc(schema.groups.score), desc(schema.groups.timesAsked));

  const memberRows = await db.select().from(schema.groupMembers);
  const questionRows = await db.select().from(schema.questions);
  const questionMap = new Map(questionRows.map((q) => [q.id, q]));

  const membersByGroup = new Map<string, CountableMember[]>();
  for (const gm of memberRows) {
    const q = questionMap.get(gm.questionId);
    if (!q || q.isDeleted || q.isHidden) continue;
    const p = paperMap.get(q.paperId);
    if (!p) continue;
    const list = membersByGroup.get(gm.groupId) || [];
    list.push({
      questionId: q.id,
      paperId: p.id,
      originalName: p.originalName,
      year: p.year,
      session: p.session,
      marks: q.marks,
      page: q.page,
      number: q.number,
      part: q.part,
      subPart: q.subPart,
      textOriginal: q.textOriginal,
      language: q.language,
    });
    membersByGroup.set(gm.groupId, list);
  }

  const groups: ResultGroupDTO[] = [];
  for (const g of groupRows) {
    const members = membersByGroup.get(g.id) || [];
    if (members.length === 0) continue;
    const rep = g.representativeQuestionId
      ? questionMap.get(g.representativeQuestionId)
      : undefined;
    const counts = countGroupOccurrences(members);
    groups.push({
      id: g.id,
      representativeQuestionId: g.representativeQuestionId,
      displayText: g.labelOverride || rep?.textOriginal || members[0]!.textOriginal,
      timesAsked: counts.timesAsked,
      score: g.score,
      priorityLabel: g.priorityLabel,
      rankReason: g.rankReason,
      isNotImportant: g.isNotImportant,
      distinctYears: counts.distinctYears,
      latestYear: counts.latestYear,
      maxMarks: counts.maxMarks,
      language: rep?.language || members[0]!.language,
      occurrences: counts.occurrences,
    });
  }

  const overrides = await db
    .select({ id: schema.userOverrides.id, undone: schema.userOverrides.undone })
    .from(schema.userOverrides)
    .where(eq(schema.userOverrides.subjectId, subjectId));

  return {
    subject: {
      id: subject.id,
      name: subject.name,
      code: subject.code,
      weightFrequency: subject.weightFrequency,
      weightRecency: subject.weightRecency,
      weightMarks: subject.weightMarks,
    },
    totalPapers: papers.length,
    donePapers: donePapers.length,
    minYear: years.length > 0 ? Math.min(...years) : null,
    maxYear: years.length > 0 ? Math.max(...years) : null,
    repeatedCount: groups.filter((g) => g.timesAsked >= 2 && !g.isNotImportant).length,
    groups,
    canUndo: overrides.some((o) => !o.undone),
  };
}
