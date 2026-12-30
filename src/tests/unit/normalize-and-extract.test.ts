import { describe, expect, it } from "vitest";
import { normalizeQuestionText } from "@/lib/pipeline/normalize";
import { extractionResponseSchema, shouldFlagForReview } from "@/lib/pipeline/extract";

describe("normalization and extraction validation", () => {
  it("normalizes English and Tamil text without destroying Tamil characters", () => {
    expect(normalizeQuestionText("Explain TCP   three-way handshake?")).toBe(
      "explain tcp three-way handshake"
    );
    const tamil = normalizeQuestionText("TCP முவ்வழி கைகுலுக்கல் விளக்குக. [unclear]");
    expect(tamil).toContain("முவ்வழி");
    expect(tamil).toContain("விளக்குக");
    expect(tamil).not.toContain("unclear");
  });

  it("validates strict extraction JSON and flags unclear/low-confidence items", () => {
    const parsed = extractionResponseSchema.parse({
      page_count: 2,
      questions: [
        {
          number: "11",
          part: "B",
          sub_part: "a",
          text_original: "Explain the TCP three-way handshake with diagram.",
          language: "en",
          marks: 16,
          page: 2,
          is_either_or: true,
          confidence: 0.94,
        },
      ],
    });
    expect(parsed.questions).toHaveLength(1);
    expect(shouldFlagForReview(parsed.questions[0]!)).toBe(false);
    expect(
      shouldFlagForReview({ text_original: "Find the value of [unclear].", confidence: 0.9 })
    ).toBe(true);
    expect(
      shouldFlagForReview({ text_original: "Short text", confidence: 0.55 })
    ).toBe(true);
  });
});
