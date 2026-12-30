"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Plus, Trash2 } from "lucide-react";

interface SubjectSummary {
  id: string;
  name: string;
  code: string | null;
  paperCount: number;
  unitCount: number;
  minYear: number | null;
  maxYear: number | null;
  updatedAt: string;
}

interface UnitDraft {
  unitNumber: string;
  title: string;
  keywords: string;
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [units, setUnits] = useState<UnitDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function loadSubjects() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/subjects", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load subjects.");
      setSubjects(data.subjects || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load subjects.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSubjects();
  }, []);

  function addUnitRow() {
    setUnits((prev) => [
      ...prev,
      { unitNumber: String(prev.length + 1), title: "", keywords: "" },
    ]);
  }

  function updateUnit(index: number, field: keyof UnitDraft, value: string) {
    setUnits((prev) =>
      prev.map((u, i) => (i === index ? { ...u, [field]: value } : u))
    );
  }

  function removeUnit(index: number) {
    setUnits((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setFormError("Enter a subject name (at least 2 characters).");
      return;
    }

    const cleanUnits = units
      .filter((u) => u.title.trim().length > 0)
      .map((u) => ({
        unitNumber: Number(u.unitNumber) || 1,
        title: u.title.trim(),
        keywords: u.keywords.trim(),
      }));

    setSubmitting(true);
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          code: code.trim(),
          units: cleanUnits,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create subject.");
      setName("");
      setCode("");
      setUnits([]);
      setShowCreate(false);
      await loadSubjects();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not create subject.");
    } finally {
      setSubmitting(false);
    }
  }

  function formatPaperMeta(s: SubjectSummary): string {
    if (s.paperCount === 0) return "No papers yet";
    const countLabel = `${s.paperCount} ${s.paperCount === 1 ? "paper" : "papers"}`;
    if (s.minYear && s.maxYear) {
      return s.minYear === s.maxYear
        ? `${countLabel} · ${s.minYear}`
        : `${countLabel} · ${s.minYear}–${s.maxYear}`;
    }
    return countLabel;
  }

  return (
    <div>
      {/* Editorial Index Masthead */}
      <div className="flex flex-col gap-3 border-b-2 border-[var(--rule-strong)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
            Exam Reference Index
          </p>
          <h1 className="mt-1 font-question text-[28px] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)]">
            Subjects
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-4 text-[13px] font-medium text-white hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" />
          {showCreate ? "Close" : "New subject"}
        </button>
      </div>

      {/* Create Subject Drawer */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="mt-5 rounded-[4px] border border-[var(--rule)] bg-[var(--surface)] p-5"
        >
          <h2 className="text-[14px] font-semibold text-[var(--ink)]">Add a subject</h2>
          <p className="mt-0.5 text-[12px] text-[var(--ink-secondary)]">
            Optional syllabus units help organize questions by topic later.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="subject-name"
                className="mb-1.5 block text-[12px] font-medium text-[var(--ink)]"
              >
                Subject name
              </label>
              <input
                id="subject-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Computer Networks"
                className="h-9 w-full rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-3 text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-tertiary)]"
              />
            </div>
            <div>
              <label
                htmlFor="subject-code"
                className="mb-1.5 block text-[12px] font-medium text-[var(--ink)]"
              >
                Subject code
              </label>
              <input
                id="subject-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CS3591"
                className="h-9 w-full rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-3 text-[14px] uppercase text-[var(--ink)] placeholder:normal-case placeholder:text-[var(--ink-tertiary)]"
              />
            </div>
          </div>

          <div className="mt-4 border-t border-[var(--rule)] pt-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[var(--ink)]">
                Syllabus units (optional)
              </span>
              <button
                type="button"
                onClick={addUnitRow}
                className="text-[12px] font-medium text-[var(--accent)] hover:underline"
              >
                + Add unit
              </button>
            </div>
            {units.length > 0 && (
              <div className="mt-2.5 space-y-2">
                {units.map((unit, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-[64px_1fr_1fr_36px]">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      aria-label={`Unit ${idx + 1} number`}
                      value={unit.unitNumber}
                      onChange={(e) => updateUnit(idx, "unitNumber", e.target.value)}
                      className="h-9 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[13px] tabular-nums"
                    />
                    <input
                      type="text"
                      aria-label={`Unit ${idx + 1} title`}
                      placeholder="Unit title"
                      value={unit.title}
                      onChange={(e) => updateUnit(idx, "title", e.target.value)}
                      className="h-9 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-3 text-[13px]"
                    />
                    <input
                      type="text"
                      aria-label={`Unit ${idx + 1} keywords`}
                      placeholder="Keywords (comma-separated)"
                      value={unit.keywords}
                      onChange={(e) => updateUnit(idx, "keywords", e.target.value)}
                      className="h-9 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-3 text-[13px]"
                    />
                    <button
                      type="button"
                      onClick={() => removeUnit(idx)}
                      aria-label={`Remove unit ${idx + 1}`}
                      className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] text-[var(--ink-secondary)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {formError && (
            <p className="mt-3 text-[13px] text-[var(--danger)]" role="alert">
              {formError}
            </p>
          )}

          <div className="mt-5 flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="h-9 rounded-[4px] bg-[var(--accent)] px-4 text-[13px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {submitting ? "Creating..." : "Create subject"}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="h-9 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-4 text-[13px] text-[var(--ink)] hover:bg-[var(--surface-hover)]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Catalog List */}
      <div className="mt-1">
        {loading ? (
          <div className="divide-y divide-[var(--rule)] border-b border-[var(--rule)]">
            {[1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between py-5">
                <div className="h-5 w-52 rounded-[4px] bg-[var(--surface)]" />
                <div className="h-4 w-28 rounded-[4px] bg-[var(--surface)]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="mt-5 rounded-[4px] border border-[var(--danger)]/40 bg-[var(--danger-bg)] p-4 text-[13px] text-[var(--danger)]">
            <p>{error}</p>
            <button
              type="button"
              onClick={loadSubjects}
              className="mt-2 font-medium text-[var(--accent)] hover:underline"
            >
              Retry
            </button>
          </div>
        ) : subjects.length === 0 ? (
          <div className="border-b border-[var(--rule)] py-16">
            <div className="mx-auto max-w-md text-center">
              <p className="font-question text-[20px] font-medium text-[var(--ink)]">
                Start your exam archive
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                Create a subject, upload previous year papers, and get a ranked list of repeated questions with a separate downloadable PDF report.
              </p>
              {!showCreate && (
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="mt-5 h-9 rounded-[4px] bg-[var(--accent)] px-4 text-[13px] font-medium text-white hover:bg-[var(--accent-hover)]"
                >
                  New subject
                </button>
              )}
              <ol className="mt-8 grid grid-cols-3 gap-3 border-t border-[var(--rule)] pt-5 text-left text-[12px] text-[var(--ink-secondary)]">
                <li>
                  <span className="block text-[11px] font-semibold tabular-nums text-[var(--ink)]">01</span>
                  Upload PDFs or photos
                </li>
                <li>
                  <span className="block text-[11px] font-semibold tabular-nums text-[var(--ink)]">02</span>
                  Count repeats with proof
                </li>
                <li>
                  <span className="block text-[11px] font-semibold tabular-nums text-[var(--ink)]">03</span>
                  Export repeated PDF
                </li>
              </ol>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--rule)] border-b border-[var(--rule)]">
            {subjects.map((subject, idx) => (
              <li key={subject.id}>
                <Link
                  href={`/subjects/${subject.id}`}
                  className="group grid grid-cols-[28px_1fr_auto] items-center gap-3 py-4 hover:bg-[var(--surface-hover)] sm:grid-cols-[36px_1fr_auto] sm:px-2"
                >
                  <span className="text-[12px] font-medium tabular-nums text-[var(--ink-tertiary)]">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-question text-[18px] font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
                        {subject.name}
                      </span>
                      {subject.code && (
                        <span className="rounded-[4px] border border-[var(--rule)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-medium tracking-wide text-[var(--ink-secondary)]">
                          {subject.code}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[12px] tabular-nums text-[var(--ink-secondary)]">
                      {formatPaperMeta(subject)}
                      {subject.unitCount > 0 &&
                        ` · ${subject.unitCount} ${subject.unitCount === 1 ? "unit" : "units"}`}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[var(--ink-tertiary)] group-hover:text-[var(--accent)]" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
