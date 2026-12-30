"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Download, Printer } from "lucide-react";
import type { SubjectResultsDTO } from "@/lib/results";

export function PrintReportClient({ results }: { results: SubjectResultsDTO }) {
  const [repeatedOnly, setRepeatedOnly] = useState(true);
  const rows = results.groups.filter(
    (g) => !g.isNotImportant && (!repeatedOnly || g.timesAsked >= 2)
  );
  const yearRange =
    results.minYear && results.maxYear
      ? results.minYear === results.maxYear
        ? `${results.minYear}`
        : `${results.minYear}–${results.maxYear}`
      : "Years pending";

  return (
    <div>
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
        <Link
          href={`/subjects/${results.subject.id}`}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to results
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-[4px] border border-[var(--rule)] text-[12px]">
            <button
              type="button"
              onClick={() => setRepeatedOnly(true)}
              className={`h-8 px-2.5 font-medium ${
                repeatedOnly ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--ink-secondary)]"
              }`}
            >
              Repeated (2×+)
            </button>
            <button
              type="button"
              onClick={() => setRepeatedOnly(false)}
              className={`h-8 px-2.5 font-medium ${
                !repeatedOnly ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--ink-secondary)]"
              }`}
            >
              All questions
            </button>
          </div>
          <a
            href={`/api/subjects/${results.subject.id}/export/pdf${repeatedOnly ? "?repeated=true" : ""}`}
            className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-[var(--rule)] px-3 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)]"
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-3 text-[12px] font-medium text-white hover:bg-[var(--accent-hover)]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable Exam Reference Sheet */}
      <article className="bg-[var(--bg)] text-[var(--ink)]">
        <div className="border-b-2 border-[var(--rule-strong)] pb-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
            {repeatedOnly ? "Repeated Questions Reference Sheet" : "Complete Ranked Question Sheet"}
          </p>
          <h1 className="mt-1 font-question text-[26px] font-semibold">
            {results.subject.name}
            {results.subject.code ? ` (${results.subject.code})` : ""}
          </h1>
          <p className="mt-1 text-[13px] tabular-nums text-[var(--ink-secondary)]">
            {results.donePapers} papers ({yearRange}) · {rows.length} questions · Distinct paper counts only
          </p>
        </div>

        {rows.length === 0 ? (
          <p className="py-12 text-[13px] text-[var(--ink-secondary)]">
            No repeated questions found yet. Upload more papers or switch to &quot;All questions&quot;.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--rule)] border-b border-[var(--rule)]">
            {rows.map((g) => (
              <li
                key={g.id}
                className="grid grid-cols-[54px_1fr] py-3.5 sm:grid-cols-[68px_1fr_76px]"
                style={{ breakInside: "avoid" }}
              >
                <div className="flex items-start justify-center pt-0.5 pr-1">
                  <span
                    className={`inline-flex min-w-[40px] items-center justify-center rounded-[4px] px-1.5 py-0.5 text-[20px] font-semibold leading-none tabular-nums ${
                      g.priorityLabel === "Must study"
                        ? "bg-[#FFE566] text-[#1B1F24]"
                        : ""
                    }`}
                  >
                    {g.timesAsked}×
                  </span>
                </div>
                <div className="min-w-0 border-l border-[var(--rule)] pl-3 sm:pl-4">
                  <p className="font-question text-[15.5px] leading-snug">{g.displayText}</p>
                  <p className="mt-1.5 text-[11px] tabular-nums text-[var(--ink-secondary)]">
                    <span className="font-medium text-[var(--ink)]">{g.priorityLabel}</span>
                    {" · "}
                    {g.occurrences
                      .map(
                        (o) =>
                          `${o.year ?? "?"}${o.session ? " " + o.session : ""} p.${o.page}${
                            o.marks !== null ? ` (${o.marks}m)` : ""
                          }`
                      )
                      .join("  |  ")}
                  </p>
                </div>
                <div className="hidden pt-0.5 text-right text-[12px] tabular-nums text-[var(--ink-secondary)] sm:block">
                  {g.maxMarks !== null ? `${g.maxMarks}m` : "—"}
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>
    </div>
  );
}
