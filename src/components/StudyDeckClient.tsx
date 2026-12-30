"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { QuestionDTO } from "@/types/domain";
import { DifficultyBadge, SampleTag } from "@/components/ModeBadge";
import { SourceCitationBox } from "@/components/SourceCitationBox";

interface StudyDeckClientProps {
  initialBookmarked: QuestionDTO[];
  initialIncorrect: QuestionDTO[];
  initialTab?: string;
}

export function StudyDeckClient({
  initialBookmarked,
  initialIncorrect,
  initialTab,
}: StudyDeckClientProps) {
  const [tab, setTab] = useState<"bookmarked" | "incorrect">(
    initialTab === "incorrect" ? "incorrect" : "bookmarked"
  );
  const [bookmarked, setBookmarked] = useState<QuestionDTO[]>(initialBookmarked);

  const removeBookmark = async (questionId: string, subjectId: string) => {
    setBookmarked((prev) => prev.filter((q) => q.id !== questionId));
    await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, subjectId }),
    }).catch(() => {});
  };

  const activeList = tab === "bookmarked" ? bookmarked : initialIncorrect;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e4dfd3] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2" role="tablist" aria-label="Study deck tabs">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "bookmarked"}
            onClick={() => setTab("bookmarked")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === "bookmarked"
                ? "bg-[#0f4c5c] text-white"
                : "bg-[#f3efe6] text-[#4f5661]"
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            Bookmarked ({bookmarked.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "incorrect"}
            onClick={() => setTab("incorrect")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === "incorrect"
                ? "bg-[#0f4c5c] text-white"
                : "bg-[#f3efe6] text-[#4f5661]"
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Previously Incorrect ({initialIncorrect.length})
          </button>
        </div>

        {activeList.length > 0 ? (
          <Link
            href={`/test/new?mode=practice&source=${tab}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4c5c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a3844]"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Practice This Deck ({activeList.length})
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      {activeList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#c8c0b0] bg-white p-10 text-center">
          <p className="font-editorial text-xl font-semibold text-[#17191c]">
            {tab === "bookmarked"
              ? "No bookmarked questions yet"
              : "No incorrect questions awaiting review"}
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[#6e7580]">
            {tab === "bookmarked"
              ? "Bookmark tricky numerical formulas or definitions during practice or results review to assemble your revision deck."
              : "Questions you miss in mock exams or practice sessions appear here automatically until you master them."}
          </p>
          <Link
            href="/test/new"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#0f4c5c] px-4 py-2 text-xs font-semibold text-white"
          >
            Start Practice Session
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {activeList.map((q) => {
            const correctOption = q.options.find(
              (o) => o.id === q.correctOptionId
            );
            return (
              <article
                key={q.id}
                className="rounded-2xl border border-[#e4dfd3] bg-white p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd3] pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#f3efe6] px-2.5 py-0.5 font-code text-xs font-semibold text-[#0f4c5c]">
                      {q.subjectCode || "MBA"}
                    </span>
                    <span className="text-xs text-[#4f5661]">{q.topicName}</span>
                    <DifficultyBadge difficulty={q.difficulty} />
                    <SampleTag isSample={q.isSample} />
                  </div>
                  {tab === "bookmarked" ? (
                    <button
                      type="button"
                      onClick={() => void removeBookmark(q.id, q.subjectId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd3] px-2.5 py-1 text-xs font-semibold text-[#b91c1c] hover:bg-[#fef2f2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  ) : null}
                </div>

                <h2 className="mt-4 text-base font-semibold leading-relaxed text-[#17191c]">
                  {q.stem}
                </h2>

                {correctOption ? (
                  <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#bbf7d0] bg-[#ecfdf5] px-3 py-1.5 text-xs font-semibold text-[#15803d]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Answer: {correctOption.label}. {correctOption.text}
                  </div>
                ) : null}

                <p className="mt-3 text-sm leading-relaxed text-[#4f5661]">
                  {q.explanation}
                </p>

                <SourceCitationBox sourceRef={q.sourceRef} />
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
