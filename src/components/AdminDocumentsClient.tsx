"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  Loader2,
  Lock,
  Trash2,
  XCircle,
} from "lucide-react";
import type { SourceDocumentDTO, SubjectDTO } from "@/types/domain";
import { SampleTag } from "@/components/ModeBadge";

interface AdminDocumentsClientProps {
  initialDocuments: SourceDocumentDTO[];
  subjects: SubjectDTO[];
}

export function AdminDocumentsClient({
  initialDocuments,
  subjects,
}: AdminDocumentsClientProps) {
  const router = useRouter();
  const [docs, setDocs] = useState<SourceDocumentDTO[]>(initialDocuments);
  const [file, setFile] = useState<File | null>(null);
  const [subjectMode, setSubjectMode] = useState<"existing" | "new">(
    subjects.length > 0 ? "existing" : "new"
  );
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || "");
  const [newSubjectCode, setNewSubjectCode] = useState("");
  const [newSubjectName, setNewSubjectName] = useState("");
  const [title, setTitle] = useState("");
  const [documentType, setDocumentType] = useState<
    "textbook" | "syllabus" | "study_guide" | "presentation"
  >("textbook");
  const [autoGenerate, setAutoGenerate] = useState(true);

  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [inspectDoc, setInspectDoc] = useState<SourceDocumentDTO | null>(null);
  const [applyingUnits, setApplyingUnits] = useState(false);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!file) {
      setErrorMsg("Select a PDF textbook, syllabus, or PPTX file first.");
      return;
    }
    if (subjectMode === "existing" && !subjectId) {
      setErrorMsg("Choose a target subject.");
      return;
    }
    if (
      subjectMode === "new" &&
      (!newSubjectCode.trim() || !newSubjectName.trim())
    ) {
      setErrorMsg("Provide both a new Subject Code and Subject Name.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    if (subjectMode === "existing") {
      formData.append("subjectId", subjectId);
    } else {
      formData.append("newSubjectCode", newSubjectCode.trim());
      formData.append("newSubjectName", newSubjectName.trim());
    }
    if (title.trim()) formData.append("title", title.trim());
    formData.append("documentType", documentType);
    formData.append("autoGenerate", String(autoGenerate));

    setUploading(true);
    setUploadProgress(5);
    setUploadStage("Uploading binary to private GridFS storage...");

    try {
      const result = await new Promise<{
        status: number;
        data: Record<string, unknown>;
      }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/admin/documents/upload");

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            const pct = Math.min(85, Math.round((ev.loaded / ev.total) * 85));
            setUploadProgress(pct);
            if (pct >= 80) {
              setUploadStage(
                "Extracting PDF pages, syllabus structure, and grounded draft questions..."
              );
            }
          }
        };

        xhr.onload = () => {
          setUploadProgress(100);
          try {
            const parsed = JSON.parse(xhr.responseText || "{}");
            resolve({ status: xhr.status, data: parsed });
          } catch {
            resolve({ status: xhr.status, data: {} });
          }
        };
        xhr.onerror = () => reject(new Error("Network upload error"));
        xhr.send(formData);
      });

      if (result.status < 200 || result.status >= 300) {
        setErrorMsg(
          String(result.data.error || "Document upload failed during validation.")
        );
      } else {
        setSuccessMsg(
          `Processed ${result.data.pageCount} pages (${result.data.extractablePages} extractable). Status: ${result.data.processingStatus}. Generated ${result.data.generatedQuestionsCount} draft/review question(s).`
        );
        setFile(null);
        setTitle("");
        router.refresh();
        window.location.reload();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Upload failed unexpectedly."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (docId: string) => {
    const res = await fetch(`/api/admin/documents/${docId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDocs((prev) => prev.filter((d) => d.id !== docId));
      if (inspectDoc?.id === docId) setInspectDoc(null);
    }
  };

  const handleApplyExtractedUnits = async (doc: SourceDocumentDTO) => {
    if (!doc.extractedUnits || doc.extractedUnits.length === 0) return;
    setApplyingUnits(true);
    try {
      const res = await fetch(`/api/admin/documents/${doc.id}/apply-units`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ units: doc.extractedUnits }),
      });
      if (res.ok) {
        setSuccessMsg(
          `Saved ${doc.extractedUnits.length} extracted syllabus unit(s) to ${doc.subjectCode || "subject"}.`
        );
        router.refresh();
      }
    } finally {
      setApplyingUnits(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="rounded-2xl border border-[#e4dfd3] bg-white p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
              Upload PDF Textbook or Syllabus Document
            </h2>
            <p className="mt-0.5 text-xs text-[#6e7580]">
              Files are stored privately in MongoDB GridFS (never public). Candidate
              questions are generated strictly from extracted text in draft/needs-review
              status.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#e6f1f4] px-2.5 py-1 text-[11px] font-semibold text-[#0f4c5c]">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Private GridFS Vault
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#17191c]">
              Target Subject
            </label>
            <div className="mb-2 flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSubjectMode("existing")}
                className={`rounded-lg px-3 py-1.5 font-semibold ${
                  subjectMode === "existing"
                    ? "bg-[#0f4c5c] text-white"
                    : "bg-[#f3efe6] text-[#4f5661]"
                }`}
              >
                Existing Subject
              </button>
              <button
                type="button"
                onClick={() => setSubjectMode("new")}
                className={`rounded-lg px-3 py-1.5 font-semibold ${
                  subjectMode === "new"
                    ? "bg-[#0f4c5c] text-white"
                    : "bg-[#f3efe6] text-[#4f5661]"
                }`}
              >
                + New Subject
              </button>
            </div>

            {subjectMode === "existing" ? (
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                aria-label="Choose existing subject"
                className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2.5 text-sm"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="MBAD-201"
                  value={newSubjectCode}
                  onChange={(e) => setNewSubjectCode(e.target.value)}
                  className="col-span-1 rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2.5 font-code text-sm"
                />
                <input
                  type="text"
                  placeholder="Subject Title"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  className="col-span-2 rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2.5 text-sm"
                />
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="doc-type"
                className="mb-1.5 block text-xs font-semibold text-[#17191c]"
              >
                Material Kind
              </label>
              <select
                id="doc-type"
                value={documentType}
                onChange={(e) =>
                  setDocumentType(
                    e.target.value as
                      | "textbook"
                      | "syllabus"
                      | "study_guide"
                      | "presentation"
                  )
                }
                className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2.5 text-sm"
              >
                <option value="textbook">PDF Textbook</option>
                <option value="syllabus">Official Syllabus PDF</option>
                <option value="study_guide">CDOE Study Guide</option>
                <option value="presentation">Lecture Deck (.pdf / .pptx)</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="doc-title"
                className="mb-1.5 block text-xs font-semibold text-[#17191c]"
              >
                Display Title (optional)
              </label>
              <input
                id="doc-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., MBAD-104 Unit I–IV"
                className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2.5 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border-2 border-dashed border-[#c8c0b0] bg-[#fbf9f5] p-5">
          <label
            htmlFor="pdf-file-input"
            className="flex cursor-pointer flex-col items-center justify-center gap-2 text-center"
          >
            <FileUp className="h-7 w-7 text-[#0f4c5c]" aria-hidden="true" />
            <span className="text-sm font-semibold text-[#17191c]">
              {file ? file.name : "Choose a PDF textbook, syllabus, or PPTX file"}
            </span>
            <span className="text-xs text-[#6e7580]">
              {file
                ? `${(file.size / 1024).toFixed(1)} KB selected`
                : "Max 25 MB · Selectable text PDFs extract automatically; scanned PDFs are flagged for review"}
            </span>
            <input
              id="pdf-file-input"
              type="file"
              accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#17191c]">
            <input
              type="checkbox"
              checked={autoGenerate}
              onChange={(e) => setAutoGenerate(e.target.checked)}
              className="h-4 w-4 accent-[#0f4c5c]"
            />
            Auto-extract grounded draft questions (with page citations) into Review Queue
          </label>

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0f4c5c] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0a3844] disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileUp className="h-4 w-4" aria-hidden="true" />
            )}
            {uploading ? "Processing Document..." : "Upload & Extract Material"}
          </button>
        </div>

        {uploading ? (
          <div className="space-y-1.5" role="status" aria-live="polite">
            <div className="flex justify-between text-xs font-medium text-[#4f5661]">
              <span>{uploadStage}</span>
              <span className="font-code">{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#f3efe6]">
              <div
                className="h-full bg-[#0f4c5c] transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        ) : null}

        {errorMsg ? (
          <div
            role="alert"
            className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3.5 text-xs text-[#b91c1c]"
          >
            {errorMsg}
          </div>
        ) : null}
        {successMsg ? (
          <div
            role="status"
            className="rounded-xl border border-[#bbf7d0] bg-[#ecfdf5] p-3.5 text-xs text-[#15803d]"
          >
            {successMsg}
          </div>
        ) : null}
      </form>

      {/* Document Registry */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl font-semibold text-[#17191c]">
          Uploaded Source Materials ({docs.length})
        </h2>

        <div className="space-y-3">
          {docs.map((doc) => (
            <article
              key={doc.id}
              className="rounded-2xl border border-[#e4dfd3] bg-white p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#f3efe6] px-2 py-0.5 font-code text-xs font-semibold text-[#0f4c5c]">
                      {doc.subjectCode || "MBA"}
                    </span>
                    <SampleTag isSample={doc.isSample} />
                    {doc.processingStatus === "ready" ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#ecfdf5] px-2 py-0.5 text-xs font-semibold text-[#15803d]">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Ready
                      </span>
                    ) : doc.processingStatus === "needs_review" ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#fffbeb] px-2 py-0.5 text-xs font-semibold text-[#b45309]">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Needs Review
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-[#fef2f2] px-2 py-0.5 text-xs font-semibold text-[#b91c1c]">
                        <XCircle className="h-3 w-3" aria-hidden="true" />
                        {doc.processingStatus}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-semibold text-[#17191c]">
                    {doc.title}
                  </h3>
                  <p className="font-code text-xs text-[#6e7580]">
                    {doc.originalFilename} · {doc.extractablePages}/{doc.pageCount} pages
                    with text · {doc.generatedQuestionsCount} generated Qs
                  </p>
                  {doc.processingNotes.length > 0 ? (
                    <ul className="mt-1 space-y-0.5 text-xs text-[#4f5661]">
                      {doc.processingNotes.map((note, idx) => (
                        <li key={idx}>• {note}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setInspectDoc(inspectDoc?.id === doc.id ? null : doc)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd3] px-3 py-1.5 text-xs font-semibold text-[#17191c] hover:bg-[#f3efe6]"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {inspectDoc?.id === doc.id ? "Hide Text" : "Inspect Extracted"}
                  </button>

                  {doc.hasBinaryInGridFs ? (
                    <a
                      href={`/api/admin/documents/${doc.id}/file`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#0f4c5c]/30 bg-[#e6f1f4] px-3 py-1.5 text-xs font-semibold text-[#0f4c5c] hover:bg-[#d6e8ee]"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      Private Source
                    </a>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => void handleDelete(doc.id)}
                    aria-label={`Delete ${doc.title}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd3] px-2.5 py-1.5 text-xs font-semibold text-[#b91c1c] hover:bg-[#fef2f2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Expanded Extracted Text & Units Inspector */}
              {inspectDoc?.id === doc.id ? (
                <div className="mt-4 space-y-4 border-t border-[#e4dfd3] pt-4">
                  {doc.extractedUnits && doc.extractedUnits.length > 0 ? (
                    <div className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0f4c5c]">
                          Extracted Candidate Units ({doc.extractedUnits.length})
                        </h4>
                        <button
                          type="button"
                          disabled={applyingUnits}
                          onClick={() => void handleApplyExtractedUnits(doc)}
                          className="rounded-lg bg-[#0f4c5c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0a3844]"
                        >
                          {applyingUnits
                            ? "Saving..."
                            : "Apply Extracted Units to Syllabus"}
                        </button>
                      </div>
                      <ul className="mt-2 space-y-1.5 text-xs text-[#4f5661]">
                        {doc.extractedUnits.map((eu) => (
                          <li key={eu.unitNumber}>
                            <strong>
                              Unit {eu.unitNumber}: {eu.title}
                            </strong>{" "}
                            — Topics: {eu.topics.join(", ") || "General"} (pp.{" "}
                            {eu.pageNumbers.join(", ")})
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] p-4 text-xs">
                    {doc.pages.length === 0 ? (
                      <p className="text-[#6e7580]">
                        No extracted page previews stored for this document.
                      </p>
                    ) : (
                      doc.pages.map((p) => (
                        <div
                          key={p.pageNumber}
                          className="border-b border-[#e4dfd3] pb-2 last:border-b-0"
                        >
                          <p className="font-code font-semibold text-[#0f4c5c]">
                            Page/Slide {p.pageNumber} · {p.charCount} chars{" "}
                            {p.needsReview ? "(Flagged: low/no selectable text)" : ""}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-[#4f5661]">
                            {p.preview || "[No selectable text extracted on this page]"}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
