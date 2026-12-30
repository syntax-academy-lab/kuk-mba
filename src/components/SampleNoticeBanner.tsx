import { AlertCircle, CheckCircle2 } from "lucide-react";

interface SampleNoticeBannerProps {
  variant?: "banner" | "compact";
  hasSampleContent?: boolean;
  allVerified?: boolean;
}

export function SampleNoticeBanner({
  variant = "banner",
  hasSampleContent = true,
  allVerified = false,
}: SampleNoticeBannerProps) {
  if (allVerified && !hasSampleContent) {
    return (
      <div
        role="status"
        className="flex items-center gap-2.5 rounded-lg border border-[#bbf7d0] bg-[#ecfdf5] px-3.5 py-2 text-xs font-medium text-[#15803d]"
      >
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Verified Course Content · Sourced from admin-approved syllabus and PDF textbooks.
        </span>
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div
        role="note"
        className="inline-flex items-center gap-2 rounded-md border border-[#f59e0b]/40 bg-[#fef3c7]/70 px-3 py-1.5 text-xs font-medium text-[#92400e]"
      >
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Sample demonstration data · Not official Kurukshetra University exam material
        </span>
      </div>
    );
  }

  return (
    <div
      role="note"
      className="rounded-xl border border-[#f59e0b]/45 bg-[#fffbeb] px-4 py-3 text-sm text-[#78350f]"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]"
          aria-hidden="true"
        />
        <div className="space-y-0.5">
          <p className="font-semibold text-[#92400e]">
            Sample Demonstration Bank (Not Official Kurukshetra University Material)
          </p>
          <p className="text-xs leading-relaxed text-[#78350f]/90">
            Pre-loaded subjects and questions demonstrate the exam prep workflow using the
            uploaded MBA study decks and cite exact slides/pages. Administrators can upload
            official PDF textbooks and syllabi to review, verify, and replace sample items.
          </p>
        </div>
      </div>
    </div>
  );
}
