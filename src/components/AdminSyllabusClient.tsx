"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, CheckCircle2, Plus, RotateCcw } from "lucide-react";
import type { SubjectDTO, SyllabusUnitDTO } from "@/types/domain";
import { SampleTag } from "@/components/ModeBadge";

interface AdminSyllabusClientProps {
  initialSubjects: SubjectDTO[];
  initialUnits: SyllabusUnitDTO[];
}

export function AdminSyllabusClient({
  initialSubjects,
  initialUnits,
}: AdminSyllabusClientProps) {
  const router = useRouter();
  const [subjects, setSubjects] = useState<SubjectDTO[]>(initialSubjects);
  const [units] = useState<SyllabusUnitDTO[]>(initialUnits);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [semester, setSemester] = useState("Semester I · Core");
  const [description, setDescription] = useState("");
  const [savingSubject, setSavingSubject] = useState(false);

  const [unitSubjectId, setUnitSubjectId] = useState(initialSubjects[0]?.id || "");
  const [unitNumber, setUnitNumber] = useState(1);
  const [unitTitle, setUnitTitle] = useState("");
  const [unitTopicsText, setUnitTopicsText] = useState("");
  const [savingUnit, setSavingUnit] = useState(false);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const hasSamplePublished = subjects.some((s) => s.isSample && s.isPublished);

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    setSavingSubject(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim(),
          name: name.trim(),
          semester: semester.trim(),
          description: description.trim(),
          isPublished: true,
          isSample: false,
        }),
      });
      if (res.ok) {
        setCode("");
        setName("");
        setDescription("");
        setStatusMsg("Created new MBA subject.");
        router.refresh();
        window.location.reload();
      }
    } finally {
      setSavingSubject(false);
    }
  };

  const handleTogglePublish = async (subj: SubjectDTO) => {
    const res = await fetch("/api/admin/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: subj.id,
        code: subj.code,
        name: subj.name,
        semester: subj.semester,
        description: subj.description,
        isPublished: !subj.isPublished,
        isSample: subj.isSample,
      }),
    });
    if (res.ok) {
      setSubjects((prev) =>
        prev.map((s) =>
          s.id === subj.id ? { ...s, isPublished: !s.isPublished } : s
        )
      );
      router.refresh();
    }
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitSubjectId || !unitTitle.trim()) return;
    setSavingUnit(true);
    setStatusMsg(null);

    const topics = unitTopicsText
      .split(/\r?\n|,/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((name) => ({ name }));

    try {
      const res = await fetch("/api/admin/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_unit",
          subjectId: unitSubjectId,
          unitNumber,
          title: unitTitle.trim(),
          description: "",
          topics: topics.length > 0 ? topics : [{ name: unitTitle.trim() }],
          isVerified: true,
        }),
      });
      if (res.ok) {
        setUnitTitle("");
        setUnitTopicsText("");
        setStatusMsg("Saved syllabus unit and topics.");
        router.refresh();
        window.location.reload();
      }
    } finally {
      setSavingUnit(false);
    }
  };

  const handleArchiveSample = async (restore = false) => {
    const res = await fetch("/api/admin/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: restore ? "restore_sample" : "archive_sample",
      }),
    });
    if (res.ok) {
      setStatusMsg(
        restore
          ? "Restored sample demonstration subjects and questions."
          : "Archived sample demonstration subjects so students only see admin-uploaded courses."
      );
      router.refresh();
      window.location.reload();
    }
  };

  return (
    <div className="space-y-8">
      {/* Sample vs Production Switch */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#fde68a] bg-[#fffbeb] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 text-xs text-[#78350f]">
          <p className="font-bold text-[#92400e]">
            Sample Demonstration Data Control
          </p>
          <p>
            Once you have uploaded official Kurukshetra University PDFs and approved
            their questions, archive the sample demonstration dataset so students only
            practice verified university materials.
          </p>
        </div>
        {hasSamplePublished ? (
          <button
            type="button"
            onClick={() => void handleArchiveSample(false)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#b45309] bg-white px-4 py-2 text-xs font-semibold text-[#92400e] hover:bg-[#fef3c7]"
          >
            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
            Archive Sample Content
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleArchiveSample(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#0f4c5c] bg-white px-4 py-2 text-xs font-semibold text-[#0f4c5c]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restore Sample Content
          </button>
        )}
      </div>

      {statusMsg ? (
        <div
          role="status"
          className="rounded-xl border border-[#bbf7d0] bg-[#ecfdf5] p-3.5 text-xs font-semibold text-[#15803d]"
        >
          {statusMsg}
        </div>
      ) : null}

      {/* Create Subject & Create Unit Forms */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleCreateSubject}
          className="rounded-2xl border border-[#e4dfd3] bg-white p-6 space-y-4"
        >
          <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
            Add MBA Subject
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              placeholder="MBAD-105"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              aria-label="Subject code"
              className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 font-code text-sm"
            />
            <input
              type="text"
              placeholder="Subject Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              aria-label="Subject name"
              className="sm:col-span-2 rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-sm"
            />
          </div>
          <input
            type="text"
            placeholder="Semester (e.g., Semester I · Core)"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            aria-label="Semester label"
            className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Syllabus scope summary..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-label="Subject description"
            className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={savingSubject}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4c5c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a3844]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {savingSubject ? "Creating..." : "Create Subject"}
          </button>
        </form>

        <form
          onSubmit={handleCreateUnit}
          className="rounded-2xl border border-[#e4dfd3] bg-white p-6 space-y-4"
        >
          <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
            Add Syllabus Unit & Topics
          </h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <select
              value={unitSubjectId}
              onChange={(e) => setUnitSubjectId(e.target.value)}
              aria-label="Select subject for unit"
              className="sm:col-span-3 rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-sm"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={20}
              value={unitNumber}
              onChange={(e) => setUnitNumber(Number(e.target.value) || 1)}
              aria-label="Unit number"
              className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 font-code text-sm"
            />
          </div>
          <input
            type="text"
            placeholder="Unit Title (e.g., Unit II: Working Capital Management)"
            value={unitTitle}
            onChange={(e) => setUnitTitle(e.target.value)}
            required
            aria-label="Unit title"
            className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Topics (comma or newline separated)..."
            value={unitTopicsText}
            onChange={(e) => setUnitTopicsText(e.target.value)}
            aria-label="Unit topics"
            className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={savingUnit}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4c5c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a3844]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {savingUnit ? "Saving..." : "Save Unit"}
          </button>
        </form>
      </div>

      {/* Subjects & Units Overview */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl font-semibold text-[#17191c]">
          All Subjects & Syllabus Structure ({subjects.length})
        </h2>
        <div className="space-y-4">
          {subjects.map((subj) => {
            const subjUnits = units.filter((u) => u.subjectId === subj.id);
            return (
              <div
                key={subj.id}
                className="rounded-2xl border border-[#e4dfd3] bg-white p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#f3efe6] px-2 py-0.5 font-code text-xs font-bold text-[#0f4c5c]">
                        {subj.code}
                      </span>
                      <SampleTag isSample={subj.isSample} />
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                          subj.isPublished
                            ? "bg-[#ecfdf5] text-[#15803d]"
                            : "bg-[#f1f5f9] text-[#64748b]"
                        }`}
                      >
                        {subj.isPublished ? "Published to Students" : "Hidden / Archived"}
                      </span>
                    </div>
                    <h3 className="font-editorial text-xl font-semibold text-[#17191c]">
                      {subj.name}
                    </h3>
                    <p className="text-xs text-[#6e7580]">
                      {subjUnits.length} unit(s) · {subj.questionCount || 0} total questions
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleTogglePublish(subj)}
                    className="rounded-lg border border-[#e4dfd3] px-3.5 py-1.5 text-xs font-semibold text-[#17191c] hover:bg-[#f3efe6]"
                  >
                    {subj.isPublished ? "Unpublish" : "Publish"}
                  </button>
                </div>

                {subjUnits.length > 0 ? (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {subjUnits.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#17191c]">
                            {u.title}
                          </span>
                          {u.isVerified ? (
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0 text-[#15803d]"
                              aria-label="Verified syllabus unit"
                            />
                          ) : null}
                        </div>
                        <p className="mt-1 text-[#6e7580]">
                          {u.topics.map((t) => t.name).join(" · ")}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
