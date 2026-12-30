import { Suspense } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileEdit,
  FileUp,
  ListChecks,
} from "lucide-react";
import { requireAdminOrRedirect } from "@/lib/auth-guards";
import { getAdminOverviewStats } from "@/lib/data-service";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AdminNavTabs } from "@/components/AdminNavTabs";

async function AdminOverviewLoader() {
  const user = await requireAdminOrRedirect();
  const stats = await getAdminOverviewStats();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#b45309]">
            Administrator Workspace · Signed in as {user.email}
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#17191c]">
            Content & Verification Control Center
          </h1>
        </div>
        <Link
          href="/admin/documents"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0f4c5c] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0a3844]"
        >
          <FileUp className="h-4 w-4" aria-hidden="true" />
          Upload PDF Material
        </Link>
      </div>

      <AdminNavTabs />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/questions?status=needs_review"
          className="rounded-xl border border-[#fde68a] bg-[#fffbeb] p-5 transition-colors hover:border-[#b45309]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#92400e]">
            <span>Needs Review</span>
            <AlertTriangle className="h-4 w-4 text-[#b45309]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-code text-3xl font-bold text-[#92400e]">
            {stats.needsReviewQ}
          </p>
          <p className="mt-1 text-xs text-[#78350f]">
            Flagged unclear/image PDF items
          </p>
        </Link>

        <Link
          href="/admin/questions?status=draft"
          className="rounded-xl border border-[#e4dfd3] bg-white p-5 transition-colors hover:border-[#0f4c5c]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#4f5661]">
            <span>Draft Questions</span>
            <FileEdit className="h-4 w-4 text-[#475569]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-code text-3xl font-bold text-[#17191c]">
            {stats.draftQ}
          </p>
          <p className="mt-1 text-xs text-[#6e7580]">
            Awaiting admin verification
          </p>
        </Link>

        <Link
          href="/admin/questions?status=approved"
          className="rounded-xl border border-[#bbf7d0] bg-[#ecfdf5] p-5 transition-colors hover:border-[#15803d]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#15803d]">
            <span>Approved & Live</span>
            <CheckCircle2 className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-code text-3xl font-bold text-[#15803d]">
            {stats.approvedQ}
          </p>
          <p className="mt-1 text-xs text-[#15803d]">
            Published to student mock exams
          </p>
        </Link>

        <Link
          href="/admin/documents"
          className="rounded-xl border border-[#e4dfd3] bg-white p-5 transition-colors hover:border-[#0f4c5c]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#4f5661]">
            <span>Source Documents</span>
            <FileUp className="h-4 w-4 text-[#0f4c5c]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-code text-3xl font-bold text-[#17191c]">
            {stats.totalDocs}
          </p>
          <p className="mt-1 text-xs text-[#6e7580]">
            {stats.needsReviewDocs} flagged for review · {stats.totalSubjects} subjects
          </p>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[#e4dfd3] bg-white p-6">
          <FileUp className="h-5 w-5 text-[#0f4c5c]" aria-hidden="true" />
          <h2 className="mt-3 font-editorial text-xl font-semibold text-[#17191c]">
            1. Upload Textbooks & Syllabi
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#4f5661]">
            Original PDFs are stored privately in MongoDB GridFS. Selectable text is
            extracted page-by-page while scanned/image-only pages are flagged honestly.
          </p>
          <Link
            href="/admin/documents"
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c5c] hover:underline"
          >
            Open Upload Pipeline
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="rounded-2xl border border-[#e4dfd3] bg-white p-6">
          <BookOpen className="h-5 w-5 text-[#0f4c5c]" aria-hidden="true" />
          <h2 className="mt-3 font-editorial text-xl font-semibold text-[#17191c]">
            2. Organize Syllabus Units
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#4f5661]">
            Review extracted subjects, units, and topics, edit titles, or archive sample
            demonstration data once official university PDFs are ready.
          </p>
          <Link
            href="/admin/syllabus"
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c5c] hover:underline"
          >
            Manage Subjects & Units
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="rounded-2xl border border-[#e4dfd3] bg-white p-6">
          <ListChecks className="h-5 w-5 text-[#0f4c5c]" aria-hidden="true" />
          <h2 className="mt-3 font-editorial text-xl font-semibold text-[#17191c]">
            3. Verify Question Citations
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#4f5661]">
            Inspect generated draft and flagged questions side-by-side with exact document
            page excerpts before approving them for students.
          </p>
          <Link
            href="/admin/questions"
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c5c] hover:underline"
          >
            Open Review Queue
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Suspense
          fallback={
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-xl bg-[#f3efe6]" />
              <div className="h-64 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
            </div>
          }
        >
          <AdminOverviewLoader />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
