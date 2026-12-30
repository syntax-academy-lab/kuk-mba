import type { DifficultyLevel, ReviewStatus, TestMode } from "@/types/domain";
import { BookOpen, Clock, CheckCircle2, AlertTriangle, FileEdit } from "lucide-react";

export function ModeBadge({ mode }: { mode: TestMode }) {
  if (mode === "exam") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-[#16222f] px-2.5 py-1 text-xs font-semibold tracking-wide text-white">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        EXAM MODE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#0f4c5c]/25 bg-[#e6f1f4] px-2.5 py-1 text-xs font-semibold tracking-wide text-[#0f4c5c]">
      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
      PRACTICE MODE
    </span>
  );
}

export function DifficultyBadge({ difficulty }: { difficulty: DifficultyLevel }) {
  const styles: Record<DifficultyLevel, string> = {
    easy: "border-[#bbf7d0] bg-[#ecfdf5] text-[#15803d]",
    medium: "border-[#fde68a] bg-[#fffbeb] text-[#b45309]",
    hard: "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]",
  };
  const labels: Record<DifficultyLevel, string> = {
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles[difficulty]}`}
    >
      {labels[difficulty]}
    </span>
  );
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  if (status === "approved") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#bbf7d0] bg-[#ecfdf5] px-2 py-0.5 text-xs font-semibold text-[#15803d]">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Approved
      </span>
    );
  }
  if (status === "needs_review") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#fde68a] bg-[#fffbeb] px-2 py-0.5 text-xs font-semibold text-[#b45309]">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        Needs Review
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-[#cbd5e1] bg-[#f8fafc] px-2 py-0.5 text-xs font-semibold text-[#475569]">
      <FileEdit className="h-3 w-3" aria-hidden="true" />
      Draft
    </span>
  );
}

export function SampleTag({ isSample }: { isSample: boolean }) {
  if (!isSample) {
    return (
      <span className="inline-flex items-center rounded-md border border-[#bbf7d0] bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-semibold text-[#15803d]">
        Verified Upload
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-[#f59e0b]/40 bg-[#fef3c7]/70 px-2 py-0.5 text-[11px] font-semibold text-[#92400e]">
      Sample Content
    </span>
  );
}
