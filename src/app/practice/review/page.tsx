import { Suspense } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { getOptionalUser } from "@/lib/auth-guards";
import { getStudentStudyDeck } from "@/lib/data-service";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StudyDeckClient } from "@/components/StudyDeckClient";

interface ReviewDeckPageProps {
  searchParams: Promise<{ tab?: string }>;
}

async function ReviewDeckLoader({ searchParams }: ReviewDeckPageProps) {
  const [user, params] = await Promise.all([getOptionalUser(), searchParams]);

  if (!user) {
    return (
      <div className="rounded-2xl border border-[#e4dfd3] bg-white p-8 text-center sm:p-10">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e6f1f4] text-[#0f4c5c]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-editorial text-2xl font-semibold text-[#17191c]">
          Sign in to access your Personal Study Deck
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#4f5661]">
          Your bookmarked questions, incorrect answers, and revision progress are kept
          strictly private to your Google account.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/signin?callbackUrl=/practice/review"
            className="rounded-xl bg-[#0f4c5c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a3844]"
          >
            Sign in with Google
          </Link>
          <Link
            href="/test/sample?mode=practice&count=5"
            className="rounded-xl border border-[#e4dfd3] px-5 py-2.5 text-sm font-semibold text-[#17191c] hover:bg-[#f3efe6]"
          >
            Try Sample Practice
          </Link>
        </div>
      </div>
    );
  }

  const deck = await getStudentStudyDeck(user.id);

  return (
    <StudyDeckClient
      initialBookmarked={deck.bookmarkedQuestions}
      initialIncorrect={deck.incorrectQuestions}
      initialTab={params.tab}
    />
  );
}

export default function PracticeReviewPage(props: ReviewDeckPageProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0f4c5c]">
            Private Revision Workspace
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#17191c]">
            Bookmarks & Incorrect Questions
          </h1>
          <p className="text-sm text-[#4f5661]">
            Review saved questions and revisit past mistakes with exact page citations
            from your MBA study materials.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="h-64 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
          }
        >
          <ReviewDeckLoader searchParams={props.searchParams} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
