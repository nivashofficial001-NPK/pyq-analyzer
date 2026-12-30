import { z } from "zod";

export const unitInputSchema = z.object({
  unitNumber: z.coerce.number().int().min(1).max(20),
  title: z.string().trim().min(1, "Unit title is required").max(160),
  keywords: z.string().trim().max(400).optional().default(""),
});

export const createSubjectSchema = z.object({
  name: z.string().trim().min(2, "Subject name must be at least 2 characters").max(120),
  code: z.string().trim().max(32).optional().default(""),
  units: z.array(unitInputSchema).optional().default([]),
});

export const updatePaperMetadataSchema = z.object({
  year: z.coerce
    .number()
    .int()
    .min(1980, "Year must be 1980 or later")
    .max(2035, "Year must be 2035 or earlier"),
  session: z.string().trim().min(1, "Exam session is required").max(60),
});

export const EXAM_SESSIONS = [
  "April/May",
  "Nov/Dec",
  "Annual",
  "Internal",
  "Model",
  "Supplementary",
] as const;
