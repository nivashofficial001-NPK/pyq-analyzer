import { describe, expect, it } from "vitest";
import {
  detectYearAndSession,
  resolveMimeType,
  sha256Buffer,
  validateFileMagicBytes,
} from "@/lib/files";

describe("file utilities", () => {
  it("computes deterministic SHA-256 hashes for duplicate blocking", () => {
    const a = Buffer.from("same paper bytes");
    const b = Buffer.from("same paper bytes");
    const c = Buffer.from("different paper bytes");
    expect(sha256Buffer(a)).toBe(sha256Buffer(b));
    expect(sha256Buffer(a)).not.toBe(sha256Buffer(c));
  });

  it("auto-detects year and exam session from common filenames", () => {
    expect(detectYearAndSession("CS3591_April_May_2024.pdf")).toEqual({
      year: 2024,
      session: "April/May",
    });
    expect(detectYearAndSession("CN-Nov-2023-scanned.jpg")).toEqual({
      year: 2023,
      session: "Nov/Dec",
    });
    expect(detectYearAndSession("photo_001.png")).toEqual({
      year: null,
      session: null,
    });
  });

  it("validates allowed MIME types and rejects unsupported extensions", () => {
    expect(resolveMimeType("paper.pdf", "")).toBe("application/pdf");
    expect(resolveMimeType("photo.jpeg", "")).toBe("image/jpeg");
    expect(resolveMimeType("scan.png", "image/png")).toBe("image/png");
    expect(resolveMimeType("notes.docx", "application/msword")).toBeNull();
  });

  it("checks magic bytes against declared MIME type", () => {
    expect(validateFileMagicBytes(Buffer.from("%PDF-1.7 test"), "application/pdf")).toBe(true);
    expect(validateFileMagicBytes(Buffer.from("not a pdf"), "application/pdf")).toBe(false);
    expect(
      validateFileMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")
    ).toBe(true);
    expect(
      validateFileMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d]), "image/png")
    ).toBe(true);
  });
});
