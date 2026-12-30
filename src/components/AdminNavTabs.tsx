"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, FileUp, LayoutGrid, ListChecks } from "lucide-react";

const TABS = [
  { href: "/admin", label: "Overview", icon: LayoutGrid, exact: true },
  {
    href: "/admin/documents",
    label: "PDF & Source Uploads",
    icon: FileUp,
    exact: false,
  },
  {
    href: "/admin/syllabus",
    label: "Subjects & Syllabus",
    icon: BookOpen,
    exact: false,
  },
  {
    href: "/admin/questions",
    label: "Question Review Queue",
    icon: ListChecks,
    exact: false,
  },
];

export function AdminNavTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin section navigation"
      className="flex flex-wrap gap-2 border-b border-[#e4dfd3] pb-4"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.exact
          ? pathname === tab.href
          : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              active
                ? "bg-[#16222f] text-white"
                : "border border-[#e4dfd3] bg-white text-[#4f5661] hover:bg-[#f3efe6]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
