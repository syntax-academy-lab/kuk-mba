"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Search,
} from "lucide-react";
import type { SubjectDTO, SyllabusUnitDTO } from "@/types/domain";
import { SampleTag } from "@/components/ModeBadge";

interface SyllabusExplorerClientProps {
  subjects: SubjectDTO[];
  units: SyllabusUnitDTO[];
  initialSubjectId?: string;
}

export function SyllabusExplorerClient({
  subjects,
  units,
  initialSubjectId,
}: SyllabusExplorerClientProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialSubjectId && subjects.some((s) => s.id === initialSubjectId)
      ? initialSubjectId
      : "all"
  );
  const [query, setQuery] = useState("");
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});

  const visibleSubjects = useMemo(() => {
    return selectedSubjectId === "all"
      ? subjects
      : subjects.filter((s) => s.id === selectedSubjectId);
  }, [subjects, selectedSubjectId]);

  const normalizedQuery = query.trim().toLowerCase();

  const toggleUnit = (unitId: string) => {
    setCollapsedUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
  };

  return (
    <div className="space-y-6">
      {/* Filter Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#e4dfd3] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by subject">
          <button
            type="button"
            role="tab"
            aria-selected={selectedSubjectId === "all"}
            onClick={() => setSelectedSubjectId("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedSubjectId === "all"
                ? "bg-[#0f4c5c] text-white"
                : "bg-[#f3efe6] text-[#4f5661] hover:text-[#17191c]"
            }`}
          >
            All Subjects ({subjects.length})
          </button>
          {subjects.map((subj) => (
            <button
              key={subj.id}
              type="button"
              role="tab"
              aria-selected={selectedSubjectId === subj.id}
              onClick={() => setSelectedSubjectId(subj.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedSubjectId === subj.id
                  ? "bg-[#0f4c5c] text-white"
                  : "bg-[#f3efe6] text-[#4f5661] hover:text-[#17191c]"
              }`}
            >
              {subj.code}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6e7580]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search units or topics..."
            aria-label="Search syllabus units or topics"
            className="w-full rounded-lg border border-[#e4dfd3] bg-[#fbf9f5] py-2 pr-3 pl-9 text-sm text-[#17191c] placeholder:text-[#6e7580]"
          />
        </div>
      </div>

      {/* Subjects & Units List */}
      {visibleSubjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#c8c0b0] bg-white p-10 text-center text-sm text-[#6e7580]">
          No subjects available yet.
        </div>
      ) : (
        <div className="space-y-8">
          {visibleSubjects.map((subject) => {
            const subjectUnits = units
              .filter((u) => u.subjectId === subject.id)
              .filter((u) => {
                if (!normalizedQuery) return true;
                return (
                  u.title.toLowerCase().includes(normalizedQuery) ||
                  u.description.toLowerCase().includes(normalizedQuery) ||
                  u.topics.some(
                    (t) =>
                      t.name.toLowerCase().includes(normalizedQuery) ||
                      (t.summary || "").toLowerCase().includes(normalizedQuery)
                  )
                );
              });

            return (
              <section
                key={subject.id}
                aria-labelledby={`subject-heading-${subject.id}`}
                className="rounded-2xl border border-[#e4dfd3] bg-white p-6"
              >
                <div className="flex flex-col gap-3 border-b border-[#e4dfd3] pb-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#f3efe6] px-2.5 py-0.5 font-code text-xs font-bold text-[#0f4c5c]">
                        {subject.code}
                      </span>
                      <span className="text-xs text-[#6e7580]">{subject.semester}</span>
                      <SampleTag isSample={subject.isSample} />
                    </div>
                    <h2
                      id={`subject-heading-${subject.id}`}
                      className="font-editorial text-2xl font-semibold text-[#17191c]"
                    >
                      {subject.name}
                    </h2>
                    <p className="max-w-3xl text-sm text-[#4f5661]">
                      {subject.description}
                    </p>
                    {subject.authorNote ? (
                      <p className="text-xs italic text-[#6e7580]">
                        {subject.authorNote}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Link
                      href={`/test/new?mode=practice&subjectId=${encodeURIComponent(
                        subject.id
                      )}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#0f4c5c]/30 bg-[#e6f1f4] px-3.5 py-2 text-xs font-semibold text-[#0f4c5c] hover:bg-[#d6e8ee]"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      Practice Subject
                    </Link>
                    <Link
                      href={`/test/new?mode=exam&subjectId=${encodeURIComponent(
                        subject.id
                      )}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#16222f] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0f172a]"
                    >
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Mock Exam
                    </Link>
                  </div>
                </div>

                {subjectUnits.length === 0 ? (
                  <p className="py-6 text-sm text-[#6e7580]">
                    No syllabus units matched “{query}” in this subject.
                  </p>
                ) : (
                  <div className="mt-5 space-y-3">
                    {subjectUnits.map((unit) => {
                      const isCollapsed = Boolean(collapsedUnits[unit.id]);
                      return (
                        <div
                          key={unit.id}
                          className="rounded-xl border border-[#e4dfd3] bg-[#fbf9f5]"
                        >
                          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                            <button
                              type="button"
                              onClick={() => toggleUnit(unit.id)}
                              aria-expanded={!isCollapsed}
                              className="flex flex-1 items-start gap-2.5 text-left"
                            >
                              {isCollapsed ? (
                                <ChevronRight
                                  className="mt-0.5 h-4 w-4 shrink-0 text-[#4f5661]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ChevronDown
                                  className="mt-0.5 h-4 w-4 shrink-0 text-[#4f5661]"
                                  aria-hidden="true"
                                />
                              )}
                              <div>
                                <h3 className="text-sm font-semibold text-[#17191c]">
                                  {unit.title}
                                </h3>
                                <p className="mt-0.5 text-xs text-[#4f5661]">
                                  {unit.description}
                                </p>
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-3 pl-6 sm:pl-0">
                              <span className="font-code text-xs text-[#6e7580]">
                                {unit.questionCount || 0} Qs
                              </span>
                              <Link
                                href={`/test/new?mode=practice&subjectId=${encodeURIComponent(
                                  subject.id
                                )}&unitId=${encodeURIComponent(unit.id)}`}
                                className="rounded-lg border border-[#e4dfd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f4c5c] hover:bg-[#e6f1f4]"
                              >
                                Practice Unit
                              </Link>
                            </div>
                          </div>

                          {!isCollapsed && unit.topics.length > 0 ? (
                            <div className="border-t border-[#e4dfd3] bg-white px-4 py-3 sm:px-6">
                              <ul className="divide-y divide-[#e4dfd3]/70">
                                {unit.topics.map((topic) => (
                                  <li
                                    key={topic.id}
                                    className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                                  >
                                    <div className="space-y-0.5">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-semibold text-[#17191c]">
                                          {topic.name}
                                        </span>
                                        {topic.pageNumbers && topic.pageNumbers.length > 0 ? (
                                          <span className="inline-flex items-center gap-1 rounded bg-[#f3efe6] px-1.5 py-0.5 font-code text-[10px] text-[#4f5661]">
                                            <FileText className="h-2.5 w-2.5" aria-hidden="true" />
                                            pp. {topic.pageNumbers.join(", ")}
                                          </span>
                                        ) : null}
                                      </div>
                                      {topic.summary ? (
                                        <p className="text-xs text-[#6e7580]">
                                          {topic.summary}
                                        </p>
                                      ) : null}
                                    </div>
                                    <Link
                                      href={`/test/new?mode=practice&subjectId=${encodeURIComponent(
                                        subject.id
                                      )}&unitId=${encodeURIComponent(
                                        unit.id
                                      )}&topicId=${encodeURIComponent(topic.id)}`}
                                      className="shrink-0 text-xs font-semibold text-[#0f4c5c] hover:underline"
                                    >
                                      Drill topic →
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
