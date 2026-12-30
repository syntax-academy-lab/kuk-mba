import { Suspense } from "react";
import { getPublishedSubjectsWithUnits } from "@/lib/data-service";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SampleNoticeBanner } from "@/components/SampleNoticeBanner";
import { SyllabusExplorerClient } from "@/components/SyllabusExplorerClient";

interface SyllabusPageProps {
  searchParams: Promise<{ subject?: string }>;
}

async function SyllabusContent({ searchParams }: SyllabusPageProps) {
  const [curriculum, params] = await Promise.all([
    getPublishedSubjectsWithUnits(),
    searchParams,
  ]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0f4c5c]">
          Syllabus & Curriculum Browser
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#17191c]">
          Subjects, Units & Source Topics
        </h1>
        <p className="max-w-2xl text-sm text-[#4f5661]">
          Browse structured Kurukshetra University MBA modules extracted from source
          textbooks and presentations, complete with page/slide references and question
          counts.
        </p>
      </div>

      <SampleNoticeBanner
        hasSampleContent={curriculum.hasSampleContent}
        allVerified={!curriculum.hasSampleContent}
      />

      <SyllabusExplorerClient
        subjects={curriculum.subjects}
        units={curriculum.units}
        initialSubjectId={params.subject}
      />
    </div>
  );
}

export default function SyllabusPage(props: SyllabusPageProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
              <div className="h-24 animate-pulse rounded-xl bg-[#f3efe6]" />
              <div className="h-96 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
            </div>
          }
        >
          <SyllabusContent searchParams={props.searchParams} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
