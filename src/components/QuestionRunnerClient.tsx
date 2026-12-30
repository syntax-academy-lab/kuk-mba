"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Keyboard,
  Send,
  XCircle,
} from "lucide-react";
import type {
  AttemptAnswerState,
  QuestionDTO,
  SourceReference,
  TestAttemptDTO,
} from "@/types/domain";
import { DifficultyBadge, ModeBadge, SampleTag } from "@/components/ModeBadge";
import { SourceCitationBox } from "@/components/SourceCitationBox";

export interface PracticeRevealInfo {
  isCorrect: boolean;
  correctOptionId: string;
  explanation: string;
  sourceRef: SourceReference;
}

interface QuestionRunnerClientProps {
  initialAttempt: TestAttemptDTO;
  initialRevealedPracticeKeys: Record<string, PracticeRevealInfo>;
  initialBookmarkedIds: string[];
  isSignedIn: boolean;
  /** Provided ONLY when running guest unauthenticated /test/sample demo mode */
  sampleAnswerKeyQuestions?: QuestionDTO[];
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function QuestionRunnerClient({
  initialAttempt,
  initialRevealedPracticeKeys,
  initialBookmarkedIds,
  isSignedIn,
  sampleAnswerKeyQuestions,
}: QuestionRunnerClientProps) {
  const router = useRouter();
  const attempt = initialAttempt;
  const isExam = attempt.mode === "exam";
  const isSampleGuest = attempt.id === "sample";

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AttemptAnswerState>>(
    attempt.answers || {}
  );
  const [revealed, setRevealed] = useState<Record<string, PracticeRevealInfo>>(
    initialRevealedPracticeKeys
  );
  const [bookmarks, setBookmarks] = useState<Set<string>>(
    () => new Set(initialBookmarkedIds)
  );
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(() => {
    if (!attempt.config.timed) return null;
    if (typeof attempt.config.durationSeconds === "number") {
      return attempt.config.durationSeconds;
    }
    if (attempt.expiresAt && attempt.startedAt) {
      return Math.max(
        0,
        Math.floor(
          (new Date(attempt.expiresAt).getTime() -
            new Date(attempt.startedAt).getTime()) /
            1000
        )
      );
    }
    return null;
  });
  const autoSubmittedRef = useRef(false);

  const currentQuestion = attempt.questions[currentIdx];
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] || {} : {};
  const currentReveal = currentQuestion ? revealed[currentQuestion.id] : undefined;

  const sampleKeyMap = useMemo(() => {
    const map = new Map<string, QuestionDTO>();
    for (const q of sampleAnswerKeyQuestions || []) {
      map.set(q.id, q);
    }
    return map;
  }, [sampleAnswerKeyQuestions]);

