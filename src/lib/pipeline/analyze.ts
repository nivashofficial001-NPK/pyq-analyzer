import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { extractPaperById } from "@/lib/pipeline/extract";
import { groupCountAndRankSubject } from "@/lib/pipeline/group";

declare global {
  // eslint-disable-next-line no-var
  var __pyqAnalyzeQueue: Promise<unknown> | undefined;
}

export function enqueueFullSubjectAnalysis(subjectId: string): void {
  const prev = globalThis.__pyqAnalyzeQueue || Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      const papers = await db
        .select()
        .from(schema.papers)
        .where(eq(schema.papers.subjectId, subjectId));

      // Extract any papers not yet done
      for (const paper of papers) {
        if (paper.status !== "done") {
          await extractPaperById(paper.id);
        }
      }

      // Group, count, and rank across all extracted papers
      await groupCountAndRankSubject(subjectId);
    });
  globalThis.__pyqAnalyzeQueue = next;
}
