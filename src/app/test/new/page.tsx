import { Suspense } from "react";
import { getOptionalUser } from "@/lib/auth-guards";
import {
  getPublishedSubjectsWithUnits,
  getStudentBookmarkedQuestionIds,
  getStudentIncorrectQuestionIds,
} from "@/lib/data-service";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SampleNoticeBanner } from "@/components/SampleNoticeBanner";
import { TestBuilderClient } from "@/components/TestBuilderClient";

interface NewTestPageProps {
  searchParams: Promise<{
    mode?: string;
    subjectId?: string;
    unitId?: string;
    topicId?: string;
    source?: string;
  }>;
}

async function NewTestContent({ searchParams }: NewTestPageProps) {
  const [user, curriculum, params] = await Promise.all([
    getOptionalUser(),
    getPublishedSubjectsWithUnits(),
    searchParams,
  ]);

  let studentStats: { bookmarkedCount: number; incorrectCount: number } | null =
    null;
  if (user) {
    const [bIds, iIds] = await Promise.all([
      getStudentBookmarkedQuestionIds(user.id),
      getStudentIncorrectQuestionIds(user.id),
    ]);
    studentStats = {
      bookmarkedCount: bIds.length,
      incorrectCount: iIds.length,
    };
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0f4c5c]">
          Mock Test & Practice Builder
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#17191c]">
          Configure Your Study Session
        </h1>
        <p className="text-sm text-[#4f5661]">
          Choose subjects, syllabus units, difficulty, question formats, and whether to
          learn interactively in Practice Mode or simulate exam conditions.
        </p>
      </div>

      <SampleNoticeBanner
        variant="compact"
        hasSampleContent={curriculum.hasSampleContent}
        allVerified={!curriculum.hasSampleContent}
      />

      <TestBuilderClient
        subjects={curriculum.subjects}
        units={curriculum.units}
        isSignedIn={Boolean(user)}
        studentStats={studentStats}
        initialParams={params}
      />
    </div>
  );
}

export default function NewTestPage(props: NewTestPageProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-6">
              <div className="h-24 animate-pulse rounded-xl bg-[#f3efe6]" />
              <div className="h-96 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
            </div>
          }
        >
          <NewTestContent searchParams={props.searchParams} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
