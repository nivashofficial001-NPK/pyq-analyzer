import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const ALLOWED_MIME_TYPES = new Map<string, string>([
  ["application/pdf", ".pdf"],
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
]);

const EXTENSION_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export function getUploadsDir(): string {
  const dir = path.resolve(process.cwd(), process.env.UPLOADS_DIR || "./data/uploads");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getMaxUploadBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_MB || 25);
  return (Number.isFinite(mb) && mb > 0 ? mb : 25) * 1024 * 1024;
}

export function sha256Buffer(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function resolveMimeType(fileName: string, reportedType: string): string | null {
  const cleanReported = reportedType.toLowerCase().trim();
  if (ALLOWED_MIME_TYPES.has(cleanReported)) {
    return cleanReported;
  }
  const ext = path.extname(fileName).toLowerCase();
  return EXTENSION_TO_MIME[ext] ?? null;
}

export function validateFileMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === "application/pdf") {
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  return false;
}

export function saveUploadedFile(buffer: Buffer, mimeType: string): string {
  const ext = ALLOWED_MIME_TYPES.get(mimeType) || ".bin";
  const fileName = `${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(getUploadsDir(), fileName);
  fs.writeFileSync(fullPath, buffer);
  return fullPath;
}

export function resolveSafeUploadPath(storedPath: string): string | null {
  if (!storedPath) return null;
  const uploadsRoot = getUploadsDir();
  const resolved = path.resolve(storedPath);
  if (!resolved.startsWith(uploadsRoot + path.sep)) {
    return null;
  }
  return fs.existsSync(resolved) ? resolved : null;
}

export function detectYearAndSession(fileName: string): {
  year: number | null;
  session: string | null;
} {
  const base = fileName.replace(/\.[^.]+$/, "");
  const yearMatch = base.match(/(?:^|[^0-9])(19\d{2}|20\d{2})(?:[^0-9]|$)/);
  const year = yearMatch ? Number(yearMatch[1]) : null;

  const normalized = base.toLowerCase().replace(/[_\-.]+/g, " ");
  let session: string | null = null;
  if (/\b(apr|april|may|summer|even)\b/.test(normalized)) {
    session = "April/May";
  } else if (/\b(nov|november|dec|december|winter|odd)\b/.test(normalized)) {
    session = "Nov/Dec";
  } else if (/\b(mid|internal|cia|cat)\b/.test(normalized)) {
    session = "Internal";
  } else if (/\b(model|sample|mock)\b/.test(normalized)) {
    session = "Model";
  } else if (/\b(annual|final|main)\b/.test(normalized)) {
    session = "Annual";
  }

  return { year, session };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
