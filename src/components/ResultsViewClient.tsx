"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Bookmark,
  CheckCircle2,
  Clock,
  Flag,
  RotateCcw,
  Target,
  XCircle,
} from "lucide-react";
import type { AttemptResultDTO } from "@/types/domain";
import { DifficultyBadge, ModeBadge, SampleTag } from "@/components/ModeBadge";
import { SourceCitationBox } from "@/components/SourceCitationBox";

interface ResultsViewClientProps {
  initialResult: AttemptResultDTO | null;
  isSampleResult?: boolean;
  isSignedIn: boolean;
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}m ${secs}s`;
}

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getSampleSessionSnapshot(): string | null {
  try {
    return sessionStorage.getItem("kuk_mba_sample_result");
  } catch {
    return null;
  }
}

export function ResultsViewClient({
  initialResult,
  isSampleResult = false,
  isSignedIn,
}: ResultsViewClientProps) {
  const sampleRaw = useSyncExternalStore(
    subscribeStorage,
    getSampleSessionSnapshot,
    () => null
  );

  const result = useMemo<AttemptResultDTO | null>(() => {
    if (initialResult) return initialResult;
    if (isSampleResult && sampleRaw) {
      try {
        return JSON.parse(sampleRaw) as AttemptResultDTO;
      } catch {
        return null;
      }
    }
    return null;
  }, [initialResult, isSampleResult, sampleRaw]);

  const [filter, setFilter] = useState<
    "all" | "incorrect" | "flagged" | "bookmarked"
  >("all");
  const [bookmarkedSet, setBookmarkedSet] = useState<Set<string>>(() => {
    const s = new Set<string>();
    for (const item of initialResult?.reviewItems || []) {
      if (item.isBookmarked) s.add(item.question.id);
    }
    return s;
  });

  const filteredItems = useMemo(() => {
    if (!result) return [];
    return result.reviewItems.filter((item) => {
      if (filter === "incorrect") return !item.isCorrect;
      if (filter === "flagged") return item.flaggedForReview;
      if (filter === "bookmarked") return bookmarkedSet.has(item.question.id);
      return true;
    });
  }, [bookmarkedSet, filter, result]);

  const toggleBookmark = async (questionId: string, subjectId: string) => {
    const wasBookmarked = bookmarkedSet.has(questionId);
    setBookmarkedSet((prev) => {
      const next = new Set(prev);
      if (wasBookmarked) next.delete(questionId);
      else next.add(questionId);
      return next;
    });

    if (isSignedIn && !isSampleResult) {
      await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, subjectId }),
      }).catch(() => {});
    }
  };

  if (!result) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#e4dfd3] bg-white p-10 text-center">
        <p className="font-editorial text-2xl font-semibold text-[#17191c]">
          No sample result found in this browser tab
        </p>
        <p className="mt-2 text-sm text-[#4f5661]">
          Launch a sample practice session or sign in with Google to persist full test
          history in MongoDB.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/test/new"
            className="rounded-xl bg-[#0f4c5c] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Start New Test
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-[#e4dfd3] px-5 py-2.5 text-sm font-semibold text-[#17191c]"
          >
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  const score = result.attempt.score || { correct: 0, total: 0, percentage: 0 };
  const breakdown = result.attempt.topicBreakdown || [];
  const weakTopics = result.weakTopics || [];

  return (
    <div className="space-y-8">
      {/* Header Summary Card */}
      <section className="rounded-2xl border border-[#e4dfd3] bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <ModeBadge mode={result.attempt.mode} />
              {result.attempt.isSampleRun ? <SampleTag isSample={true} /> : null}
            </div>
            <h1 className="font-editorial text-3xl font-semibold text-[#17191c]">
              {result.attempt.title}
            </h1>
            <p className="flex flex-wrap items-center gap-4 text-xs text-[#6e7580]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Time taken: {formatDuration(result.attempt.timeTakenSeconds || 0)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                {score.correct} of {score.total} correct
              </span>
            </p>
          </div>

          <div className="flex items-center gap-6">
            <div className="rounded-2xl border border-[#e4dfd3] bg-[#fbf9f5] px-6 py-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6e7580]">
                Final Score
              </p>
              <p
                className={`mt-1 font-code text-4xl font-bold tabular-nums ${
                  score.percentage >= 75
                    ? "text-[#15803d]"
                    : score.percentage >= 50
                    ? "text-[#b45309]"
                    : "text-[#b91c1c]"
                }`}
              >
                {score.percentage}%
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-[#e4dfd3] pt-5">
          <Link
            href="/test/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4c5c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a3844]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Configure Another Test
          </Link>
          {isSignedIn ? (
            <Link
              href="/test/new?mode=practice&source=incorrect"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4dfd3] bg-white px-4 py-2 text-xs font-semibold text-[#17191c] hover:bg-[#f3efe6]"
            >
              Drill Incorrect Questions
            </Link>
          ) : null}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4dfd3] bg-white px-4 py-2 text-xs font-semibold text-[#4f5661] hover:bg-[#f3efe6]"
          >
            Back to Dashboard
          </Link>
        </div>
      </section>

      {/* Topic Breakdown & Weak Topics to Revisit */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#e4dfd3] bg-white p-6 lg:col-span-7">
          <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
            Topic Performance Breakdown
          </h2>
          <div className="mt-4 space-y-4">
            {breakdown.map((t) => (
              <div key={`${t.unitId}-${t.topicId}`} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#17191c]">
                    {t.topicName}
                  </span>
                  <span className="font-code font-bold tabular-nums text-[#4f5661]">
                    {t.correct}/{t.total} ({t.accuracy}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f3efe6]">
                  <div
                    className={`h-full rounded-full ${
                      t.accuracy >= 75
                        ? "bg-[#15803d]"
                        : t.accuracy >= 50
                        ? "bg-[#b45309]"
                        : "bg-[#b91c1c]"
                    }`}
                    style={{ width: `${t.accuracy}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#e4dfd3] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-[#b45309]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
              Topics to Revisit
            </h2>
          </div>
          {weakTopics.length === 0 ? (
            <div className="mt-4 rounded-xl border border-[#bbf7d0] bg-[#ecfdf5] p-4 text-xs text-[#15803d]">
              Strong session! You scored 75% or above across every topic tested here.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {weakTopics.map((topic) => (
                <div
                  key={`${topic.unitId}-${topic.topicId}`}
                  className="rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#92400e]">
                      {topic.topicName}
                    </span>
                    <span className="font-code text-xs font-bold text-[#b45309]">
                      {topic.accuracy}%
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#78350f]">
                    {topic.unitTitle}
                  </p>
                  <Link
                    href={`/test/new?mode=practice&unitId=${encodeURIComponent(
                      topic.unitId
                    )}&topicId=${encodeURIComponent(topic.topicId)}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c5c] hover:underline"
                  >
                    Re-practice this topic
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Detailed Question-by-Question Review */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-editorial text-2xl font-semibold text-[#17191c]">
            Answer Key & Source Explanations
          </h2>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter answers">
            {[
              { id: "all", label: `All (${result.reviewItems.length})` },
              {
                id: "incorrect",
                label: `Incorrect (${result.reviewItems.filter((i) => !i.isCorrect).length})`,
              },
              {
                id: "flagged",
                label: `Flagged (${result.reviewItems.filter((i) => i.flaggedForReview).length})`,
              },
              { id: "bookmarked", label: `Saved (${bookmarkedSet.size})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() =>
                  setFilter(tab.id as "all" | "incorrect" | "flagged" | "bookmarked")
                }
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  filter === tab.id
                    ? "bg-[#0f4c5c] text-white"
                    : "border border-[#e4dfd3] bg-white text-[#4f5661]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#c8c0b0] bg-white p-8 text-center text-sm text-[#6e7580]">
            No questions match this filter.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredItems.map((item, idx) => {
              const q = item.question;
              const isSaved = bookmarkedSet.has(q.id);
              return (
                <article
                  key={q.id}
                  className="rounded-2xl border border-[#e4dfd3] bg-white p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd3] pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.isCorrect ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#ecfdf5] px-2.5 py-1 text-xs font-bold text-[#15803d]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#fef2f2] px-2.5 py-1 text-xs font-bold text-[#b91c1c]">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.selectedOptionId ? "Incorrect" : "Unanswered"}
                        </span>
                      )}
                      <span className="font-code text-xs font-semibold text-[#0f4c5c]">
                        {q.subjectCode || "MBA"}
                      </span>
                      <span className="text-xs text-[#6e7580]">{q.topicName}</span>
                      <DifficultyBadge difficulty={q.difficulty} />
                      {item.flaggedForReview ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[#fef3c7] px-2 py-0.5 text-[11px] font-semibold text-[#92400e]">
                          <Flag className="h-3 w-3" aria-hidden="true" />
                          Flagged
                        </span>
                      ) : null}
                    </div>

                    {isSignedIn && !isSampleResult ? (
                      <button
                        type="button"
                        onClick={() => void toggleBookmark(q.id, q.subjectId)}
                        aria-pressed={isSaved}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                          isSaved
                            ? "border-[#0f4c5c] bg-[#e6f1f4] text-[#0f4c5c]"
                            : "border-[#e4dfd3] text-[#4f5661] hover:bg-[#f3efe6]"
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                        {isSaved ? "Saved" : "Bookmark"}
                      </button>
                    ) : null}
                  </div>

                  <h3 className="mt-4 max-w-[70ch] text-base font-semibold leading-relaxed text-[#17191c]">
                    {idx + 1}. {q.stem}
                  </h3>

                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt) => {
                      const isCorrectOpt = opt.id === q.correctOptionId;
                      const isChosenOpt = opt.id === item.selectedOptionId;
                      let cls = "border-[#e4dfd3] bg-[#fbf9f5] text-[#4f5661]";
                      if (isCorrectOpt) {
                        cls = "border-[#15803d] bg-[#ecfdf5] text-[#15803d] font-semibold";
                      } else if (isChosenOpt && !isCorrectOpt) {
                        cls = "border-[#b91c1c] bg-[#fef2f2] text-[#b91c1c]";
                      }

                      return (
                        <div
                          key={opt.id}
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${cls}`}
                        >
                          <span>
                            <strong className="font-code mr-1.5">{opt.label}.</strong>
                            {opt.text}
                          </span>
                          {isCorrectOpt ? (
                            <span className="text-[10px] font-bold uppercase">
                              Correct
                            </span>
                          ) : isChosenOpt ? (
                            <span className="text-[10px] font-bold uppercase">
                              Your Pick
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#17191c]">
                    <strong>Explanation:</strong> {q.explanation}
                  </p>
                  <SourceCitationBox sourceRef={q.sourceRef} />
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
