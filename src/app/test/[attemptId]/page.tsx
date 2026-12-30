import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/auth-guards";
import {
  buildSampleDemoAttempt,
  getStudentAttemptForRunner,
} from "@/lib/data-service";
import { QuestionRunnerClient } from "@/components/QuestionRunnerClient";
import type { DifficultyLevel } from "@/types/domain";

interface TestSessionPageProps {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<{
    mode?: string;
    count?: string;
    subjectId?: string;
    unitId?: string;
    topicId?: string;
    difficulty?: string;
    types?: string;
    timed?: string;
    duration?: string;
  }>;
}

async function TestSessionLoader({ params, searchParams }: TestSessionPageProps) {
  const [{ attemptId }, query, user] = await Promise.all([
    params,
    searchParams,
    getOptionalUser(),
  ]);

  if (attemptId === "sample") {
    const mode = query.mode === "exam" ? "exam" : "practice";
    const count = Math.max(1, Math.min(30, Number(query.count) || 5));
    const types = (query.types || "mcq,true_false")
      .split(",")
      .filter((t) => t === "mcq" || t === "true_false") as Array<
      "mcq" | "true_false"
    >;

    const { attempt, answerKeyQuestions } = await buildSampleDemoAttempt(
      {
        subjectId: query.subjectId || undefined,
        unitId: query.unitId || undefined,
        topicId: query.topicId || undefined,
        sourceFilter: "all",
        difficulty: (query.difficulty || "all") as "all" | DifficultyLevel,
        questionTypes: types.length > 0 ? types : ["mcq", "true_false"],
        questionCount: count,
        timed: mode === "exam" || query.timed === "1",
        durationSeconds: query.duration ? Number(query.duration) : undefined,
      },
      mode
    );

    return (
      <QuestionRunnerClient
        initialAttempt={attempt}
        initialRevealedPracticeKeys={{}}
        initialBookmarkedIds={[]}
        isSignedIn={Boolean(user)}
        sampleAnswerKeyQuestions={answerKeyQuestions}
      />
    );
  }

  if (!user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/test/${attemptId}`)}`);
  }

  const loaded = await getStudentAttemptForRunner({
    attemptId,
    studentId: user.id,
  });

  if (!loaded) {
    notFound();
  }

  if (loaded.attempt.status === "submitted") {
    redirect(`/results/${attemptId}`);
  }

  return (
    <QuestionRunnerClient
      initialAttempt={loaded.attempt}
      initialRevealedPracticeKeys={loaded.revealedPracticeKeys}
      initialBookmarkedIds={loaded.bookmarkedIds}
      isSignedIn={true}
    />
  );
}

export default function TestSessionPage(props: TestSessionPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#fbf9f5]">
          <div className="h-16 bg-[#16222f]" />
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            <div className="h-96 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
          </div>
        </div>
      }
    >
      <TestSessionLoader
        params={props.params}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
