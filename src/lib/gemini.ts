import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is missing in .env.local. Add a valid key on the server and restart."
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

export function getExtractModel(): string {
  return process.env.GEMINI_EXTRACT_MODEL?.trim() || "gemini-3.5-flash";
}

export function getJudgeModel(): string {
  return process.env.GEMINI_JUDGE_MODEL?.trim() || "gemini-3.5-flash-lite";
}

export function getEmbedModel(): string {
  return process.env.GEMINI_EMBED_MODEL?.trim() || "gemini-embedding-2";
}

function isRetryableStatus(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(429|500|502|503|504)\b|quota|rate|timeout|overloaded|fetch failed/i.test(
    msg
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withBackoff<T>(
  fn: () => Promise<T>,
  attempts = 3,
  baseDelayMs = 1500
): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isRetryableStatus(err) || i === attempts - 1) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 400);
      await sleep(baseDelayMs * Math.pow(2, i) + jitter);
    }
  }
  throw lastError;
}

export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const objStart = trimmed.indexOf("{");
  const objEnd = trimmed.lastIndexOf("}");
  if (objStart !== -1 && objEnd > objStart) {
    return trimmed.slice(objStart, objEnd + 1);
  }
  return trimmed;
}
