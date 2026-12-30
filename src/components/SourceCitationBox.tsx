import { FileText } from "lucide-react";
import type { SourceReference } from "@/types/domain";

export function SourceCitationBox({ sourceRef }: { sourceRef: SourceReference }) {
  return (
    <div className="mt-4 rounded-lg border border-[#e4dfd3] bg-[#f3efe6]/70 p-3.5 text-xs">
      <div className="flex flex-wrap items-center gap-2 font-semibold text-[#17191c]">
        <FileText className="h-3.5 w-3.5 text-[#0f4c5c]" aria-hidden="true" />
        <span>Source Citation:</span>
        <span className="font-code text-[#0f4c5c]">{sourceRef.documentName}</span>
        <span
          aria-hidden="true"
          className="text-[#c8c0b0]"
        >
          •
        </span>
        <span className="rounded bg-white px-2 py-0.5 font-code text-[11px] font-semibold text-[#17191c] ring-1 ring-[#e4dfd3]">
          {sourceRef.pageLabel || (sourceRef.pageNumber ? `Page ${sourceRef.pageNumber}` : "Reference")}
        </span>
      </div>
      {sourceRef.excerpt ? (
        <blockquote className="mt-2 border-l-2 border-[#0f4c5c]/40 pl-3 italic leading-relaxed text-[#4f5661]">
          “{sourceRef.excerpt}”
        </blockquote>
      ) : null}
    </div>
  );
}
