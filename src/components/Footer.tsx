import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[#e4dfd3] bg-white/70 py-8 text-xs text-[#4f5661]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-editorial text-sm font-semibold text-[#17191c]">
            KUK MBA Prep Studio
          </p>
          <p className="text-[#6e7580]">
            Independent exam preparation workspace for Kurukshetra University MBA curricula.
            Sample sets are clearly labeled and not official university question papers.
          </p>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-5 font-medium">
          <Link href="/" className="hover:text-[#0f4c5c]">
            Dashboard
          </Link>
          <Link href="/syllabus" className="hover:text-[#0f4c5c]">
            Syllabus
          </Link>
          <Link href="/test/new" className="hover:text-[#0f4c5c]">
            Mock Tests
          </Link>
          <Link href="/practice/review" className="hover:text-[#0f4c5c]">
            Study Deck
          </Link>
        </nav>
      </div>
    </footer>
  );
}