  const submitAttempt = useCallback(async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMsg(null);

    if (isSampleGuest && sampleAnswerKeyQuestions) {
      let correct = 0;
      const reviewItems = sampleAnswerKeyQuestions.map((q) => {
        const ans = answers[q.id];
        const selectedOptionId = ans?.selectedOptionId;
        const isCorrect = Boolean(
          selectedOptionId && selectedOptionId === q.correctOptionId
        );
        if (isCorrect) correct++;
        return {
          question: q,
          selectedOptionId,
          isCorrect,
          flaggedForReview: Boolean(ans?.flaggedForReview),
          isBookmarked: bookmarks.has(q.id),
        };
      });

      const topicMap = new Map<
        string,
        {
          unitId: string;
          unitTitle: string;
          topicId: string;
          topicName: string;
          correct: number;
          total: number;
          accuracy: number;
        }
      >();
      for (const item of reviewItems) {
        const key = `${item.question.unitId}::${item.question.topicId}`;
        const prev = topicMap.get(key) || {
          unitId: item.question.unitId,
          unitTitle: item.question.unitTitle || "Unit",
          topicId: item.question.topicId,
          topicName: item.question.topicName,
          correct: 0,
          total: 0,
          accuracy: 0,
        };
        prev.total += 1;
        if (item.isCorrect) prev.correct += 1;
        prev.accuracy = Math.round((prev.correct / prev.total) * 100);
        topicMap.set(key, prev);
      }

      const topicBreakdown = Array.from(topicMap.values()).sort(
        (a, b) => a.accuracy - b.accuracy
      );
      const total = reviewItems.length;
      const percentage = total > 0 ? Math.round((correct / total) * 1000) / 10 : 0;

      const resultPayload = {
        attempt: {
          ...attempt,
          status: "submitted",
          answers,
          score: { correct, total, percentage },
          topicBreakdown,
          submittedAt: new Date().toISOString(),
          timeTakenSeconds: elapsedSeconds,
        },
        reviewItems,
        weakTopics: topicBreakdown.filter((t) => t.accuracy < 75),
      };

      try {
        sessionStorage.setItem(
          "kuk_mba_sample_result",
          JSON.stringify(resultPayload)
        );
      } catch {
        // Ignore storage failure
      }
      router.push("/results/sample");
      return;
    }

    try {
      const res = await fetch(`/api/attempts/${attempt.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientElapsedSeconds: elapsedSeconds }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || "Failed to submit test.");
        setIsSubmitting(false);
        return;
      }
      router.push(`/results/${attempt.id}`);
    } catch {
      setErrorMsg("Network error submitting test. Please retry.");
      setIsSubmitting(false);
    }
  }, [
    answers,
    attempt,
    bookmarks,
    elapsedSeconds,
    isSampleGuest,
    isSubmitting,
    router,
    sampleAnswerKeyQuestions,
  ]);

  // Elapsed + Countdown Clock
  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      setRemainingSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            void submitAttempt();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [submitAttempt]);

  const persistAnswerPatch = useCallback(
    async (
      questionId: string,
      patch: {
        selectedOptionId?: string;
        flaggedForReview?: boolean;
        checkNow?: boolean;
      }
    ) => {
      if (isSampleGuest) {
        if (!isExam && patch.checkNow) {
          const fullQ = sampleKeyMap.get(questionId);
          const selected =
            patch.selectedOptionId ?? answers[questionId]?.selectedOptionId;
          if (fullQ && selected) {
            setRevealed((prev) => ({
              ...prev,
              [questionId]: {
                isCorrect: selected === fullQ.correctOptionId,
                correctOptionId: fullQ.correctOptionId,
                explanation: fullQ.explanation,
                sourceRef: fullQ.sourceRef,
              },
            }));
          }
        }
        return;
      }

      try {
        const res = await fetch(`/api/attempts/${attempt.id}/answer`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId, ...patch }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.practiceReveal) {
          setRevealed((prev) => ({ ...prev, [questionId]: data.practiceReveal }));
        }
      } catch {
        // Optimistic UI preserves selection; will sync on submit if retried
      }
    },
    [answers, attempt.id, isExam, isSampleGuest, sampleKeyMap]
  );

  const selectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion) return;
      if (!isExam && currentReveal) return; // Already checked in practice mode
      setAnswers((prev) => ({
        ...prev,
        [currentQuestion.id]: {
          ...prev[currentQuestion.id],
          selectedOptionId: optionId,
        },
      }));
      void persistAnswerPatch(currentQuestion.id, { selectedOptionId: optionId });
    },
    [currentQuestion, currentReveal, isExam, persistAnswerPatch]
  );

  const checkPracticeAnswer = useCallback(() => {
    if (!currentQuestion || isExam) return;
    if (!currentAnswer.selectedOptionId) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        ...prev[currentQuestion.id],
        checked: true,
      },
    }));
    void persistAnswerPatch(currentQuestion.id, {
      selectedOptionId: currentAnswer.selectedOptionId,
      checkNow: true,
    });
  }, [currentAnswer.selectedOptionId, currentQuestion, isExam, persistAnswerPatch]);

  const toggleFlagForReview = useCallback(() => {
    if (!currentQuestion) return;
    const nextFlag = !currentAnswer.flaggedForReview;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        ...prev[currentQuestion.id],
        flaggedForReview: nextFlag,
      },
    }));
    void persistAnswerPatch(currentQuestion.id, { flaggedForReview: nextFlag });
  }, [currentAnswer.flaggedForReview, currentQuestion, persistAnswerPatch]);

  const toggleBookmark = useCallback(async () => {
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    const wasBookmarked = bookmarks.has(qId);
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (wasBookmarked) next.delete(qId);
      else next.add(qId);
      return next;
    });

    if (isSignedIn && !isSampleGuest) {
      await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: qId,
          subjectId: currentQuestion.subjectId,
        }),
      }).catch(() => {});
    }
  }, [bookmarks, currentQuestion, isSampleGuest, isSignedIn]);

  // Keyboard Navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "Escape" && showSubmitModal) {
        setShowSubmitModal(false);
        return;
      }
      if (showSubmitModal || !currentQuestion) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        setCurrentIdx((i) => Math.min(attempt.questions.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (e.key.toLowerCase() === "f" && isExam) {
        e.preventDefault();
        toggleFlagForReview();
      } else if (e.key.toLowerCase() === "b") {
        e.preventDefault();
        void toggleBookmark();
      } else if (e.key === "Enter" && !isExam) {
        if (!currentReveal && currentAnswer.selectedOptionId) {
          e.preventDefault();
          checkPracticeAnswer();
        } else if (currentReveal && currentIdx < attempt.questions.length - 1) {
          e.preventDefault();
          setCurrentIdx((i) => i + 1);
        }
      } else if (["1", "2", "3", "4"].includes(e.key)) {
        const opt = currentQuestion.options[Number(e.key) - 1];
        if (opt) {
          e.preventDefault();
          selectOption(opt.id);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    attempt.questions.length,
    checkPracticeAnswer,
    currentAnswer.selectedOptionId,
    currentIdx,
    currentQuestion,
    currentReveal,
    isExam,
    selectOption,
    showSubmitModal,
    toggleBookmark,
    toggleFlagForReview,
  ]);

  if (!currentQuestion) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-lg font-semibold text-[#17191c]">
          No questions loaded for this session.
        </p>
        <Link
          href="/test/new"
          className="mt-4 inline-block rounded-lg bg-[#0f4c5c] px-4 py-2 text-sm font-semibold text-white"
        >
          Configure another test
        </Link>
      </div>
    );
  }

  const answeredCount = attempt.questions.filter(
    (q) => Boolean(answers[q.id]?.selectedOptionId)
  ).length;
  const flaggedCount = attempt.questions.filter(
    (q) => Boolean(answers[q.id]?.flaggedForReview)
  ).length;
  const unansweredCount = attempt.questions.length - answeredCount;
  const isLowTime = remainingSeconds !== null && remainingSeconds <= 120;

  return (
    <div className="min-h-screen bg-[#fbf9f5]">
      {/* Mode-Distinct Top Runner Header */}
      <header
        className={`sticky top-0 z-30 border-b ${
          isExam
            ? "border-[#0f172a] bg-[#16222f] text-white"
            : "border-[#e4dfd3] bg-white text-[#17191c]"
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <ModeBadge mode={attempt.mode} />
            <div>
              <p className="text-sm font-semibold">{attempt.title}</p>
              <p
                className={`font-code text-xs tabular-nums ${
                  isExam ? "text-slate-300" : "text-[#6e7580]"
                }`}
              >
                Question {currentIdx + 1} of {attempt.questions.length} ·{" "}
                {answeredCount} answered
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {remainingSeconds !== null ? (
              <div
                aria-live={isLowTime ? "polite" : "off"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-code text-sm font-bold tabular-nums ${
                  isLowTime
                    ? "bg-[#fef3c7] text-[#92400e]"
                    : isExam
                    ? "bg-white/10 text-white"
                    : "bg-[#f3efe6] text-[#17191c]"
                }`}
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                {formatClock(remainingSeconds)}
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#f3efe6] px-3 py-1.5 font-code text-xs font-semibold tabular-nums text-[#4f5661]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatClock(elapsedSeconds)}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
                isExam
                  ? "bg-[#b45309] text-white hover:bg-[#92400e]"
                  : "bg-[#0f4c5c] text-white hover:bg-[#0a3844]"
              }`}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {isExam ? "Review & Submit" : "Finish Practice"}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Main Question Area */}
        <main id="main-content" className="space-y-4 lg:col-span-8">
          {isSampleGuest ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f59e0b]/40 bg-[#fffbeb] px-4 py-2.5 text-xs text-[#78350f]">
              <span>
                <strong>Sample Session Preview:</strong> Sign in with Google to save
                attempts and bookmarks permanently.
              </span>
              <Link href="/signin" className="font-semibold text-[#0f4c5c] underline">
                Sign in with Google
              </Link>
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

          <article className="rounded-2xl border border-[#e4dfd3] bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd3] pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#f3efe6] px-2.5 py-0.5 font-code text-xs font-semibold text-[#0f4c5c]">
                  {currentQuestion.subjectCode || "MBA"}
                </span>
                <span className="text-xs font-medium text-[#4f5661]">
                  {currentQuestion.topicName}
                </span>
                <DifficultyBadge difficulty={currentQuestion.difficulty} />
                <SampleTag isSample={currentQuestion.isSample} />
              </div>

              <div className="flex items-center gap-2">
                {isExam ? (
                  <button
                    type="button"
                    onClick={toggleFlagForReview}
                    aria-pressed={Boolean(currentAnswer.flaggedForReview)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      currentAnswer.flaggedForReview
                        ? "border-[#b45309] bg-[#fef3c7] text-[#92400e]"
                        : "border-[#e4dfd3] text-[#4f5661] hover:bg-[#f3efe6]"
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    {currentAnswer.flaggedForReview ? "Flagged" : "Flag"}
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={toggleBookmark}
                  aria-pressed={bookmarks.has(currentQuestion.id)}
                  title={isSignedIn ? "Bookmark question (B)" : "Bookmark for session"}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    bookmarks.has(currentQuestion.id)
                      ? "border-[#0f4c5c] bg-[#e6f1f4] text-[#0f4c5c]"
                      : "border-[#e4dfd3] text-[#4f5661] hover:bg-[#f3efe6]"
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  {bookmarks.has(currentQuestion.id) ? "Saved" : "Save"}
                </button>
              </div>
            </div>

            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#6e7580]">
                {currentQuestion.type === "true_false"
                  ? "True / False"
                  : "Multiple Choice"}{" "}
                · Question {currentIdx + 1}
              </p>
              <h1 className="max-w-[68ch] text-lg font-medium leading-relaxed text-[#17191c] sm:text-xl">
                {currentQuestion.stem}
              </h1>
            </div>

            {/* Options List */}
            <fieldset className="mt-6 space-y-3" aria-label="Answer choices">
              <legend className="sr-only">Choose the best answer</legend>
              {currentQuestion.options.map((option, idx) => {
                const isSelected = currentAnswer.selectedOptionId === option.id;
                const isRevealedCorrect =
                  !isExam &&
                  currentReveal &&
                  currentReveal.correctOptionId === option.id;
                const isRevealedWrongSelection =
                  !isExam &&
                  currentReveal &&
                  isSelected &&
                  currentReveal.correctOptionId !== option.id;

                let borderClasses =
                  "border-[#e4dfd3] bg-[#fbf9f5] hover:border-[#0f4c5c]/50";
                if (isRevealedCorrect) {
                  borderClasses = "border-[#15803d] bg-[#ecfdf5]";
                } else if (isRevealedWrongSelection) {
                  borderClasses = "border-[#b91c1c] bg-[#fef2f2]";
                } else if (isSelected) {
                  borderClasses = "border-[#0f4c5c] bg-[#e6f1f4]/70";
                }

                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => selectOption(option.id)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors ${borderClasses}`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-code text-xs font-bold ${
                          isSelected
                            ? "bg-[#0f4c5c] text-white"
                            : "border border-[#c8c0b0] bg-white text-[#4f5661]"
                        }`}
                      >
                        {option.label}
                      </span>
                      <span className="text-sm font-medium text-[#17191c] sm:text-base">
                        {option.text}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="hidden font-code text-[11px] text-[#6e7580] sm:inline">
                        [{idx + 1}]
                      </span>
                      {isRevealedCorrect ? (
                        <CheckCircle2
                          className="h-5 w-5 shrink-0 text-[#15803d]"
                          aria-label="Correct answer"
                        />
                      ) : null}
                      {isRevealedWrongSelection ? (
                        <XCircle
                          className="h-5 w-5 shrink-0 text-[#b91c1c]"
                          aria-label="Selected incorrect answer"
                        />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </fieldset>

            {/* Practice Mode Immediate Feedback + Citation */}
            {!isExam && currentReveal ? (
              <div
                aria-live="polite"
                className={`mt-6 rounded-xl border p-5 ${
                  currentReveal.isCorrect
                    ? "border-[#bbf7d0] bg-[#ecfdf5]/70"
                    : "border-[#fecaca] bg-[#fef2f2]/70"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  {currentReveal.isCorrect ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
                      <span className="text-[#15803d]">Correct Answer</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 text-[#b91c1c]" aria-hidden="true" />
                      <span className="text-[#b91c1c]">
                        Incorrect — Review Source Explanation
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#17191c]">
                  {currentReveal.explanation}
                </p>
                <SourceCitationBox sourceRef={currentReveal.sourceRef} />
              </div>
            ) : null}

            {/* Bottom Controls */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#e4dfd3] pt-5">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd3] px-4 py-2 text-xs font-semibold text-[#17191c] hover:bg-[#f3efe6] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>

              <div className="flex items-center gap-3">
                {!isExam && !currentReveal ? (
                  <button
                    type="button"
                    disabled={!currentAnswer.selectedOptionId}
                    onClick={checkPracticeAnswer}
                    className="rounded-lg bg-[#0f4c5c] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0a3844] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Check Answer
                  </button>
                ) : null}

                {currentIdx < attempt.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIdx((i) =>
                        Math.min(attempt.questions.length - 1, i + 1)
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#16222f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f172a]"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowSubmitModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#b45309] px-4 py-2 text-xs font-semibold text-white hover:bg-[#92400e]"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    {isExam ? "Submit Exam" : "Finish & View Results"}
                  </button>
                )}
              </div>
            </div>
          </article>

          <div className="hidden items-center gap-2 text-[11px] text-[#6e7580] sm:flex">
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Shortcuts: <code className="font-code">1–4</code> select option ·{" "}
              <code className="font-code">←/→</code> navigate ·{" "}
              <code className="font-code">B</code> save ·{" "}
              {isExam ? (
                <>
                  <code className="font-code">F</code> flag for review
                </>
              ) : (
                <>
                  <code className="font-code">Enter</code> check / next
                </>
              )}
            </span>
          </div>
        </main>

        {/* Right Question Navigator Palette */}
        <aside
          aria-label="Question navigator palette"
          className="h-fit rounded-2xl border border-[#e4dfd3] bg-white p-5 lg:sticky lg:top-20 lg:col-span-4"
        >
          <h2 className="font-editorial text-lg font-semibold text-[#17191c]">
            Question Palette
          </h2>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
            <div className="rounded-lg bg-[#e6f1f4] p-2">
              <p className="font-code text-sm font-bold text-[#0f4c5c]">
                {answeredCount}
              </p>
              <p className="text-[#4f5661]">Answered</p>
            </div>
            <div className="rounded-lg bg-[#fef3c7] p-2">
              <p className="font-code text-sm font-bold text-[#b45309]">
                {flaggedCount}
              </p>
              <p className="text-[#4f5661]">Flagged</p>
            </div>
            <div className="rounded-lg bg-[#f3efe6] p-2">
              <p className="font-code text-sm font-bold text-[#17191c]">
                {unansweredCount}
              </p>
              <p className="text-[#4f5661]">Pending</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-5 gap-2">
            {attempt.questions.map((q, idx) => {
              const ans = answers[q.id];
              const isCurrent = idx === currentIdx;
              const isFlagged = Boolean(ans?.flaggedForReview);
              const isAnswered = Boolean(ans?.selectedOptionId);
              const reveal = revealed[q.id];

              let style = "border-[#e4dfd3] bg-[#fbf9f5] text-[#4f5661]";
              if (!isExam && reveal) {
                style = reveal.isCorrect
                  ? "border-[#15803d] bg-[#ecfdf5] text-[#15803d]"
                  : "border-[#b91c1c] bg-[#fef2f2] text-[#b91c1c]";
              } else if (isFlagged) {
                style = "border-[#b45309] bg-[#fef3c7] text-[#92400e]";
              } else if (isAnswered) {
                style = "border-[#0f4c5c] bg-[#0f4c5c] text-white";
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Question ${idx + 1}${isFlagged ? " (flagged)" : ""}${
                    isAnswered ? " (answered)" : " (unanswered)"
                  }`}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`h-10 rounded-lg border font-code text-xs font-bold transition-colors ${style} ${
                    isCurrent ? "ring-2 ring-[#17191c] ring-offset-1" : ""
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Submit Confirmation Dialog */}
      {showSubmitModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#e4dfd3] bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#b45309]"
                aria-hidden="true"
              />
              <div>
                <h2
                  id="submit-dialog-title"
                  className="font-editorial text-xl font-semibold text-[#17191c]"
                >
                  {isExam ? "Confirm Exam Submission" : "Finish Practice Session"}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#4f5661]">
                  Once submitted, your answers will be graded and full source explanations
                  will open on the Results summary.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-[#fbf9f5] p-3 text-center text-xs">
              <div>
                <p className="font-code text-base font-bold text-[#0f4c5c]">
                  {answeredCount}
                </p>
                <p className="text-[#6e7580]">Answered</p>
              </div>
              <div>
                <p className="font-code text-base font-bold text-[#17191c]">
                  {unansweredCount}
                </p>
                <p className="text-[#6e7580]">Unanswered</p>
              </div>
              <div>
                <p className="font-code text-base font-bold text-[#b45309]">
                  {flaggedCount}
                </p>
                <p className="text-[#6e7580]">Flagged</p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="rounded-lg border border-[#e4dfd3] px-4 py-2 text-xs font-semibold text-[#17191c] hover:bg-[#f3efe6]"
              >
                Return to Questions
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void submitAttempt()}
                className="rounded-lg bg-[#0f4c5c] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0a3844] disabled:opacity-50"
              >
                {isSubmitting ? "Grading..." : "Confirm & Submit"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
