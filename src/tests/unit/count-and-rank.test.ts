import { describe, expect, it } from "vitest";
import { countGroupOccurrences, type CountableMember } from "@/lib/pipeline/count";
import { rankGroup } from "@/lib/pipeline/rank";
import { hasDifferentNumericValues } from "@/lib/pipeline/group";
import { buildCsvReport, buildPdfReportBuffer } from "@/lib/export";

const makeMember = (
  questionId: string,
  paperId: string,
  year: number | null,
  marks: number | null,
  page = 1
): CountableMember => ({
  questionId,
  paperId,
  originalName: `${year ?? "unknown"}.pdf`,
  year,
  session: "April/May",
  marks,
  page,
  number: "1",
  part: "B",
  subPart: null,
  textOriginal: "Explain the TCP three-way handshake.",
  language: "en",
});

describe("deterministic counting and ranking", () => {
  it("counts distinct papers only (same question twice in one paper = 1)", () => {
    const res = countGroupOccurrences([
      makeMember("q1", "p2022", 2022, 16, 1),
      makeMember("q2", "p2022", 2022, 16, 3), // duplicate in same paper
      makeMember("q3", "p2024", 2024, 16, 2),
      makeMember("q4", "p2025", 2025, 13, 2),
    ]);
    expect(res.timesAsked).toBe(3);
    expect(res.distinctYears).toEqual([2022, 2024, 2025]);
    expect(res.latestYear).toBe(2025);
    expect(res.maxMarks).toBe(16);
    expect(res.occurrences).toHaveLength(4);
  });

  it("ranks with editable weights and never promises next-exam appearance", () => {
    const must = rankGroup({
      timesAsked: 5,
      totalPapers: 6,
      latestYear: 2026,
      minYear: 2021,
      maxYear: 2026,
      maxMarks: 16,
      globalMaxMarks: 16,
    });
    expect(must.priorityLabel).toBe("Must study");
    expect(must.score).toBeGreaterThan(0.8);
    expect(must.rankReason.toLowerCase()).not.toContain("will appear");

    const low = rankGroup({
      timesAsked: 1,
      totalPapers: 6,
      latestYear: 2021,
      minYear: 2021,
      maxYear: 2026,
      maxMarks: 2,
      globalMaxMarks: 16,
    });
    expect(low.priorityLabel).toBe("If time permits");
  });

  it("treats numerical problems with different input values as NOT same", () => {
    expect(
      hasDifferentNumericValues(
        "Calculate CRC for 1011001 with divisor 1011.",
        "Calculate CRC for 1101011 with divisor 1101."
      )
    ).toBe(true);
    expect(
      hasDifferentNumericValues(
        "Calculate CRC for 1011001 with divisor 1011.",
        "Find the CRC for message 1011001 and generator 1011."
      )
    ).toBe(false);
  });

  it("generates valid CSV and PDF binary buffers", () => {
    const dto = {
      subject: {
        id: "s1",
        name: "Computer Networks",
        code: "CS3591",
        weightFrequency: 0.5,
        weightRecency: 0.25,
        weightMarks: 0.25,
      },
      totalPapers: 5,
      donePapers: 5,
      minYear: 2021,
      maxYear: 2025,
      repeatedCount: 1,
      canUndo: false,
      groups: [
        {
          id: "g1",
          representativeQuestionId: "q1",
          displayText: "Explain the TCP three-way handshake with a neat diagram.",
          timesAsked: 4,
          score: 0.88,
          priorityLabel: "Must study",
          rankReason: "Asked in 4 of 5 papers, latest in 2025, up to 16 marks.",
          isNotImportant: false,
          distinctYears: [2021, 2022, 2024, 2025],
          latestYear: 2025,
          maxMarks: 16,
          language: "en",
          occurrences: [makeMember("q1", "p2025", 2025, 16, 2)],
        },
      ],
    };

    const csv = buildCsvReport(dto);
    expect(csv).toContain("Must study");
    expect(csv).toContain("TCP three-way handshake");

    const pdf = buildPdfReportBuffer(dto, true);
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1000);
  });
});
