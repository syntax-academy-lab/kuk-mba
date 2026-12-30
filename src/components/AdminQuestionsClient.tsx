"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileEdit,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type {
  DifficultyLevel,
  QuestionDTO,
  ReviewStatus,
  SubjectDTO,
  SyllabusUnitDTO,
} from "@/types/domain";
import {
  DifficultyBadge,
  ReviewStatusBadge,
  SampleTag,
} from "@/components/ModeBadge";
import { SourceCitationBox } from "@/components/SourceCitationBox";

interface AdminQuestionsClientProps {
  initialQuestions: QuestionDTO[];
  subjects: SubjectDTO[];
  units: SyllabusUnitDTO[];
  initialStatusFilter?: string;
}

export function AdminQuestionsClient({
  initialQuestions,
  subjects,
  units,
  initialStatusFilter,
}: AdminQuestionsClientProps) {
  const [questions, setQuestions] = useState<QuestionDTO[]>(initialQuestions);
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | "all">(
    initialStatusFilter === "needs_review" ||
      initialStatusFilter === "draft" ||
      initialStatusFilter === "approved"
      ? initialStatusFilter
      : "all"
  );
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [originFilter, setOriginFilter] = useState<"all" | "sample" | "uploaded">(
    "all"
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<QuestionDTO | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  // New question form
  const [showCreate, setShowCreate] = useState(false);
  const [newSubjectId, setNewSubjectId] = useState(subjects[0]?.id || "");
  const [newUnitId, setNewUnitId] = useState(units[0]?.id || "");
  const [newTopicName, setNewTopicName] = useState("");
  const [newType, setNewType] = useState<"mcq" | "true_false">("mcq");
  const [newDifficulty, setNewDifficulty] = useState<DifficultyLevel>("medium");
  const [newStem, setNewStem] = useState("");
  const [newOpts, setNewOpts] = useState(["", "", "", ""]);
  const [newCorrectId, setNewCorrectId] = useState("a");
  const [newExplanation, setNewExplanation] = useState("");
  const [newDocName, setNewDocName] = useState("");
  const [newPageLabel, setNewPageLabel] = useState("Page 1");
  const [newExcerpt, setNewExcerpt] = useState("");

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      if (statusFilter !== "all" && q.reviewStatus !== statusFilter) return false;
      if (subjectFilter !== "all" && q.subjectId !== subjectFilter) return false;
      if (originFilter === "sample" && !q.isSample) return false;
      if (originFilter === "uploaded" && q.isSample) return false;
      return true;
    });
  }, [originFilter, questions, statusFilter, subjectFilter]);

  const counts = useMemo(
    () => ({
      all: questions.length,
      needs_review: questions.filter((q) => q.reviewStatus === "needs_review").length,
      draft: questions.filter((q) => q.reviewStatus === "draft").length,
      approved: questions.filter((q) => q.reviewStatus === "approved").length,
    }),
    [questions]
  );

  const patchStatus = async (qId: string, reviewStatus: ReviewStatus) => {
    setSavingId(qId);
    try {
      const res = await fetch(`/api/admin/questions/${qId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewStatus }),
      });
      if (res.ok) {
        setQuestions((prev) =>
          prev.map((q) => (q.id === qId ? { ...q, reviewStatus } : q))
        );
      }
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveEdit = async () => {
    if (!editDraft) return;
    setSavingId(editDraft.id);
    try {
      const res = await fetch(`/api/admin/questions/${editDraft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stem: editDraft.stem,
          difficulty: editDraft.difficulty,
          options: editDraft.options,
          correctOptionId: editDraft.correctOptionId,
          explanation: editDraft.explanation,
          reviewStatus: editDraft.reviewStatus,
          reviewReason: editDraft.reviewReason,
          sourceRef: editDraft.sourceRef,
        }),
      });
      if (res.ok) {
        setQuestions((prev) =>
          prev.map((q) => (q.id === editDraft.id ? editDraft : q))
        );
        setEditingId(null);
        setEditDraft(null);
      }
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (qId: string) => {
    const res = await fetch(`/api/admin/questions/${qId}`, { method: "DELETE" });
    if (res.ok) {
      setQuestions((prev) => prev.filter((q) => q.id !== qId));
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const options =
      newType === "true_false"
        ? [
            { id: "true", label: "True", text: "True" },
            { id: "false", label: "False", text: "False" },
          ]
        : ["A", "B", "C", "D"].map((lbl, idx) => ({
            id: lbl.toLowerCase(),
            label: lbl,
            text: newOpts[idx] || `Option ${lbl}`,
          }));

    const res = await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId: newSubjectId,
        unitId: newUnitId,
        topicId: `top_manual_${Date.now().toString(36)}`,
        topicName: newTopicName || "Core Concept",
        type: newType,
        difficulty: newDifficulty,
        stem: newStem,
        options,
        correctOptionId: newType === "true_false" ? (newCorrectId === "false" ? "false" : "true") : newCorrectId,
        explanation: newExplanation,
        sourceRef: {
          documentId: "manual",
          documentName: newDocName || "Official KUK Syllabus PDF",
          pageLabel: newPageLabel || "Page 1",
          excerpt: newExcerpt || newExplanation,
        },
        reviewStatus: "draft",
      }),
    });

    if (res.ok) {
      window.location.reload();
    }
  };

  const subjectUnitsForNew = units.filter((u) => u.subjectId === newSubjectId);

  return (
    <div className="space-y-6">
      {/* Filters Toolbar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e4dfd3] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Review status">
            {(
              [
                { id: "all", label: `All (${counts.all})` },
                { id: "needs_review", label: `Needs Review (${counts.needs_review})` },
                { id: "draft", label: `Draft (${counts.draft})` },
                { id: "approved", label: `Approved (${counts.approved})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  statusFilter === tab.id
                    ? "bg-[#16222f] text-white"
                    : "bg-[#f3efe6] text-[#4f5661]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4c5c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a3844]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Source-Cited Question
          </button>
        </div>

        <div className="flex flex-wrap gap-3">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter by subject"
            className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-1.5 text-xs"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>

          <select
            value={originFilter}
            onChange={(e) =>
              setOriginFilter(e.target.value as "all" | "sample" | "uploaded")
            }
            aria-label="Filter by origin"
            className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-1.5 text-xs"
          >
            <option value="all">Sample + Uploaded</option>
            <option value="uploaded">Admin Uploaded Only</option>
            <option value="sample">Sample Demonstration Only</option>
          </select>
        </div>
      </div>

      {/* Manual Source-Cited Creation Form */}
      {showCreate ? (
        <form
          onSubmit={handleCreateQuestion}
          className="rounded-2xl border border-[#0f4c5c]/30 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
              Author Source-Cited Question (Created in Draft Status)
            </h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              aria-label="Close form"
              className="text-[#6e7580]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <select
              value={newSubjectId}
              onChange={(e) => {
                setNewSubjectId(e.target.value);
                const firstU = units.find((u) => u.subjectId === e.target.value);
                setNewUnitId(firstU?.id || "");
              }}
              className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-xs"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code}
                </option>
              ))}
            </select>
            <select
              value={newUnitId}
              onChange={(e) => setNewUnitId(e.target.value)}
              className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-xs"
            >
              {subjectUnitsForNew.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.title}
                </option>
              ))}
            </select>
            <select
              value={newType}
              onChange={(e) =>
                setNewType(e.target.value as "mcq" | "true_false")
              }
              className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-xs"
            >
              <option value="mcq">Multiple Choice</option>
              <option value="true_false">True / False</option>
            </select>
            <select
              value={newDifficulty}
              onChange={(e) =>
                setNewDifficulty(e.target.value as DifficultyLevel)
              }
              className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-xs"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          <input
            type="text"
            placeholder="Topic Name"
            value={newTopicName}
            onChange={(e) => setNewTopicName(e.target.value)}
            required
            className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Question stem grounded strictly in the PDF source..."
            value={newStem}
            onChange={(e) => setNewStem(e.target.value)}
            required
            className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-sm"
          />

          {newType === "mcq" ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {["A", "B", "C", "D"].map((lbl, idx) => (
                <input
                  key={lbl}
                  type="text"
                  placeholder={`Option ${lbl}`}
                  value={newOpts[idx]}
                  onChange={(e) => {
                    const next = [...newOpts];
                    next[idx] = e.target.value;
                    setNewOpts(next);
                  }}
                  required
                  className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-xs"
                />
              ))}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={newCorrectId}
              onChange={(e) => setNewCorrectId(e.target.value)}
              aria-label="Correct option"
              className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-xs"
            >
              {newType === "true_false" ? (
                <>
                  <option value="true">Correct: True</option>
                  <option value="false">Correct: False</option>
                </>
              ) : (
                <>
                  <option value="a">Correct: Option A</option>
                  <option value="b">Correct: Option B</option>
                  <option value="c">Correct: Option C</option>
                  <option value="d">Correct: Option D</option>
                </>
              )}
            </select>
            <input
              type="text"
              placeholder="Source PDF filename"
              value={newDocName}
              onChange={(e) => setNewDocName(e.target.value)}
              required
              className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Page/Slide ref (e.g., Page 14)"
              value={newPageLabel}
              onChange={(e) => setNewPageLabel(e.target.value)}
              required
              className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-xs"
            />
          </div>

          <textarea
            rows={2}
            placeholder="Explanation grounded in source..."
            value={newExplanation}
            onChange={(e) => setNewExplanation(e.target.value)}
            required
            className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Verbatim source quote / excerpt..."
            value={newExcerpt}
            onChange={(e) => setNewExcerpt(e.target.value)}
            required
            className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-xs"
          />

          <button
            type="submit"
            className="rounded-xl bg-[#0f4c5c] px-5 py-2 text-xs font-semibold text-white"
          >
            Save Draft Question
          </button>
        </form>
      ) : null}

      {/* Question Review Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#c8c0b0] bg-white p-10 text-center text-sm text-[#6e7580]">
          No questions match the selected filters.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((q) => {
            const isEditing = editingId === q.id && editDraft;
            return (
              <article
                key={q.id}
                className="rounded-2xl border border-[#e4dfd3] bg-white p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd3] pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <ReviewStatusBadge status={q.reviewStatus} />
                    <SampleTag isSample={q.isSample} />
                    <span className="rounded bg-[#f3efe6] px-2 py-0.5 font-code text-xs font-semibold text-[#0f4c5c]">
                      {q.subjectCode || "MBA"}
                    </span>
                    <span className="text-xs text-[#4f5661]">{q.topicName}</span>
                    <DifficultyBadge difficulty={q.difficulty} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {q.reviewStatus !== "approved" ? (
                      <button
                        type="button"
                        disabled={savingId === q.id}
                        onClick={() => void patchStatus(q.id, "approved")}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#15803d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Approve
                      </button>
                    ) : null}
                    {q.reviewStatus !== "needs_review" ? (
                      <button
                        type="button"
                        disabled={savingId === q.id}
                        onClick={() => void patchStatus(q.id, "needs_review")}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-2.5 py-1.5 text-xs font-semibold text-[#b45309]"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Flag Review
                      </button>
                    ) : null}
                    {q.reviewStatus !== "draft" ? (
                      <button
                        type="button"
                        disabled={savingId === q.id}
                        onClick={() => void patchStatus(q.id, "draft")}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd3] px-2.5 py-1.5 text-xs font-semibold text-[#4f5661]"
                      >
                        <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                        Draft
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setEditingId(null);
                          setEditDraft(null);
                        } else {
                          setEditingId(q.id);
                          setEditDraft(JSON.parse(JSON.stringify(q)));
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd3] px-2.5 py-1.5 text-xs font-semibold text-[#0f4c5c] hover:bg-[#f3efe6]"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      {isEditing ? "Cancel" : "Edit"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(q.id)}
                      aria-label="Delete question"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd3] px-2.5 py-1.5 text-xs font-semibold text-[#b91c1c] hover:bg-[#fef2f2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {q.reviewReason ? (
                  <div className="mt-3 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-xs text-[#92400e]">
                    <strong>Review Flag:</strong> {q.reviewReason}
                  </div>
                ) : null}

                {isEditing && editDraft ? (
                  <div className="mt-4 space-y-3 rounded-xl border border-[#0f4c5c]/30 bg-[#fbf9f5] p-4">
                    <label className="block text-xs font-semibold text-[#17191c]">
                      Question Stem
                    </label>
                    <textarea
                      rows={2}
                      value={editDraft.stem}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, stem: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#e4dfd3] bg-white p-2.5 text-sm"
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      {editDraft.options.map((opt, idx) => (
                        <div key={opt.id} className="flex items-center gap-2">
                          <span className="font-code text-xs font-bold">
                            {opt.label}.
                          </span>
                          <input
                            type="text"
                            value={opt.text}
                            onChange={(e) => {
                              const nextOpts = [...editDraft.options];
                              nextOpts[idx] = { ...opt, text: e.target.value };
                              setEditDraft({ ...editDraft, options: nextOpts });
                            }}
                            className="w-full rounded-lg border border-[#e4dfd3] bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <select
                        value={editDraft.correctOptionId}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            correctOptionId: e.target.value,
                          })
                        }
                        className="rounded-lg border border-[#e4dfd3] bg-white px-2.5 py-1.5 text-xs"
                      >
                        {editDraft.options.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            Correct: {opt.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editDraft.difficulty}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            difficulty: e.target.value as DifficultyLevel,
                          })
                        }
                        className="rounded-lg border border-[#e4dfd3] bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                      <input
                        type="text"
                        value={editDraft.sourceRef.pageLabel}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            sourceRef: {
                              ...editDraft.sourceRef,
                              pageLabel: e.target.value,
                            },
                          })
                        }
                        placeholder="Page Label"
                        className="rounded-lg border border-[#e4dfd3] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={editDraft.explanation}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          explanation: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-[#e4dfd3] bg-white p-2.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveEdit()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f4c5c] px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      Save Changes
                    </button>
                  </div>
                ) : (
                  <>
                    <h3 className="mt-4 text-base font-semibold text-[#17191c]">
                      {q.stem}
                    </h3>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt) => (
                        <div
                          key={opt.id}
                          className={`rounded-lg border px-3 py-2 text-xs ${
                            opt.id === q.correctOptionId
                              ? "border-[#15803d] bg-[#ecfdf5] font-semibold text-[#15803d]"
                              : "border-[#e4dfd3] bg-[#fbf9f5] text-[#4f5661]"
                          }`}
                        >
                          <strong className="font-code mr-1.5">{opt.label}.</strong>
                          {opt.text}
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-[#4f5661]">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                    <SourceCitationBox sourceRef={q.sourceRef} />
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
