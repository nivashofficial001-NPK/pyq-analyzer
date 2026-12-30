export interface CountableMember {
  questionId: string;
  paperId: string;
  originalName: string;
  year: number | null;
  session: string | null;
  marks: number | null;
  page: number;
  number: string | null;
  part: string | null;
  subPart: string | null;
  textOriginal: string;
  language: string;
}

export interface GroupCountResult {
  timesAsked: number; // Number of DISTINCT papers containing this group
  distinctYears: number[];
  latestYear: number | null;
  maxMarks: number | null;
  occurrences: CountableMember[];
}

/**
 * Pure deterministic counting — NEVER uses an AI model.
 * The same question appearing twice in one paper counts ONCE.
 */
export function countGroupOccurrences(members: CountableMember[]): GroupCountResult {
  const distinctPaperIds = new Set<string>();
  const yearSet = new Set<number>();
  let maxMarks: number | null = null;

  for (const m of members) {
    distinctPaperIds.add(m.paperId);
    if (m.year !== null) {
      yearSet.add(m.year);
    }
    if (m.marks !== null) {
      maxMarks = maxMarks === null ? m.marks : Math.max(maxMarks, m.marks);
    }
  }

  const distinctYears = Array.from(yearSet).sort((a, b) => a - b);
  const latestYear =
    distinctYears.length > 0 ? distinctYears[distinctYears.length - 1]! : null;

  // Sort occurrences chronologically, then by page
  const occurrences = [...members].sort((a, b) => {
    const ya = a.year ?? 0;
    const yb = b.year ?? 0;
    if (ya !== yb) return ya - yb;
    if (a.originalName !== b.originalName) {
      return a.originalName.localeCompare(b.originalName);
    }
    return a.page - b.page;
  });

  return {
    timesAsked: distinctPaperIds.size,
    distinctYears,
    latestYear,
    maxMarks,
    occurrences,
  };
}
