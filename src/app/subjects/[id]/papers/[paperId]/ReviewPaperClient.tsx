"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Plus, Trash2 } from "lucide-react";

interface PaperInfo {
  id: string;
  subjectId: string;
  originalName: string;
  mimeType: string;
  pageCount: number | null;
  year: number | null;
  session: string | null;
  status: string;
  errorMessage: string | null;
}

interface QuestionRow {
  id: string;
  number: string | null;
  part: string | null;
  subPart: string | null;
  textOriginal: string;
  language: string;
  marks: number | null;
  page: number;
  isEitherOr: boolean;
  confidence: number;
  needsReview: boolean;
}

export function ReviewPaperClient({
  subjectId,
  paperId,
}: {
  subjectId: string;
  paperId: string;
}) {
  const [paper, setPaper] = useState<PaperInfo | null>(null);
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"questions" | "paper">("questions");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<QuestionRow>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [addDraft, setAddDraft] = useState({
    number: "",
    part: "",
    subPart: "",
    textOriginal: "",
    marks: "",
    page: "1",
    language: "en",
  });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/papers/${paperId}/questions`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load questions.");
      setPaper(data.paper);
      setQuestions(data.questions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load questions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paperId]);

  function startEdit(q: QuestionRow) {
    setEditingId(q.id);
    setEditDraft({
      number: q.number || "",
      part: q.part || "",
      subPart: q.subPart || "",
      textOriginal: q.textOriginal,
      marks: q.marks,
      page: q.page,
      language: q.language,
      needsReview: false,
    });
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/questions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...editDraft,
        marks:
          editDraft.marks === null ||
          editDraft.marks === undefined ||
          String(editDraft.marks) === ""
            ? null
            : Number(editDraft.marks),
        page: Number(editDraft.page || 1),
        needsReview: false,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setQuestions((prev) => prev.map((q) => (q.id === id ? data.question : q)));
      setEditingId(null);
    }
  }

  async function markReviewed(id: string) {
    const res = await fetch(`/api/questions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ needsReview: false }),
    });
    if (res.ok) {
      const data = await res.json();
      setQuestions((prev) => prev.map((q) => (q.id === id ? data.question : q)));
    }
  }

  async function removeQuestion(id: string) {
    if (!window.confirm("Delete this extracted question?")) return;
    const res = await fetch(`/api/questions/${id}`, { method: "DELETE" });
    if (res.ok) {
      setQuestions((prev) => prev.filter((q) => q.id !== id));
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/papers/${paperId}/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        number: addDraft.number || null,
        part: addDraft.part || null,
        subPart: addDraft.subPart || null,
        textOriginal: addDraft.textOriginal,
        marks: addDraft.marks ? Number(addDraft.marks) : null,
        page: Number(addDraft.page || 1),
        language: addDraft.language,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setQuestions((prev) => [...prev, data.question]);
      setAddDraft({ number: "", part: "", subPart: "", textOriginal: "", marks: "", page: "1", language: "en" });
      setShowAdd(false);
    }
  }

  if (loading) {
    return <div className="py-10 text-[13px] text-[var(--ink-secondary)]">Loading paper review...</div>;
  }
  if (error || !paper) {
    return (
      <div className="rounded-[4px] border border-[var(--danger)]/40 bg-[var(--danger-bg)] p-4 text-[13px] text-[var(--danger)]">
        <p>{error || "Paper not found."}</p>
        <Link href={`/subjects/${subjectId}`} className="mt-2 inline-block text-[var(--accent)] hover:underline">
          Back to subject
        </Link>
      </div>
    );
  }

  const flaggedCount = questions.filter((q) => q.needsReview).length;
  const fileUrl = `/api/papers/${paper.id}/file`;

  return (
    <div>
      <Link
        href={`/subjects/${subjectId}`}
        className="mb-3 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to subject
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[var(--rule-strong)] pb-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
            Extraction Review
          </p>
          <h1 className="mt-0.5 truncate font-question text-[22px] font-semibold text-[var(--ink)]">
            {paper.originalName}
          </h1>
          <p className="mt-0.5 text-[12px] tabular-nums text-[var(--ink-secondary)]">
            {paper.year ? `${paper.year}` : "Year unset"}
            {paper.session ? ` · ${paper.session}` : ""} · {questions.length} questions
            {flaggedCount > 0 && ` · ${flaggedCount} flagged`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex h-8 items-center gap-1 rounded-[4px] bg-[var(--accent)] px-3 text-[12px] font-medium text-white hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add question
        </button>
      </div>

      {/* Mobile tab switcher */}
      <div className="mt-3 flex border-b border-[var(--rule)] lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("questions")}
          className={`flex-1 py-2 text-[13px] font-medium ${
            mobileTab === "questions"
              ? "border-b-2 border-[var(--rule-strong)] text-[var(--ink)]"
              : "text-[var(--ink-secondary)]"
          }`}
        >
          Questions ({questions.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("paper")}
          className={`flex-1 py-2 text-[13px] font-medium ${
            mobileTab === "paper"
              ? "border-b-2 border-[var(--rule-strong)] text-[var(--ink)]"
              : "text-[var(--ink-secondary)]"
          }`}
        >
          Original paper
        </button>
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        {/* Left: Original Paper */}
        <div className={`${mobileTab === "paper" ? "block" : "hidden"} lg:block`}>
          <div className="rounded-[4px] border border-[var(--rule)] bg-[var(--surface)] lg:sticky lg:top-16">
            <div className="flex items-center justify-between border-b border-[var(--rule)] px-3 py-2 text-[12px] text-[var(--ink-secondary)]">
              <span className="font-medium">Original paper</span>
              <a
                href={fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--accent)] hover:underline"
              >
                Open full file
              </a>
            </div>
            {paper.mimeType === "application/pdf" ? (
              <iframe
                title={`Original paper ${paper.originalName}`}
                src={fileUrl}
                className="h-[72vh] w-full bg-white"
              />
            ) : (
              <div className="max-h-[72vh] overflow-auto bg-[var(--bg)] p-2">
                <img src={fileUrl} alt={paper.originalName} className="mx-auto max-w-full" />
              </div>
            )}
          </div>
        </div>

        {/* Right: Extracted Questions */}
        <div className={`${mobileTab === "questions" ? "block" : "hidden"} lg:block`}>
          {showAdd && (
            <form
              onSubmit={handleAdd}
              className="mb-4 rounded-[4px] border border-[var(--rule)] bg-[var(--surface)] p-3.5 text-[13px]"
            >
              <p className="mb-2 font-semibold text-[var(--ink)]">Add missed question</p>
              <div className="grid grid-cols-4 gap-2">
                <input
                  placeholder="No."
                  value={addDraft.number}
                  onChange={(e) => setAddDraft({ ...addDraft, number: e.target.value })}
                  className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px]"
                />
                <input
                  placeholder="Part"
                  value={addDraft.part}
                  onChange={(e) => setAddDraft({ ...addDraft, part: e.target.value })}
                  className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px]"
                />
                <input
                  type="number"
                  placeholder="Marks"
                  value={addDraft.marks}
                  onChange={(e) => setAddDraft({ ...addDraft, marks: e.target.value })}
                  className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px]"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Page"
                  value={addDraft.page}
                  onChange={(e) => setAddDraft({ ...addDraft, page: e.target.value })}
                  className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px]"
                />
              </div>
              <textarea
                required
                rows={3}
                placeholder="Type exact question wording..."
                value={addDraft.textOriginal}
                onChange={(e) => setAddDraft({ ...addDraft, textOriginal: e.target.value })}
                className="mt-2 w-full rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] p-2 font-question text-[14px]"
              />
              <div className="mt-2 flex gap-2">
                <button
                  type="submit"
                  className="h-8 rounded-[4px] bg-[var(--accent)] px-3 text-[12px] font-medium text-white hover:bg-[var(--accent-hover)]"
                >
                  Save question
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-3 text-[12px]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {questions.length === 0 ? (
            <div className="border-b border-[var(--rule)] py-10 text-[13px] text-[var(--ink-secondary)]">
              No questions extracted yet.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
              {questions.map((q) => {
                const isEditing = editingId === q.id;
                const refLabel = [
                  q.part ? `Part ${q.part}` : null,
                  q.number ? `Q${q.number}` : null,
                  q.subPart ? `(${q.subPart})` : null,
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <li key={q.id} className="py-3.5">
                    {isEditing ? (
                      <div className="space-y-2 rounded-[4px] border border-[var(--rule)] bg-[var(--surface)] p-3">
                        <div className="grid grid-cols-4 gap-2">
                          <input
                            placeholder="No."
                            value={editDraft.number ?? ""}
                            onChange={(e) => setEditDraft({ ...editDraft, number: e.target.value })}
                            className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px]"
                          />
                          <input
                            placeholder="Part"
                            value={editDraft.part ?? ""}
                            onChange={(e) => setEditDraft({ ...editDraft, part: e.target.value })}
                            className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px]"
                          />
                          <input
                            type="number"
                            placeholder="Marks"
                            value={editDraft.marks ?? ""}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                marks: e.target.value === "" ? null : Number(e.target.value),
                              })
                            }
                            className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px]"
                          />
                          <input
                            type="number"
                            min={1}
                            placeholder="Page"
                            value={editDraft.page ?? 1}
                            onChange={(e) => setEditDraft({ ...editDraft, page: Number(e.target.value) })}
                            className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-2 text-[12px]"
                          />
                        </div>
                        <textarea
                          rows={3}
                          value={editDraft.textOriginal ?? ""}
                          onChange={(e) => setEditDraft({ ...editDraft, textOriginal: e.target.value })}
                          className="w-full rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] p-2 font-question text-[14px]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(q.id)}
                            className="h-8 rounded-[4px] bg-[var(--accent)] px-3 text-[12px] font-medium text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="h-8 rounded-[4px] border border-[var(--rule)] bg-[var(--bg)] px-3 text-[12px]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
                          <div className="flex flex-wrap items-center gap-2 tabular-nums">
                            {refLabel && <span className="font-semibold text-[var(--ink)]">{refLabel}</span>}
                            <span>p.{q.page}</span>
                            {q.marks !== null && <span>{q.marks}m</span>}
                            {q.isEitherOr && <span>OR</span>}
                            {q.language !== "en" && <span>{q.language.toUpperCase()}</span>}
                            {q.needsReview && (
                              <span className="rounded-[4px] border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--danger)]">
                                Check
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2.5 text-[12px]">
                            {q.needsReview && (
                              <button
                                type="button"
                                onClick={() => markReviewed(q.id)}
                                className="inline-flex items-center gap-0.5 font-medium text-[var(--accent)] hover:underline"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Ok
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEdit(q)}
                              className="font-medium text-[var(--accent)] hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => removeQuestion(q.id)}
                              aria-label="Delete question"
                              className="text-[var(--ink-secondary)] hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap font-question text-[15.5px] leading-[1.42] text-[var(--ink)]">
                          {q.textOriginal}
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
