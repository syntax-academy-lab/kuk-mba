import { Suspense } from "react";
import { requireAdminOrRedirect } from "@/lib/auth-guards";
import { getAdminSubjectsAndUnits } from "@/lib/data-service";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AdminNavTabs } from "@/components/AdminNavTabs";
import { AdminSyllabusClient } from "@/components/AdminSyllabusClient";

async function AdminSyllabusLoader() {
  await requireAdminOrRedirect();
  const { subjects, units } = await getAdminSubjectsAndUnits();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#b45309]">
          Admin Curriculum Management
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#17191c]">
          Subjects, Units & Sample Data Controls
        </h1>
      </div>
      <AdminNavTabs />
      <AdminSyllabusClient initialSubjects={subjects} initialUnits={units} />
    </div>
  );
}

export default function AdminSyllabusPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Suspense
          fallback={
            <div className="h-96 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
          }
        >
          <AdminSyllabusLoader />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
