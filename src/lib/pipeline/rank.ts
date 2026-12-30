export type PriorityLabel = "Must study" | "Should study" | "If time permits";

export interface RankingWeights {
  frequency: number;
  recency: number;
  marks: number;
}

export interface RankInput {
  timesAsked: number;
  totalPapers: number;
  latestYear: number | null;
  minYear: number | null;
  maxYear: number | null;
  maxMarks: number | null;
  globalMaxMarks: number;
}

export interface RankOutput {
  score: number;
  freqNorm: number;
  recencyNorm: number;
  marksNorm: number;
  priorityLabel: PriorityLabel;
  rankReason: string;
}

export const DEFAULT_WEIGHTS: RankingWeights = {
  frequency: 0.5,
  recency: 0.25,
  marks: 0.25,
};

function normalizeWeights(w: RankingWeights): RankingWeights {
  const sum = w.frequency + w.recency + w.marks;
  if (sum <= 0) return DEFAULT_WEIGHTS;
  return {
    frequency: w.frequency / sum,
    recency: w.recency / sum,
    marks: w.marks / sum,
  };
}

/**
 * Pure deterministic ranking — NEVER claims a question will appear in the next exam.
 * score = wFreq * frequency + wRecency * recency + wMarks * marks (each scaled 0..1)
 */
export function rankGroup(
  input: RankInput,
  weights: RankingWeights = DEFAULT_WEIGHTS
): RankOutput {
  const w = normalizeWeights(weights);

  const freqNorm =
    input.totalPapers > 0
      ? Math.min(1, Math.max(0, input.timesAsked / input.totalPapers))
      : 0;

  let recencyNorm = 0.5;
  if (
    input.latestYear !== null &&
    input.minYear !== null &&
    input.maxYear !== null
  ) {
    const span = input.maxYear - input.minYear;
    recencyNorm = span > 0 ? (input.latestYear - input.minYear) / span : 1;
  }

  const marksNorm =
    input.maxMarks !== null && input.globalMaxMarks > 0
      ? Math.min(1, Math.max(0, input.maxMarks / input.globalMaxMarks))
      : 0;

  const score = Number(
    (w.frequency * freqNorm + w.recency * recencyNorm + w.marks * marksNorm).toFixed(4)
  );

  let priorityLabel: PriorityLabel = "If time permits";
  if (
    input.totalPapers === 1
      ? score >= 0.7
      : input.timesAsked >= 2 &&
        (score >= 0.65 ||
          (input.totalPapers >= 3 && input.timesAsked >= 3) ||
          input.timesAsked / input.totalPapers >= 0.6)
  ) {
    priorityLabel = "Must study";
  } else if (score >= 0.4 || input.timesAsked >= 2) {
    priorityLabel = "Should study";
  }

  const reasons: string[] = [];
  reasons.push(
    `Asked in ${input.timesAsked} of ${input.totalPapers} ${
      input.totalPapers === 1 ? "paper" : "papers"
    }`
  );
  if (input.latestYear !== null) {
    reasons.push(`latest in ${input.latestYear}`);
  }
  if (input.maxMarks !== null) {
    reasons.push(`up to ${input.maxMarks} marks`);
  }

  return {
    score,
    freqNorm: Number(freqNorm.toFixed(3)),
    recencyNorm: Number(recencyNorm.toFixed(3)),
    marksNorm: Number(marksNorm.toFixed(3)),
    priorityLabel,
    rankReason: `${reasons.join(", ")}.`,
  };
}
