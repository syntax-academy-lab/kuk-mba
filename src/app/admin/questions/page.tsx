import { Suspense } from "react";
import { requireAdminOrRedirect } from "@/lib/auth-guards";
import {
  getAdminQuestions,
  getAdminSubjectsAndUnits,
} from "@/lib/data-service";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AdminNavTabs } from "@/components/AdminNavTabs";
import { AdminQuestionsClient } from "@/components/AdminQuestionsClient";

interface AdminQuestionsPageProps {
  searchParams: Promise<{ status?: string }>;
}

async function AdminQuestionsLoader({ searchParams }: AdminQuestionsPageProps) {
  await requireAdminOrRedirect();
  const [params, questions, { subjects, units }] = await Promise.all([
    searchParams,
    getAdminQuestions({}),
    getAdminSubjectsAndUnits(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#b45309]">
          Admin Question Verification
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#17191c]">
          Question Bank & Source Citations
        </h1>
      </div>
      <AdminNavTabs />
      <AdminQuestionsClient
        initialQuestions={questions}
        subjects={subjects}
        units={units}
        initialStatusFilter={params.status}
      />
    </div>
  );
}

export default function AdminQuestionsPage(props: AdminQuestionsPageProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Suspense
          fallback={
            <div className="h-96 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
          }
        >
          <AdminQuestionsLoader searchParams={props.searchParams} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
