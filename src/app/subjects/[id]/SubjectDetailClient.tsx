"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FileUp,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { EXAM_SESSIONS } from "@/lib/validation";
import type { ResultGroupDTO, SubjectResultsDTO } from "@/lib/results";

interface Subject {
  id: string;
  name: string;
  code: string | null;
  weightFrequency: number;
  weightRecency: number;
  weightMarks: number;
}

interface UnitRow {
  id: string;
  unitNumber: number;
  title: string;
  keywords: string;
}

interface PaperRow {
  id: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  year: number | null;
  session: string | null;
  metadataConfirmed: boolean;
  status: string;
  errorMessage: string | null;
  questionCount?: number;
  reviewCount?: number;
}

interface RejectedItem {
  fileName: string;
  reason: string;
  duplicate?: boolean;
}

const STATUS_LABELS: Record<string, string> = {
  uploaded: "Ready",
  queued: "Queued",
  reading: "Reading",
  extracting: "Extracting",
  grouping: "Grouping",
  done: "Done",
  failed: "Failed",
};

function formatBytesClient(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SubjectDetailClient({ subjectId }: { subjectId: string }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<"results" | "papers">("papers");
  const [subject, setSubject] = useState<Subject | null>(null);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [papers, setPapers] = useState<PaperRow[]>([]);
  const [results, setResults] = useState<SubjectResultsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [rejected, setRejected] = useState<RejectedItem[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const [draftMeta, setDraftMeta] = useState<Record<string, { year: string; session: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  // Results filters & manual controls
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "repeated" | "must">("all");
  const [marksFilter, setMarksFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"importance" | "frequency" | "recent">("importance");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [overrideBusy, setOverrideBusy] = useState(false);

  async function loadAll(silent = false) {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [subRes, resRes] = await Promise.all([
        fetch(`/api/subjects/${subjectId}`, { cache: "no-store" }),
        fetch(`/api/subjects/${subjectId}/results`, { cache: "no-store" }),
      ]);
      const subData = await subRes.json();
      if (!subRes.ok) throw new Error(subData.error || "Could not load subject.");
      setSubject(subData.subject);
      setUnits(subData.units || []);
      const rows: PaperRow[] = subData.papers || [];
      setPapers(rows);

      setDraftMeta((prev) => {
        const next = { ...prev };
        for (const p of rows) {
          if (!next[p.id]) {
            next[p.id] = {
              year: p.year ? String(p.year) : "",
              session: p.session || "April/May",
            };
          }
        }
        return next;
      });

      if (resRes.ok) {
        const resData = (await resRes.json()) as SubjectResultsDTO;
        setResults(resData);
        if (!silent && resData.groups.length > 0) {
          setTab("results");
        }
      }
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : "Could not load subject.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectId]);

  const isProcessing = papers.some((p) =>
    ["queued", "reading", "extracting", "grouping"].includes(p.status)
  );
  const prevProcessing = useRef(false);

  useEffect(() => {
    if (!isProcessing) {
      if (prevProcessing.current) {
        prevProcessing.current = false;
        loadAll(true).then(() => setTab("results"));
      }
      return;
    }
    prevProcessing.current = true;
    const timer = window.setInterval(() => {
      loadAll(true);
    }, 2000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isProcessing, subjectId]);

  async function uploadFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploading(true);
    setActionNotice(null);
    setRejected([]);
    const formData = new FormData();
    for (const file of files) {
      formData.append("files", file);
    }

    try {
      const res = await fetch(`/api/subjects/${subjectId}/papers`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      const addedCount = Array.isArray(data.created) ? data.created.length : 0;
      const rejectedList: RejectedItem[] = Array.isArray(data.rejected) ? data.rejected : [];
      setRejected(rejectedList);
      if (addedCount > 0) {
        setActionNotice(
          `Uploaded ${addedCount} ${addedCount === 1 ? "paper" : "papers"}. Confirm years if needed, then click "Analyze & build PDF".`
        );
        setTab("papers");
      } else if (!res.ok && rejectedList.length === 0) {
        setRejected([{ fileName: "Upload", reason: data.error || "Upload failed." }]);
      }
      await loadAll(true);
    } catch (err) {
      setRejected([
        { fileName: "Upload", reason: err instanceof Error ? err.message : "Network error." },
      ]);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function startFullAnalysis() {
    setAnalyzing(true);
    setActionNotice(null);
    setRejected([]);
    try {
      const res = await fetch(`/api/subjects/${subjectId}/analyze`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start analysis.");
      setActionNotice(
        "Reading papers, extracting exact wording, grouping same questions, and counting distinct repeats."
      );
      await loadAll(true);
    } catch (err) {
      setRejected([
        { fileName: "Analysis", reason: err instanceof Error ? err.message : "Failed to start." },
      ]);
    } finally {
      setAnalyzing(false);
    }
  }

  async function retryPaper(paperId: string) {
    setActionNotice(null);
    const res = await fetch(`/api/papers/${paperId}/extract`, { method: "POST" });
    if (res.ok) {
      setActionNotice("Paper queued for extraction.");
      await loadAll(true);
    }
  }

  async function confirmPaper(paperId: string) {
    const draft = draftMeta[paperId];
    if (!draft) return;
    setRowErrors((prev) => ({ ...prev, [paperId]: "" }));
    setSavingId(paperId);
    try {
      const res = await fetch(`/api/papers/${paperId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: Number(draft.year), session: draft.session }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save.");
      setPapers((prev) =>
        prev.map((p) => (p.id === paperId ? { ...p, ...data.paper } : p))
      );
    } catch (err) {
      setRowErrors((prev) => ({
        ...prev,
        [paperId]: err instanceof Error ? err.message : "Could not save.",
      }));
    } finally {
      setSavingId(null);
    }
  }

  async function deletePaper(paperId: string) {
    if (!window.confirm("Remove this paper and its extracted questions?")) return;
    const res = await fetch(`/api/papers/${paperId}`, { method: "DELETE" });
    if (res.ok) await loadAll(true);
  }

  async function deleteSubject() {
    if (!window.confirm("Delete this subject and all uploaded papers?")) return;
    const res = await fetch(`/api/subjects/${subjectId}`, { method: "DELETE" });
    if (res.ok) router.push("/");
  }

  async function applyOverride(payload: Record<string, string>) {
    setOverrideBusy(true);
    try {
      const res = await fetch(`/api/subjects/${subjectId}/overrides`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const d = await res.json();
        setActionNotice(d.error || "Action failed.");
      } else {
        setMergeSourceId(null);
        await loadAll(true);
      }
    } finally {
      setOverrideBusy(false);
    }
  }

  const availableMarks = useMemo(() => {
    const set = new Set<number>();
    for (const g of results?.groups || []) {
      if (g.maxMarks !== null) set.add(g.maxMarks);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [results]);

  const mustStudyCount = useMemo(
    () =>
      (results?.groups || []).filter(
        (g) => !g.isNotImportant && g.priorityLabel === "Must study"
      ).length,
    [results]
  );

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (results?.groups || []).filter((g) => {
      if (!showHidden && g.isNotImportant) return false;
      if (filterMode === "repeated" && g.timesAsked < 2) return false;
      if (filterMode === "must" && g.priorityLabel !== "Must study") return false;
      if (marksFilter !== "all" && String(g.maxMarks ?? "") !== marksFilter) return false;
      if (q) {
        const hay = `${g.displayText} ${g.occurrences.map((o) => o.textOriginal).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "frequency") {
        if (b.timesAsked !== a.timesAsked) return b.timesAsked - a.timesAsked;
        return b.score - a.score;
      }
      if (sortBy === "recent") {
        const ya = a.latestYear ?? 0;
        const yb = b.latestYear ?? 0;
        if (yb !== ya) return yb - ya;
        return b.timesAsked - a.timesAsked;
      }
      if (b.score !== a.score) return b.score - a.score;
      return b.timesAsked - a.timesAsked;
    });
  }, [results, search, filterMode, marksFilter, sortBy, showHidden]);

  if (loading) {
    return (
      <div className="space-y-4 py-6">
        <div className="h-8 w-64 rounded-[4px] bg-[var(--surface)]" />
        <div className="h-4 w-48 rounded-[4px] bg-[var(--surface)]" />
        <div className="mt-8 space-y-3 border-t border-[var(--rule)] pt-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-[4px] bg-[var(--surface)]" />
          ))}
        </div>
      </div>
    );
  }
  if (error || !subject) {
    return (
      <div className="rounded-[4px] border border-[var(--danger)]/40 bg-[var(--danger-bg)] p-4 text-[13px] text-[var(--danger)]">
        <p>{error || "Subject not found."}</p>
        <Link href="/" className="mt-2 inline-block font-medium text-[var(--accent)] hover:underline">
          Back to subjects
        </Link>
      </div>
    );
  }

  const yearSpan =
    results?.minYear && results?.maxYear
      ? results.minYear === results.maxYear
        ? `${results.minYear}`
        : `${results.minYear}–${results.maxYear}`
      : null;

  const doneCount = papers.filter((p) => p.status === "done").length;

  return (
    <div>
      {/* Breadcrumb */}
      <Link
        href="/"
        className="mb-3 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All subjects
      </Link>

      {/* Double-rule Editorial Masthead */}
      <div className="flex flex-col gap-4 border-b-2 border-[var(--rule-strong)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {subject.code && (
                <span className="rounded-[4px] border border-[var(--rule)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-[var(--ink-secondary)]">
                  {subject.code}
                </span>
              )}
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
                Question Index
              </span>
            </div>
            <button
              type="button"
              onClick={deleteSubject}
              aria-label="Delete subject"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[var(--rule)] text-[var(--ink-secondary)] hover:text-[var(--danger)] sm:hidden"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <h1 className="mt-1.5 font-question text-[28px] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)]">
            {subject.name}
          </h1>
          {/* Inline typographic meta line (NO stat cards) */}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] tabular-nums text-[var(--ink-secondary)]">
            <span>
              {papers.length} {papers.length === 1 ? "paper" : "papers"}
              {yearSpan ? ` (${yearSpan})` : ""}
            </span>
            {results && results.groups.length > 0 && (
              <>
                <span aria-hidden="true" className="text-[var(--rule)]">|</span>
                <span>{results.repeatedCount} repeated</span>
                <span aria-hidden="true" className="text-[var(--rule)]">|</span>
                <span className="text-[var(--ink)]">{mustStudyCount} must study</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(e) => e.target.files && uploadFiles(e.target.files)}
            className="hidden"
            aria-label="Upload question paper files"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/jpeg,image/png"
            capture="environment"
            onChange={(e) => e.target.files && uploadFiles(e.target.files)}
            className="hidden"
            aria-label="Take photo of question paper"
          />
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-3 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] disabled:opacity-50 sm:hidden"
          >
            <Camera className="h-3.5 w-3.5" />
            Scan photo
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-3 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : "Upload papers"}
          </button>
          {papers.length > 0 && (
            <button
              type="button"
              onClick={startFullAnalysis}
              disabled={analyzing || isProcessing}
              className="inline-flex h-9 items-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-3.5 text-[12px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {isProcessing
                ? "Analyzing..."
                : analyzing
                  ? "Starting..."
                  : results && results.groups.length > 0
                    ? "Re-analyze"
                    : "Analyze & build PDF"}
            </button>
          )}
          <button
            type="button"
            onClick={deleteSubject}
            aria-label="Delete subject"
            className="hidden h-9 w-9 items-center justify-center rounded-[4px] border border-[var(--rule)] text-[var(--ink-secondary)] hover:text-[var(--danger)] sm:inline-flex"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Live progress bar (minimal hairline rule, zero glow/gradients) */}
      {isProcessing && (
        <div className="mt-4 rounded-[4px] border border-[var(--rule)] bg-[var(--surface)] px-4 py-3">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium text-[var(--ink)]">
              {papers.some((p) => p.status === "grouping")
                ? "Grouping equivalent questions & counting repeats..."
                : "Extracting questions from uploaded papers..."}
            </span>
            <span className="tabular-nums text-[12px] text-[var(--ink-secondary)]">
              {doneCount} / {papers.length} done
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-[2px] bg-[var(--rule)]">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-300"
              style={{
                width: `${papers.length > 0 ? Math.max(8, Math.round((doneCount / papers.length) * 100)) : 10}%`,
              }}
            />
          </div>
        </div>
      )}

      {actionNotice && !isProcessing && (
        <p className="mt-4 rounded-[4px] border border-[var(--rule)] bg-[var(--surface)] px-4 py-2.5 text-[13px] text-[var(--ink)]">
          {actionNotice}
        </p>
      )}

      {rejected.length > 0 && (
        <div
          className="mt-4 rounded-[4px] border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-4 py-2.5 text-[13px] text-[var(--danger)]"
          role="alert"
        >
          <ul className="list-disc space-y-0.5 pl-4 text-[12px]">
            {rejected.map((item, idx) => (
              <li key={idx}>
                <span className="font-medium">{item.fileName}:</span> {item.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Primary View Tabs + Desktop Export Bar */}
      <div className="mt-6 flex items-center justify-between border-b border-[var(--rule)]">
        <div className="flex gap-6">
          <button
            type="button"
            onClick={() => setTab("results")}
            className={`-mb-px border-b-2 pb-2.5 text-[13px] font-medium ${tab === "results"
              ? "border-[var(--rule-strong)] text-[var(--ink)]"
              : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
          >
            Results
            {results && results.groups.length > 0 && (
              <span className="ml-1.5 tabular-nums text-[12px] text-[var(--ink-secondary)]">
                {results.groups.filter((g) => !g.isNotImportant).length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab("papers")}
            className={`-mb-px border-b-2 pb-2.5 text-[13px] font-medium ${tab === "papers"
              ? "border-[var(--rule-strong)] text-[var(--ink)]"
              : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
          >
            Papers
            <span className="ml-1.5 tabular-nums text-[12px] text-[var(--ink-secondary)]">
              {papers.length}
            </span>
          </button>
        </div>

        {results && results.groups.length > 0 && (
          <div className="hidden items-center gap-1.5 pb-2 sm:flex">
            <a
              href={`/api/subjects/${subjectId}/export/pdf?repeated=true`}
              className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-3 text-[12px] font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              <Download className="h-3.5 w-3.5" />
              Repeated PDF
            </a>
            <a
              href={`/api/subjects/${subjectId}/export/pdf`}
              className="inline-flex h-8 items-center rounded-[4px] border border-[var(--rule)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)]"
            >
              Full PDF
            </a>
            <a
              href={`/api/subjects/${subjectId}/export/csv`}
              className="inline-flex h-8 items-center rounded-[4px] border border-[var(--rule)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)]"
            >
              CSV
            </a>
            <Link
              href={`/subjects/${subjectId}/report`}
              className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-[var(--rule)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </Link>
          </div>
        )}
      </div>

      {/* ========================= RESULTS TAB ========================= */}
      {tab === "results" && (
        <div className="mt-4">
          {!results || results.groups.length === 0 ? (
            <div className="border-b border-[var(--rule)] py-14 text-center">
              <p className="font-question text-[19px] font-medium text-[var(--ink)]">
                No ranked questions yet
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-[13px] text-[var(--ink-secondary)]">
                Upload previous year papers in the Papers tab and click{" "}
                <strong className="font-medium text-[var(--ink)]">Analyze &amp; build PDF</strong>{" "}
                to see repeated counts and export your study PDF.
              </p>
              {papers.length > 0 && (
                <button
                  type="button"
                  onClick={startFullAnalysis}
                  disabled={isProcessing}
                  className="mt-4 h-9 rounded-[4px] bg-[var(--accent)] px-4 text-[13px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  Analyze &amp; build PDF
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Compact Filter Toolbar */}
              <div className="flex flex-wrap items-center gap-2 pb-3">
                <div className="flex overflow-hidden rounded-[4px] border border-[var(--rule)] text-[12px]">
                  {(
                    [
                      ["all", "All"],
                      ["repeated", `Repeated (${results.repeatedCount})`],
                      ["must", `Must study (${mustStudyCount})`],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFilterMode(val)}
                      className={`h-8 whitespace-nowrap px-2.5 font-medium ${filterMode === val
                        ? "bg-[var(--ink)] text-[var(--bg)]"
                        : "bg-[var(--bg)] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
                        }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter by marks"
                  value={marksFilter}
                  onChange={(e) => setMarksFilter(e.target.value)}
                  className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px] text-[var(--ink)]"
                >
                  <option value="all">All marks</option>
                  {availableMarks.map((m) => (
                    <option key={m} value={String(m)}>
                      {m} marks
                    </option>
                  ))}
                </select>

                <div className="relative min-w-[160px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-[var(--ink-tertiary)]" />
                  <input
                    type="search"
                    placeholder="Search wording..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-8 w-full rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] pl-8 pr-2.5 text-[12px] text-[var(--ink)] placeholder:text-[var(--ink-tertiary)]"
                  />
                </div>

                <select
                  aria-label="Sort questions"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "importance" | "frequency" | "recent")}
                  className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px] text-[var(--ink)]"
                >
                  <option value="importance">Sort: Importance</option>
                  <option value="frequency">Sort: Most repeated</option>
                  <option value="recent">Sort: Most recent</option>
                </select>

                {results.canUndo && (
                  <button
                    type="button"
                    disabled={overrideBusy}
                    onClick={() => applyOverride({ action: "undo" })}
                    className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-[var(--rule)] px-2.5 text-[12px] font-medium text-[var(--accent)] hover:bg-[var(--surface-hover)]"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Undo
                  </button>
                )}
              </div>

              {mergeSourceId && (
                <div className="mb-3 flex items-center justify-between rounded-[4px] border border-[var(--accent)] bg-[var(--surface)] px-3.5 py-2 text-[12px]">
                  <span className="font-medium text-[var(--ink)]">
                    Select another question row to merge into it.
                  </span>
                  <button
                    type="button"
                    onClick={() => setMergeSourceId(null)}
                    className="font-medium text-[var(--accent)] hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* Column Header Rule */}
              <div className="hidden grid-cols-[72px_1fr_84px] border-y border-[var(--rule-strong)] py-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--ink-secondary)] sm:grid">
                <div className="text-center">Asked</div>
                <div className="border-l border-[var(--rule)] pl-4">Question &amp; Years</div>
                <div className="text-right">Weight</div>
              </div>

              {/* Swiss Exam-Reference-Book List */}
              {filteredGroups.length === 0 ? (
                <div className="border-b border-[var(--rule)] py-12 text-center text-[13px] text-[var(--ink-secondary)]">
                  No questions match these filters.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--rule)] border-b border-[var(--rule)]">
                  {filteredGroups.map((g: ResultGroupDTO) => {
                    const isExpanded = expandedId === g.id;
                    const isMust = g.priorityLabel === "Must study";
                    const isShould = g.priorityLabel === "Should study";

                    return (
                      <li
                        key={g.id}
                        className={g.isNotImportant ? "opacity-50" : undefined}
                      >
                        <div
                          onClick={() => {
                            if (mergeSourceId && mergeSourceId !== g.id) {
                              applyOverride({
                                action: "merge",
                                sourceGroupId: mergeSourceId,
                                targetGroupId: g.id,
                              });
                              return;
                            }
                            setExpandedId(isExpanded ? null : g.id);
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setExpandedId(isExpanded ? null : g.id);
                            }
                          }}
                          className={`grid cursor-pointer grid-cols-[54px_1fr] py-4 sm:grid-cols-[72px_1fr_84px] ${isExpanded
                            ? "bg-[var(--surface)]"
                            : "hover:bg-[var(--surface-hover)]"
                            }`}
                        >
                          {/* Signature Left-Margin Repeat Count */}
                          <div className="flex flex-col items-center justify-start pt-0.5 pr-1">
                            <span
                              className={`inline-flex min-w-[42px] items-center justify-center rounded-[4px] px-1.5 py-0.5 text-[22px] font-semibold leading-none tracking-[-0.02em] tabular-nums ${isMust
                                ? "bg-[var(--highlight-bg)] text-[var(--highlight-ink)]"
                                : isShould
                                  ? "border border-[var(--rule-strong)] text-[var(--ink)]"
                                  : "text-[var(--ink-secondary)]"
                                }`}
                            >
                              {g.timesAsked}×
                            </span>
                            {isMust && (
                              <span className="mt-1.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-[var(--ink)]">
                                Must
                              </span>
                            )}
                          </div>

                          {/* Question Text & Year Stamps */}
                          <div className="min-w-0 border-l border-[var(--rule)] pl-3 sm:pl-4">
                            <p className="max-w-[68ch] font-question text-[17px] leading-[1.42] text-[var(--ink)]">
                              {g.displayText}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] tabular-nums">
                              {g.distinctYears.map((yr) => (
                                <span
                                  key={yr}
                                  className="rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-1.5 py-0.5 font-medium text-[var(--ink)]"
                                >
                                  {yr}
                                </span>
                              ))}
                              {g.maxMarks !== null && (
                                <span className="text-[var(--ink-secondary)] sm:hidden">
                                  {g.maxMarks} marks
                                </span>
                              )}
                              <span className="inline-flex items-center gap-0.5 pl-1 text-[var(--ink-secondary)]">
                                {isExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5" />
                                )}
                                {g.occurrences.length}{" "}
                                {g.occurrences.length === 1 ? "source" : "sources"}
                              </span>
                            </div>
                          </div>

                          {/* Right-Margin Marks (desktop) */}
                          <div className="hidden pr-2 pt-0.5 text-right sm:block">
                            <p className="text-[13px] font-medium tabular-nums text-[var(--ink)]">
                              {g.maxMarks !== null ? `${g.maxMarks}m` : "—"}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                              {g.priorityLabel}
                            </p>
                          </div>
                        </div>

                        {/* Expanded Source Proof Drawer */}
                        {isExpanded && (
                          <div className="border-t border-[var(--rule)] bg-[var(--surface)] px-4 py-4 sm:pl-[88px] sm:pr-6">
                            <p className="mb-3 text-[12px] text-[var(--ink-secondary)]">
                              <span className="font-medium text-[var(--ink)]">Ranking basis:</span>{" "}
                              {g.rankReason}
                            </p>

                            <ul className="space-y-3">
                              {g.occurrences.map((occ) => (
                                <li
                                  key={occ.questionId}
                                  className="border-l-2 border-[var(--rule-strong)]/40 pl-3.5"
                                >
                                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-[11px] tabular-nums text-[var(--ink-secondary)]">
                                    <span>
                                      <strong className="font-medium text-[var(--ink)]">
                                        {occ.year ?? "Year unset"}
                                        {occ.session ? ` · ${occ.session}` : ""}
                                      </strong>
                                      {" · "}Page {occ.page}
                                      {occ.marks !== null ? ` · ${occ.marks} marks` : ""}
                                    </span>
                                    <div className="flex items-center gap-3">
                                      <Link
                                        href={`/subjects/${subjectId}/papers/${occ.paperId}`}
                                        className="font-medium text-[var(--accent)] hover:underline"
                                      >
                                        View source
                                      </Link>
                                      {g.occurrences.length > 1 && (
                                        <button
                                          type="button"
                                          disabled={overrideBusy}
                                          onClick={() =>
                                            applyOverride({
                                              action: "split",
                                              questionId: occ.questionId,
                                            })
                                          }
                                          className="font-medium text-[var(--accent)] hover:underline"
                                        >
                                          Split out
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <p className="mt-1 max-w-[65ch] font-question text-[14.5px] leading-snug text-[var(--ink)]">
                                    {occ.textOriginal}
                                  </p>
                                </li>
                              ))}
                            </ul>

                            <div className="mt-4 flex flex-wrap gap-4 border-t border-[var(--rule)] pt-3 text-[12px]">
                              <button
                                type="button"
                                onClick={() => setMergeSourceId(g.id)}
                                className="font-medium text-[var(--accent)] hover:underline"
                              >
                                Merge with another
                              </button>
                              <button
                                type="button"
                                disabled={overrideBusy}
                                onClick={() =>
                                  applyOverride({
                                    action: g.isNotImportant ? "restore" : "not_important",
                                    groupId: g.id,
                                  })
                                }
                                className="text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                              >
                                {g.isNotImportant ? "Restore question" : "Mark not important"}
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {results.groups.some((g) => g.isNotImportant) && (
                <div className="mt-3 text-right">
                  <button
                    type="button"
                    onClick={() => setShowHidden((v) => !v)}
                    className="text-[12px] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  >
                    {showHidden ? "Hide" : "Show"} marked not important
                  </button>
                </div>
              )}

              {/* Sticky Thumb-Friendly Mobile Export Bar (360px + safe-area) */}
              <div className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-2 border-t border-[var(--rule)] bg-[var(--bg)] px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] sm:hidden">
                  <a
                    href={`/api/subjects/${subjectId}/export/pdf?repeated=true`}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-3 text-[12px] font-medium text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Repeated PDF
                  </a>
                  <a
                    href={`/api/subjects/${subjectId}/export/pdf`}
                    className="inline-flex h-9 items-center rounded-[4px] border border-[var(--rule)] px-3 text-[12px] font-medium text-[var(--ink)]"
                  >
                    Full
                  </a>
                  <Link
                    href={`/subjects/${subjectId}/report`}
                    className="inline-flex h-9 items-center gap-1 rounded-[4px] border border-[var(--rule)] px-3 text-[12px] font-medium text-[var(--ink)]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </>
          )}
            </div>
      )}

          {/* ========================= PAPERS TAB ========================= */}
          {tab === "papers" && (
            <div className="mt-5">
              {/* Editorial Dropzone Tray */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (e.dataTransfer.files?.length) uploadFiles(e.dataTransfer.files);
                }}
                className={`rounded-[4px] border border-dashed px-4 py-8 text-center ${dragOver
                  ? "border-[var(--accent)] bg-[var(--surface)]"
                  : "border-[var(--rule)] bg-[var(--surface)]/50"
                  }`}
              >
                <FileUp className="mx-auto mb-2 h-5 w-5 text-[var(--ink-secondary)]" />
                <p className="text-[14px] font-medium text-[var(--ink)]">
                  Drop question papers here, or{" "}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[var(--accent)] underline-offset-2 hover:underline"
                  >
                    choose files
                  </button>
                </p>
                <p className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
                  <span className="rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-1.5 py-0.5 font-medium">PDF</span>
                  <span className="rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-1.5 py-0.5 font-medium">JPG</span>
                  <span className="rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-1.5 py-0.5 font-medium">PNG</span>
                  <span className="pl-1">English, Tamil &amp; scanned photos · Max 25 MB</span>
                </p>
              </div>

              {papers.length === 0 ? (
                <div className="border-b border-[var(--rule)] py-10 text-center text-[13px] text-[var(--ink-secondary)]">
                  No papers uploaded yet.
                </div>
              ) : (
                <ul className="mt-5 divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
                  {papers.map((paper) => {
                    const draft = draftMeta[paper.id] || { year: "", session: "April/May" };
                    const rowErr = rowErrors[paper.id];
                    const qCount = paper.questionCount || 0;
                    const statusLabel = STATUS_LABELS[paper.status] || paper.status;

                    return (
                      <li key={paper.id} className="py-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={`/api/papers/${paper.id}/file`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="truncate text-[14px] font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline"
                              >
                                {paper.originalName}
                              </a>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--ink-tertiary)]" />
                              <span
                                className={`inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[11px] font-medium ${paper.status === "failed"
                                  ? "border-[var(--danger)]/40 text-[var(--danger)]"
                                  : paper.status === "done"
                                    ? "border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)]"
                                    : "border-[var(--rule)] text-[var(--ink-secondary)]"
                                  }`}
                              >
                                {statusLabel}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[12px] tabular-nums text-[var(--ink-secondary)]">
                              {formatBytesClient(paper.fileSize)}
                              {paper.status === "done" && ` · ${qCount} questions extracted`}
                              {paper.reviewCount ? ` · ${paper.reviewCount} flagged for review` : ""}
                            </p>
                            {paper.status === "failed" && paper.errorMessage && (
                              <p className="mt-1 text-[12px] text-[var(--danger)]" role="alert">
                                {paper.errorMessage}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {paper.status === "done" && (
                              <Link
                                href={`/subjects/${subjectId}/papers/${paper.id}`}
                                className="inline-flex h-8 items-center rounded-[4px] border border-[var(--rule)] px-2.5 text-[12px] font-medium text-[var(--accent)] hover:bg-[var(--surface-hover)]"
                              >
                                Review
                              </Link>
                            )}
                            {["uploaded", "failed"].includes(paper.status) && (
                              <button
                                type="button"
                                onClick={() => retryPaper(paper.id)}
                                className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-[var(--rule)] px-2.5 text-[12px] font-medium text-[var(--accent)] hover:bg-[var(--surface-hover)]"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                {paper.status === "failed" ? "Retry" : "Extract"}
                              </button>
                            )}
                            <input
                              type="number"
                              min={1980}
                              max={2035}
                              aria-label={`Year for ${paper.originalName}`}
                              placeholder="Year"
                              value={draft.year}
                              onChange={(e) =>
                                setDraftMeta((prev) => ({
                                  ...prev,
                                  [paper.id]: { ...draft, year: e.target.value },
                                }))
                              }
                              className="h-8 w-[72px] rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px] tabular-nums text-[var(--ink)]"
                            />
                            <select
                              aria-label={`Exam session for ${paper.originalName}`}
                              value={draft.session}
                              onChange={(e) =>
                                setDraftMeta((prev) => ({
                                  ...prev,
                                  [paper.id]: { ...draft, session: e.target.value },
                                }))
                              }
                              className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px] text-[var(--ink)]"
                            >
                              {EXAM_SESSIONS.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={savingId === paper.id}
                              onClick={() => confirmPaper(paper.id)}
                              className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-[var(--rule)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)]"
                            >
                              {paper.metadataConfirmed && <Check className="h-3.5 w-3.5" />}
                              {paper.metadataConfirmed ? "Saved" : "Confirm"}
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePaper(paper.id)}
                              aria-label={`Remove ${paper.originalName}`}
                              className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-[var(--rule)] text-[var(--ink-secondary)] hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        {rowErr && (
                          <p className="mt-1 text-[12px] text-[var(--danger)]" role="alert">
                            {rowErr}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {units.length > 0 && (
                <section className="mt-8">
                  <h2 className="border-b border-[var(--rule-strong)] pb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
                    Syllabus Units
                  </h2>
                  <ul className="divide-y divide-[var(--rule)] border-b border-[var(--rule)]">
                    {units.map((u) => (
                      <li key={u.id} className="flex gap-4 py-2.5 text-[13px]">
                        <span className="w-14 shrink-0 font-medium tabular-nums text-[var(--ink-secondary)]">
                          Unit {u.unitNumber}
                        </span>
                        <div>
                          <span className="text-[var(--ink)]">{u.title}</span>
                          {u.keywords && (
                            <p className="text-[12px] text-[var(--ink-secondary)]">{u.keywords}</p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      );
}
