"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  Clock,
  Loader2,
  Lock,
  Play,
} from "lucide-react";
import type {
  DifficultyLevel,
  SubjectDTO,
  SyllabusUnitDTO,
  TestConfigDTO,
  TestMode,
} from "@/types/domain";

interface TestBuilderClientProps {
  subjects: SubjectDTO[];
  units: SyllabusUnitDTO[];
  isSignedIn: boolean;
  studentStats: { bookmarkedCount: number; incorrectCount: number } | null;
  initialParams: {
    mode?: string;
    subjectId?: string;
    unitId?: string;
    topicId?: string;
    source?: string;
  };
}

export function TestBuilderClient({
  subjects,
  units,
  isSignedIn,
  studentStats,
  initialParams,
}: TestBuilderClientProps) {
  const router = useRouter();

  const [mode, setMode] = useState<TestMode>(
    initialParams.mode === "exam" ? "exam" : "practice"
  );
  const [sourceFilter, setSourceFilter] = useState<TestConfigDTO["sourceFilter"]>(
    initialParams.source === "bookmarked" ||
      initialParams.source === "incorrect" ||
      initialParams.source === "weak_topics"
      ? initialParams.source
      : "all"
  );
  const [subjectId, setSubjectId] = useState<string>(
    initialParams.subjectId || ""
  );
  const [unitId, setUnitId] = useState<string>(initialParams.unitId || "");
  const [topicId, setTopicId] = useState<string>(initialParams.topicId || "");
  const [difficulty, setDifficulty] = useState<"all" | DifficultyLevel>("all");
  const [includeMcq, setIncludeMcq] = useState(true);
  const [includeTf, setIncludeTf] = useState(true);
  const [questionCount, setQuestionCount] = useState(10);
  const [timed, setTimed] = useState(initialParams.mode === "exam");
  const [minutes, setMinutes] = useState(15);

  const [availableCount, setAvailableCount] = useState<number | null>(null);
  const [countLoading, setCountLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredUnits = useMemo(() => {
    if (!subjectId) return [];
    return units.filter((u) => u.subjectId === subjectId);
  }, [units, subjectId]);

  const filteredTopics = useMemo(() => {
    if (!unitId) return [];
    return filteredUnits.find((u) => u.id === unitId)?.topics || [];
  }, [filteredUnits, unitId]);

  useEffect(() => {
    const types: string[] = [];
    if (includeMcq) types.push("mcq");
    if (includeTf) types.push("true_false");
    if (types.length === 0) {
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams();
    if (subjectId) params.set("subjectId", subjectId);
    if (unitId) params.set("unitId", unitId);
    if (topicId) params.set("topicId", topicId);
    params.set("difficulty", difficulty);
    params.set("sourceFilter", sourceFilter);
    params.set("types", types.join(","));

    Promise.resolve().then(() => {
      if (!controller.signal.aborted) setCountLoading(true);
    });
    fetch(`/api/questions/count?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.count === "number") {
          setAvailableCount(data.count);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setCountLoading(false);
      });

    return () => controller.abort();
  }, [subjectId, unitId, topicId, difficulty, sourceFilter, includeMcq, includeTf]);

  const selectedTypes: Array<"mcq" | "true_false"> = [
    ...(includeMcq ? (["mcq"] as const) : []),
    ...(includeTf ? (["true_false"] as const) : []),
  ];
  const effectiveAvailableCount =
    selectedTypes.length === 0 ? 0 : availableCount;

  const handleSubjectChange = (nextSubjectId: string) => {
    setSubjectId(nextSubjectId);
    setUnitId("");
    setTopicId("");
  };

  const handleUnitChange = (nextUnitId: string) => {
    setUnitId(nextUnitId);
    setTopicId("");
  };

  const needsSignInForSource =
    !isSignedIn &&
    (sourceFilter === "bookmarked" ||
      sourceFilter === "incorrect" ||
      sourceFilter === "weak_topics");

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (selectedTypes.length === 0) {
      setErrorMsg("Select at least one question format (Multiple Choice or True / False).");
      return;
    }
    if (needsSignInForSource) {
      setErrorMsg("Sign in with Google to practice your private bookmarks or past mistakes.");
      return;
    }
    if (availableCount === 0) {
      setErrorMsg("No approved questions match these filters. Broaden your unit or difficulty selection.");
      return;
    }

    const effectiveCount =
      availableCount !== null ? Math.min(questionCount, availableCount) : questionCount;

    if (!isSignedIn) {
      const q = new URLSearchParams();
      q.set("mode", mode);
      q.set("count", String(effectiveCount));
      if (subjectId) q.set("subjectId", subjectId);
      if (unitId) q.set("unitId", unitId);
      if (topicId) q.set("topicId", topicId);
      if (difficulty !== "all") q.set("difficulty", difficulty);
      q.set("types", selectedTypes.join(","));
      if (mode === "exam" || timed) {
        q.set("timed", "1");
        q.set("duration", String(Math.max(120, minutes * 60)));
      }
      router.push(`/test/sample?${q.toString()}`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          config: {
            subjectId: subjectId || undefined,
            unitId: unitId || undefined,
            topicId: topicId || undefined,
            sourceFilter,
            difficulty,
            questionTypes: selectedTypes,
            questionCount: effectiveCount,
            timed: mode === "exam" ? true : timed,
            durationSeconds:
              mode === "exam" || timed ? Math.max(60, minutes * 60) : undefined,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to start test.");
        setSubmitting(false);
        return;
      }

      router.push(`/test/${data.attemptId}`);
    } catch {
      setErrorMsg("Network error starting test. Please retry.");
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleStart} className="space-y-6">
      {/* Step 1: Mode Selection */}
      <section className="rounded-2xl border border-[#e4dfd3] bg-white p-6">
        <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
          1. Select Study Mode
        </h2>
        <p className="mt-1 text-xs text-[#6e7580]">
          Practice Mode gives immediate feedback and page citations. Exam Mode enforces
          strict timing with post-submission grading.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode("practice")}
            aria-pressed={mode === "practice"}
            className={`rounded-xl border-2 p-4 text-left transition-colors ${
              mode === "practice"
                ? "border-[#0f4c5c] bg-[#e6f1f4]/60"
                : "border-[#e4dfd3] bg-[#fbf9f5] hover:border-[#c8c0b0]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[#0f4c5c]">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Practice Mode
              </span>
              <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0f4c5c] ring-1 ring-[#0f4c5c]/20">
                Guided
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#4f5661]">
              Untimed by default. Reveal answers, verified explanations, and source PDF page
              numbers immediately after each question.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode("exam")}
            aria-pressed={mode === "exam"}
            className={`rounded-xl border-2 p-4 text-left transition-colors ${
              mode === "exam"
                ? "border-[#16222f] bg-[#16222f]/5"
                : "border-[#e4dfd3] bg-[#fbf9f5] hover:border-[#c8c0b0]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[#16222f]">
                <Clock className="h-4 w-4" aria-hidden="true" />
                Exam Mode
              </span>
              <span className="rounded bg-[#16222f] px-2 py-0.5 text-[11px] font-semibold text-white">
                Timed Simulation
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#4f5661]">
              Strict countdown clock, question navigator palette, review flags, and explicit
              submit confirmation before revealing scores.
            </p>
          </button>
        </div>
      </section>

      {/* Step 2: Question Source & Scope */}
      <section className="rounded-2xl border border-[#e4dfd3] bg-white p-6 space-y-5">
        <div>
          <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
            2. Choose Syllabus Scope & Source Pool
          </h2>
        </div>

        {/* Source Pool Pills */}
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#4f5661]">
            Question Source Pool
          </label>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { id: "all", label: "All Approved Questions", authOnly: false },
              {
                id: "bookmarked",
                label: `Bookmarked (${studentStats?.bookmarkedCount ?? 0})`,
                authOnly: true,
              },
              {
                id: "incorrect",
                label: `Previously Incorrect (${studentStats?.incorrectCount ?? 0})`,
                authOnly: true,
              },
              { id: "weak_topics", label: "Suggested Weak Topics", authOnly: true },
            ].map((opt) => {
              const locked = opt.authOnly && !isSignedIn;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setSourceFilter(opt.id as TestConfigDTO["sourceFilter"])
                  }
                  aria-pressed={sourceFilter === opt.id}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                    sourceFilter === opt.id
                      ? "border-[#0f4c5c] bg-[#e6f1f4] text-[#0f4c5c]"
                      : "border-[#e4dfd3] bg-[#fbf9f5] text-[#4f5661] hover:border-[#c8c0b0]"
                  }`}
                >
                  <span>{opt.label}</span>
                  {locked ? (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#6e7580]" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
          {needsSignInForSource ? (
            <p className="mt-2 text-xs text-[#b45309]">
              Personal bookmarks and mistake history are private.{" "}
              <Link href="/signin?callbackUrl=/test/new" className="font-semibold underline">
                Sign in with Google
              </Link>{" "}
              to use this filter.
            </p>
          ) : null}
        </div>

        {/* Cascading Subject -> Unit -> Topic */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="select-subject"
              className="mb-1.5 block text-xs font-semibold text-[#17191c]"
            >
              Subject
            </label>
            <select
              id="select-subject"
              value={subjectId}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2.5 text-sm text-[#17191c]"
            >
              <option value="">All MBA Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="select-unit"
              className="mb-1.5 block text-xs font-semibold text-[#17191c]"
            >
              Unit / Module
            </label>
            <select
              id="select-unit"
              value={unitId}
              disabled={!subjectId}
              onChange={(e) => handleUnitChange(e.target.value)}
              className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2.5 text-sm text-[#17191c] disabled:opacity-50"
            >
              <option value="">All Units</option>
              {filteredUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="select-topic"
              className="mb-1.5 block text-xs font-semibold text-[#17191c]"
            >
              Topic
            </label>
            <select
              id="select-topic"
              value={topicId}
              disabled={!unitId}
              onChange={(e) => setTopicId(e.target.value)}
              className="w-full rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-3 py-2.5 text-sm text-[#17191c] disabled:opacity-50"
            >
              <option value="">All Topics in Unit</option>
              {filteredTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Step 3: Difficulty, Format, Count & Timer */}
      <section className="rounded-2xl border border-[#e4dfd3] bg-white p-6 space-y-5">
        <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
          3. Difficulty, Format & Timing
        </h2>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-xs font-semibold text-[#17191c]">
                Difficulty Level
              </label>
              <div className="flex flex-wrap gap-2">
                {(["all", "easy", "medium", "hard"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    aria-pressed={difficulty === lvl}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold capitalize ${
                      difficulty === lvl
                        ? "bg-[#0f4c5c] text-white"
                        : "border border-[#e4dfd3] bg-[#fbf9f5] text-[#4f5661]"
                    }`}
                  >
                    {lvl === "all" ? "Mixed Difficulty" : lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-semibold text-[#17191c]">
                Question Types
              </span>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeMcq}
                    onChange={(e) => setIncludeMcq(e.target.checked)}
                    className="h-4 w-4 accent-[#0f4c5c]"
                  />
                  <span>Multiple Choice (MCQ)</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeTf}
                    onChange={(e) => setIncludeTf(e.target.checked)}
                    className="h-4 w-4 accent-[#0f4c5c]"
                  />
                  <span>True / False</span>
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="question-count"
                className="mb-2 block text-xs font-semibold text-[#17191c]"
              >
                Number of Questions
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {[5, 10, 15, 20, 30].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setQuestionCount(num)}
                    aria-pressed={questionCount === num}
                    className={`rounded-lg px-3 py-2 font-code text-xs font-semibold ${
                      questionCount === num
                        ? "bg-[#0f4c5c] text-white"
                        : "border border-[#e4dfd3] bg-[#fbf9f5] text-[#4f5661]"
                    }`}
                  >
                    {num}
                  </button>
                ))}
                <input
                  id="question-count"
                  type="number"
                  min={1}
                  max={50}
                  value={questionCount}
                  onChange={(e) =>
                    setQuestionCount(Math.max(1, Math.min(50, Number(e.target.value) || 5)))
                  }
                  aria-label="Custom question count"
                  className="w-20 rounded-lg border border-[#e4dfd3] bg-[#fbf9f5] px-2.5 py-1.5 font-code text-xs font-semibold"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] p-3.5">
              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#17191c]">
                  <input
                    type="checkbox"
                    checked={mode === "exam" ? true : timed}
                    disabled={mode === "exam"}
                    onChange={(e) => setTimed(e.target.checked)}
                    className="h-4 w-4 accent-[#0f4c5c]"
                  />
                  <span>
                    Enable Countdown Timer{" "}
                    {mode === "exam" ? "(Required in Exam Mode)" : "(Optional in Practice)"}
                  </span>
                </label>
              </div>
              {mode === "exam" || timed ? (
                <div className="mt-3 flex items-center gap-3 text-xs">
                  <label htmlFor="duration-mins" className="text-[#4f5661]">
                    Duration (minutes):
                  </label>
                  <input
                    id="duration-mins"
                    type="number"
                    min={2}
                    max={180}
                    value={minutes}
                    onChange={(e) =>
                      setMinutes(Math.max(2, Math.min(180, Number(e.target.value) || 15)))
                    }
                    className="w-20 rounded-lg border border-[#e4dfd3] bg-white px-2.5 py-1 font-code text-xs font-semibold"
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#b91c1c]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Footer Action Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e4dfd3] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm">
          <span className="font-semibold text-[#17191c]">Available matching questions: </span>
          {countLoading ? (
            <span className="font-code text-xs text-[#6e7580]">Checking bank…</span>
          ) : (
            <span
              className={`font-code font-bold ${
                availableCount === 0 ? "text-[#b91c1c]" : "text-[#0f4c5c]"
              }`}
            >
              {availableCount ?? "—"} approved
            </span>
          )}
          {!isSignedIn ? (
            <p className="mt-0.5 text-xs text-[#6e7580]">
              Guest mode runs a sample preview session. Sign in with Google to save history.
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={submitting || availableCount === 0 || needsSignInForSource}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            mode === "exam"
              ? "bg-[#16222f] hover:bg-[#0f172a]"
              : "bg-[#0f4c5c] hover:bg-[#0a3844]"
          }`}
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
          {mode === "exam" ? "Begin Timed Exam" : "Start Practice Session"}
        </button>
      </div>
    </form>
  );
}
