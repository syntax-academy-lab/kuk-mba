import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/auth-guards";
import { getStudentAttemptResult } from "@/lib/data-service";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ResultsViewClient } from "@/components/ResultsViewClient";

interface ResultsPageProps {
  params: Promise<{ attemptId: string }>;
}

async function ResultsLoader({ params }: ResultsPageProps) {
  const [{ attemptId }, user] = await Promise.all([params, getOptionalUser()]);

  if (attemptId === "sample") {
    return (
      <ResultsViewClient
        initialResult={null}
        isSampleResult={true}
        isSignedIn={Boolean(user)}
      />
    );
  }

  if (!user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/results/${attemptId}`)}`);
  }

  const result = await getStudentAttemptResult({
    attemptId,
    studentId: user.id,
  });

  if (!result) {
    notFound();
  }

  return (
    <ResultsViewClient
      initialResult={result}
      isSampleResult={false}
      isSignedIn={true}
    />
  );
}

export default function ResultsPage(props: ResultsPageProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <Suspense
          fallback={
            <div className="space-y-6">
              <div className="h-44 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
              <div className="h-72 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
            </div>
          }
        >
          <ResultsLoader params={props.params} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
