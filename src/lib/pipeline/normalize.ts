export function normalizeQuestionText(input: string): string {
  return input
    .normalize("NFC")
    .toLowerCase()
    .replace(/\[unclear\]/g, " ")
    .replace(/[^\p{L}\p{M}\p{N}\s.+\-*/=()]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
