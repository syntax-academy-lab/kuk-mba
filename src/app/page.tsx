import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  BookmarkCheck,
  Clock,
  FileCheck2,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { getOptionalUser } from "@/lib/auth-guards";
import {
  getPublishedSubjectsWithUnits,
  getStudentDashboard,
} from "@/lib/data-service";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SampleNoticeBanner } from "@/components/SampleNoticeBanner";
import { ModeBadge, SampleTag } from "@/components/ModeBadge";

function formatDuration(seconds: number): string {
  if (!seconds || seconds < 60) return `${seconds || 0}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

async function HomeContent() {
  const [user, curriculum] = await Promise.all([
    getOptionalUser(),
    getPublishedSubjectsWithUnits(),
  ]);

  const dashboard = user ? await getStudentDashboard(user.id) : null;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      <SampleNoticeBanner
        hasSampleContent={curriculum.hasSampleContent}
        allVerified={!curriculum.hasSampleContent}
      />

      {user && dashboard ? (
        <>
          {/* Authenticated Student Header */}
          <section className="flex flex-col gap-5 rounded-2xl border border-[#e4dfd3] bg-white p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0f4c5c]">
                Personal Study Dashboard · Private to {user.email}
              </p>
              <h1 className="font-editorial text-2xl font-semibold text-[#17191c] sm:text-3xl">
                Welcome back, {user.name.split(" ")[0]}
              </h1>
              <p className="max-w-2xl text-sm text-[#4f5661]">
                Track your exam readiness across Kurukshetra University MBA subjects,
                revisit weak topics, and drill timed mock exams or untimed practice sets.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/test/new?mode=practice"
                className="inline-flex items-center gap-2 rounded-xl border border-[#0f4c5c]/30 bg-[#e6f1f4] px-4 py-2.5 text-sm font-semibold text-[#0f4c5c] hover:bg-[#d6e8ee]"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Practice Mode
              </Link>
              <Link
                href="/test/new?mode=exam"
                className="inline-flex items-center gap-2 rounded-xl bg-[#16222f] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0f172a]"
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                Start Timed Exam
              </Link>
            </div>
          </section>

          {/* Metrics Grid */}
          <section aria-label="Study metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#e4dfd3] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#6e7580]">
                <span>Average Score</span>
                <Award className="h-4 w-4 text-[#0f4c5c]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-code text-2xl font-bold tabular-nums text-[#17191c]">
                {dashboard.stats.attemptsCount > 0
                  ? `${dashboard.stats.averageScore}%`
                  : "—"}
              </p>
              <p className="mt-1 text-xs text-[#6e7580]">
                Across {dashboard.stats.attemptsCount} completed session(s)
              </p>
            </div>

            <div className="rounded-xl border border-[#e4dfd3] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#6e7580]">
                <span>Questions Answered</span>
                <FileCheck2 className="h-4 w-4 text-[#0f4c5c]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-code text-2xl font-bold tabular-nums text-[#17191c]">
                {dashboard.stats.totalQuestionsAnswered}
              </p>
              <p className="mt-1 text-xs text-[#6e7580]">
                {dashboard.stats.examAttemptsCount} exam · {dashboard.stats.practiceAttemptsCount} practice
              </p>
            </div>

            <Link
              href="/practice/review?tab=bookmarked"
              className="group rounded-xl border border-[#e4dfd3] bg-white p-5 transition-colors hover:border-[#0f4c5c]/50"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#6e7580]">
                <span>Bookmarked Items</span>
                <BookmarkCheck className="h-4 w-4 text-[#b45309]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-code text-2xl font-bold tabular-nums text-[#17191c]">
                {dashboard.stats.bookmarkedCount}
              </p>
              <p className="mt-1 text-xs font-medium text-[#0f4c5c] group-hover:underline">
                Practice bookmarked →
              </p>
            </Link>

            <Link
              href="/practice/review?tab=incorrect"
              className="group rounded-xl border border-[#e4dfd3] bg-white p-5 transition-colors hover:border-[#0f4c5c]/50"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#6e7580]">
                <span>Mistakes to Revisit</span>
                <RotateCcw className="h-4 w-4 text-[#b91c1c]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-code text-2xl font-bold tabular-nums text-[#17191c]">
                {dashboard.stats.incorrectPoolCount}
              </p>
              <p className="mt-1 text-xs font-medium text-[#0f4c5c] group-hover:underline">
                Drill incorrect answers →
              </p>
            </Link>
          </section>

          {/* Main 2-column Dashboard Content */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Recent Attempts */}
            <section className="rounded-2xl border border-[#e4dfd3] bg-white p-6 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
                  Recent Test Attempts
                </h2>
                <Link
                  href="/test/new"
                  className="text-xs font-semibold text-[#0f4c5c] hover:underline"
                >
                  + New Test
                </Link>
              </div>

              {dashboard.recentAttempts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#c8c0b0] bg-[#fbf9f5] p-8 text-center">
                  <p className="font-medium text-[#17191c]">
                    No test attempts recorded yet
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-xs text-[#6e7580]">
                    Start an untimed practice session to review explanations and PDF citations,
                    or launch a timed mock exam to establish your baseline.
                  </p>
                  <div className="mt-4 flex justify-center gap-3">
                    <Link
                      href="/test/new?mode=practice"
                      className="rounded-lg bg-[#0f4c5c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a3844]"
                    >
                      Start Practice Session
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#e4dfd3]">
                  {dashboard.recentAttempts.map((attempt) => (
                    <div
                      key={attempt.id}
                      className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <ModeBadge mode={attempt.mode} />
                          <span className="text-sm font-semibold text-[#17191c]">
                            {attempt.title}
                          </span>
                          {attempt.isSampleRun ? (
                            <SampleTag isSample={true} />
                          ) : null}
                        </div>
                        <p className="text-xs text-[#6e7580]">
                          {attempt.status === "submitted"
                            ? `Submitted · ${formatDuration(attempt.timeTakenSeconds)}`
                            : "In progress"}
                          {" · "}
                          {new Date(attempt.startedAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        {attempt.status === "submitted" ? (
                          <div className="text-right">
                            <p className="font-code text-sm font-bold tabular-nums text-[#17191c]">
                              {attempt.scorePercentage}%
                            </p>
                            <p className="text-[11px] tabular-nums text-[#6e7580]">
                              {attempt.correctCount}/{attempt.totalCount} correct
                            </p>
                          </div>
                        ) : null}
                        <Link
                          href={
                            attempt.status === "submitted"
                              ? `/results/${attempt.id}`
                              : `/test/${attempt.id}`
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd3] px-3 py-1.5 text-xs font-semibold text-[#0f4c5c] hover:bg-[#f3efe6]"
                        >
                          {attempt.status === "submitted" ? "Review" : "Resume"}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Suggested Topics to Review */}
            <section className="rounded-2xl border border-[#e4dfd3] bg-white p-6">
              <div className="mb-4 flex items-center gap-2">
                <Target className="h-4 w-4 text-[#b45309]" aria-hidden="true" />
                <h2 className="font-editorial text-xl font-semibold text-[#17191c]">
                  Suggested Topics
                </h2>
              </div>

              {dashboard.suggestedTopics.length === 0 ? (
                <div className="rounded-xl bg-[#f3efe6]/70 p-4 text-xs leading-relaxed text-[#4f5661]">
                  Complete a mock exam or practice drill to unlock personalized weak-topic
                  recommendations based on your accuracy per syllabus unit.
                </div>
              ) : (
                <div className="space-y-3">
                  {dashboard.suggestedTopics.map((topic) => (
                    <div
                      key={topic.topicId}
                      className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-code text-[11px] font-semibold text-[#0f4c5c]">
                          {topic.subjectCode}
                        </span>
                        <span className="font-code text-xs font-bold tabular-nums text-[#b45309]">
                          {topic.accuracy}%
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#17191c]">
                        {topic.topicName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6e7580]">{topic.reason}</p>
                      <Link
                        href={`/test/new?mode=practice&subjectId=${encodeURIComponent(
                          topic.subjectId
                        )}&unitId=${encodeURIComponent(
                          topic.unitId
                        )}&topicId=${encodeURIComponent(topic.topicId)}`}
                        className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c5c] hover:underline"
                      >
                        Practice this topic
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      ) : (
        /* Signed-Out Academic Portal View */
        <section className="hero-panel rounded-[1.75rem] border p-6 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#f6c56a]">
                Kurukshetra University MBA · Exam Prep Workspace
              </p>
              <h1 className="font-editorial text-3xl font-semibold leading-tight text-[#f8fbfa] sm:text-4xl">
                Practice with source-cited questions built strictly from your MBA syllabi
                and textbooks.
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#d1dfdc] sm:text-base">
                Every practice explanation and answer key traces back to an exact textbook page
                or lecture slide. Separate calm untimed learning from timed exam simulation,
                and track unit-by-unit mastery privately.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/test/sample?mode=practice&count=5"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0f4c5c] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0a3844]"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Try Sample Practice Session
                </Link>
                <Link
                  href="/test/sample?mode=exam&count=5"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#16222f] bg-[#16222f] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0f172a]"
                >
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Preview Timed Exam Mode
                </Link>
                <Link
                  href="/signin"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#e4dfd3] bg-[#fbf9f5] px-5 py-3 text-sm font-semibold text-[#17191c] hover:bg-[#f3efe6]"
                >
                  Sign in with Google
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              <div className="rounded-xl border border-[#b8ddd8]/25 bg-[#123f48]/75 p-4 shadow-lg shadow-black/10 backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <ModeBadge mode="practice" />
                  <span className="text-[11px] font-medium text-[#c8d8d5]">Untimed / Guided</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#c8d8d5]">
                  Check answers immediately, inspect verbatim page citations, bookmark tricky
                  concepts, and drill weak syllabus units.
                </p>
              </div>
              <div className="rounded-xl border border-[#f6c56a]/25 bg-[#2b2d2a]/70 p-4 shadow-lg shadow-black/10 backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <ModeBadge mode="exam" />
                  <span className="text-[11px] font-medium text-[#d9d7cc]">Countdown & Review</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#d9d7cc]">
                  Distraction-free exam room with countdown clock, question palette, review
                  flags, and explicit submit confirmation.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Available Subjects Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#17191c]">
              Available MBA Subjects
            </h2>
            <p className="text-xs text-[#6e7580]">
              Browse syllabus units or build a focused mock test from approved questions.
            </p>
          </div>
          <Link
            href="/syllabus"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c5c] hover:underline"
          >
            Explore full syllabus
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {curriculum.subjects.map((subject) => (
            <article
              key={subject.id}
              className="lift-on-hover flex flex-col justify-between rounded-2xl border border-[#e4dfd3] bg-white p-6"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md bg-[#f3efe6] px-2.5 py-1 font-code text-xs font-semibold text-[#0f4c5c]">
                    {subject.code}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#6e7580]">{subject.semester}</span>
                    <SampleTag isSample={subject.isSample} />
                  </div>
                </div>
                <h3 className="mt-3 font-editorial text-xl font-semibold text-[#17191c]">
                  {subject.name}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#4f5661]">
                  {subject.description}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e4dfd3] pt-4">
                <span className="font-code text-xs text-[#6e7580]">
                  {subject.unitCount} units · {subject.questionCount} approved questions
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/syllabus?subject=${encodeURIComponent(subject.id)}`}
                    className="rounded-lg border border-[#e4dfd3] px-3 py-1.5 text-xs font-semibold text-[#17191c] hover:bg-[#f3efe6]"
                  >
                    Syllabus
                  </Link>
                  <Link
                    href={`/test/new?subjectId=${encodeURIComponent(subject.id)}`}
                    className="rounded-lg bg-[#0f4c5c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0a3844]"
                  >
                    Create Test
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
              <div className="h-16 animate-pulse rounded-xl bg-[#f3efe6]" />
              <div className="h-56 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
              <div className="grid gap-4 md:grid-cols-2">
                <div className="h-44 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
                <div className="h-44 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
              </div>
            </div>
          }
        >
          <HomeContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
