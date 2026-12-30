import JSZip from "jszip";
import type {
  DifficultyLevel,
  DocumentProcessingStatus,
  ExtractedPageSummary,
  QuestionOption,
  ReviewStatus,
} from "@/types/domain";

export interface ExtractionResult {
  pageCount: number;
  extractablePages: number;
  processingStatus: DocumentProcessingStatus;
  processingNotes: string[];
  pages: ExtractedPageSummary[];
  extractedUnits: Array<{
    unitNumber: number;
    title: string;
    topics: string[];
    pageNumbers: number[];
  }>;
}

export interface CandidateGeneratedQuestion {
  unitNumber: number;
  topicName: string;
  type: "mcq" | "true_false";
  difficulty: DifficultyLevel;
  stem: string;
  options: QuestionOption[];
  correctOptionId: string;
  explanation: string;
  pageNumber: number;
  pageLabel: string;
  excerpt: string;
  reviewStatus: ReviewStatus;
  reviewReason: string;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );
}

function extractHeadingsFromText(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const headings: string[] = [];
  for (const line of lines) {
    if (line.length > 110) continue;
    if (
      /^(module|unit|chapter|part|section)\s*[ivxlcdm0-9]+/i.test(line) ||
      /^\d{1,2}\.\s+[A-Z]/.test(line) ||
      (/^[A-Z][A-Za-z0-9\s,&–\-:/()]{4,70}$/.test(line) &&
        !line.endsWith(".") &&
        !line.startsWith("•"))
    ) {
      headings.push(line);
    }
    if (headings.length >= 4) break;
  }
  return headings;
}

export async function extractPdfPages(buffer: Buffer): Promise<{
  pages: ExtractedPageSummary[];
  notes: string[];
}> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const rawPages = Array.isArray(result.pages) ? result.pages : [];
    const pages: ExtractedPageSummary[] = rawPages.map((p) => {
      const cleaned = (p.text || "")
        .replace(/\u000b/g, " ")
        .replace(/[ \t]+\n/g, "\n")
        .trim();
      const charCount = cleaned.replace(/\s+/g, "").length;
      const needsReview = charCount < 40;
      return {
        pageNumber: p.num,
        charCount,
        needsReview,
        headings: extractHeadingsFromText(cleaned),
        preview: cleaned.slice(0, 220),
        text: cleaned,
      };
    });

    const notes: string[] = [];
    const extractable = pages.filter((p) => !p.needsReview).length;
    if (pages.length === 0) {
      notes.push("PDF returned zero pages during parsing.");
    } else if (extractable === 0) {
      notes.push(
        `No selectable text layer detected across ${pages.length} page(s). This appears to be a scanned or rasterized-image PDF; admin review or a text-layer PDF is required.`
      );
    } else if (extractable < pages.length) {
      notes.push(
        `Extracted selectable text on ${extractable} of ${pages.length} pages; ${pages.length - extractable} page(s) have low/no text and are flagged for review.`
      );
    } else {
      notes.push(`Successfully extracted selectable text from all ${pages.length} pages.`);
    }

    return { pages, notes };
  } finally {
    await parser.destroy();
  }
}

export async function extractPptxSlides(buffer: Buffer): Promise<{
  pages: ExtractedPageSummary[];
  notes: string[];
}> {
  const zip = await JSZip.loadAsync(buffer);
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
      const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
      return numA - numB;
    });

  const pages: ExtractedPageSummary[] = [];
  for (let idx = 0; idx < slideFiles.length; idx++) {
    const file = zip.file(slideFiles[idx]);
    if (!file) continue;
    const xml = await file.async("string");
    const paragraphs = xml.split(/<\/a:p>/i);
    const lines: string[] = [];
    for (const para of paragraphs) {
      const matches = [...para.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)];
      if (matches.length > 0) {
        const line = decodeXmlEntities(matches.map((m) => m[1]).join(""))
          .replace(/\u000b/g, " ")
          .trim();
        if (line) lines.push(line);
      }
    }
    const text = lines.join("\n").trim();
    const charCount = text.replace(/\s+/g, "").length;
    pages.push({
      pageNumber: idx + 1,
      charCount,
      needsReview: charCount < 25,
      headings: extractHeadingsFromText(text),
      preview: text.slice(0, 220),
      text,
    });
  }

  const extractable = pages.filter((p) => !p.needsReview).length;
  const notes =
    pages.length === 0
      ? ["PPTX archive contained no readable slides."]
      : [
          `Extracted slide text from ${extractable} of ${pages.length} slide(s).`,
        ];

  return { pages, notes };
}

function romanToNumber(roman: string): number {
  const map: Record<string, number> = { I: 1, V: 5, X: 10, L: 50 };
  let total = 0;
  const upper = roman.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    const cur = map[upper[i]] || 0;
    const next = map[upper[i + 1]] || 0;
    total += cur < next ? -cur : cur;
  }
  return total || 1;
}

export function extractCandidateUnitsAndTopics(
  pages: ExtractedPageSummary[],
  fallbackTitle: string
): ExtractionResult["extractedUnits"] {
  const unitMap = new Map<
    number,
    { unitNumber: number; title: string; topics: Set<string>; pageNumbers: Set<number> }
  >();

  let currentUnit = 1;

  for (const page of pages) {
    if (page.needsReview || !page.text) continue;
    const lines = page.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      const modMatch = line.match(
        /^(?:module|unit|chapter)\s*[-:]?\s*([ivxlcdm]+|\d+)\s*(?:[|:•\-–—]\s*(.+))?$/i
      );
      if (modMatch) {
        const rawNum = modMatch[1];
        const parsedNum = /^\d+$/.test(rawNum)
          ? parseInt(rawNum, 10)
          : romanToNumber(rawNum);
        if (parsedNum >= 1 && parsedNum <= 25) {
          currentUnit = parsedNum;
          const cleanTitle = (modMatch[2] || line).replace(/\s+/g, " ").trim();
          const existing = unitMap.get(currentUnit);
          if (!existing) {
            unitMap.set(currentUnit, {
              unitNumber: currentUnit,
              title: cleanTitle.slice(0, 90),
              topics: new Set(),
              pageNumbers: new Set([page.pageNumber]),
            });
          } else {
            existing.pageNumbers.add(page.pageNumber);
          }
        }
        continue;
      }

      const numberedSec = line.match(/^(\d{1,2})\.\s+([A-Z][A-Za-z0-9\s,&–\-/()]{4,75})$/);
      if (numberedSec) {
        const topicName = numberedSec[2].trim();
        if (!unitMap.has(currentUnit)) {
          unitMap.set(currentUnit, {
            unitNumber: currentUnit,
            title: `Unit ${currentUnit}: ${fallbackTitle}`.slice(0, 85),
            topics: new Set(),
            pageNumbers: new Set([page.pageNumber]),
          });
        }
        const unit = unitMap.get(currentUnit)!;
        unit.topics.add(topicName);
        unit.pageNumbers.add(page.pageNumber);
        continue;
      }

      const bulletDef = line.match(/^[•\-*]\s*([A-Z][A-Za-z0-9\s/()&-]{3,55}):\s+.{15,}/);
      if (bulletDef) {
        if (!unitMap.has(currentUnit)) {
          unitMap.set(currentUnit, {
            unitNumber: currentUnit,
            title: `Unit ${currentUnit}: ${fallbackTitle}`.slice(0, 85),
            topics: new Set(),
            pageNumbers: new Set([page.pageNumber]),
          });
        }
        const unit = unitMap.get(currentUnit)!;
        if (unit.topics.size < 8) {
          unit.topics.add(bulletDef[1].trim());
        }
        unit.pageNumbers.add(page.pageNumber);
      }
    }
  }

  if (unitMap.size === 0 && pages.some((p) => !p.needsReview)) {
    const firstHeadings = pages
      .flatMap((p) => p.headings)
      .filter((h) => h.length > 4 && h.length < 70)
      .slice(0, 5);
    unitMap.set(1, {
      unitNumber: 1,
      title: `Unit 1: ${fallbackTitle}`,
      topics: new Set(firstHeadings.length > 0 ? firstHeadings : [fallbackTitle]),
      pageNumbers: new Set(
        pages.filter((p) => !p.needsReview).map((p) => p.pageNumber)
      ),
    });
  }

  return Array.from(unitMap.values())
    .sort((a, b) => a.unitNumber - b.unitNumber)
    .map((u) => ({
      unitNumber: u.unitNumber,
      title: u.title,
      topics: Array.from(u.topics).slice(0, 10),
      pageNumbers: Array.from(u.pageNumbers).sort((a, b) => a - b),
    }));
}

interface ExtractedTermDefinition {
  term: string;
  definition: string;
  pageNumber: number;
  unitNumber: number;
  topicName: string;
  excerpt: string;
}

/**
 * Generates candidate draft / needs_review questions strictly grounded in extracted pages.
 * NEVER fabricates facts, numbers, or answer keys outside the provided document pages.
 */
export function generateGroundedQuestionsFromPages(params: {
  pages: ExtractedPageSummary[];
  extractedUnits: ExtractionResult["extractedUnits"];
  isPresentation?: boolean;
  maxQuestions?: number;
}): CandidateGeneratedQuestion[] {
  const { pages, extractedUnits, isPresentation = false, maxQuestions = 14 } = params;
  const labelPrefix = isPresentation ? "Slide" : "Page";

  const findUnitForPage = (pageNum: number) => {
    const match = extractedUnits.find((u) => u.pageNumbers.includes(pageNum));
    return (
      match ||
      extractedUnits[0] || {
        unitNumber: 1,
        title: "Extracted Material",
        topics: ["Core Concepts"],
        pageNumbers: [pageNum],
      }
    );
  };

  const definitions: ExtractedTermDefinition[] = [];
  const statementCandidates: Array<{
    sentence: string;
    pageNumber: number;
    unitNumber: number;
    topicName: string;
    ambiguous: boolean;
  }> = [];

  for (const page of pages) {
    if (page.needsReview || !page.text) continue;
    const unit = findUnitForPage(page.pageNumber);
    const topicName =
      page.headings[0] || unit.topics[0] || unit.title || "Course Concept";

    // Merge wrapped lines carefully around bullet points
    const rawLines = page.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const joinedItems: string[] = [];
    for (const line of rawLines) {
      if (/^[•\-*]|^\d+[.)]\s/.test(line) || line.includes(":")) {
        joinedItems.push(line);
      } else if (
        joinedItems.length > 0 &&
        !/[.!?]$/.test(joinedItems[joinedItems.length - 1])
      ) {
        joinedItems[joinedItems.length - 1] += " " + line;
      } else {
        joinedItems.push(line);
      }
    }

    for (const item of joinedItems) {
      const clean = item.replace(/^[•\-*\s]+/, "").trim();
      if (clean.length < 30 || clean.length > 260) continue;
      if (/^(page|slide|course author|vetter|contents|thank you)/i.test(clean)) {
        continue;
      }

      const defMatch = clean.match(/^([A-Za-z][A-Za-z0-9\s/()&'-]{3,52}):\s+(.{22,180})$/);
      if (defMatch) {
        const term = defMatch[1].trim();
        const defBody = defMatch[2].replace(/\s+/g, " ").trim();
        if (
          !/^(note|example|real-life example|source|pages|coverage|key takeaways)$/i.test(
            term
          ) &&
          defBody.length >= 22
        ) {
          definitions.push({
            term,
            definition: defBody,
            pageNumber: page.pageNumber,
            unitNumber: unit.unitNumber,
            topicName: topicName.slice(0, 80),
            excerpt: clean,
          });
        }
        continue;
      }

      // Declarative factual sentences suitable for grounded True/False verification
      if (
        clean.length >= 45 &&
        clean.length <= 185 &&
        /[a-z]{3,}/.test(clean) &&
        !clean.endsWith("?")
      ) {
        const ambiguous = /^(this|these|they|it|such)\b/i.test(clean);
        statementCandidates.push({
          sentence: clean.endsWith(".") ? clean : `${clean}.`,
          pageNumber: page.pageNumber,
          unitNumber: unit.unitNumber,
          topicName: topicName.slice(0, 80),
          ambiguous,
        });
      }
    }
  }

  const candidates: CandidateGeneratedQuestion[] = [];
  const usedStems = new Set<string>();

  // 1. Build grounded MCQs using ONLY definitions from the SAME document as distractors
  if (definitions.length >= 4) {
    for (let i = 0; i < definitions.length && candidates.length < maxQuestions; i++) {
      const target = definitions[i];
      const distractors = definitions
        .filter((d, idx) => idx !== i && d.term.toLowerCase() !== target.term.toLowerCase())
        .slice(0, 3);
      if (distractors.length < 3) continue;

      const trimmedDef = target.definition.replace(/\.$/, "");
      const stem = `Based on ${labelPrefix} ${target.pageNumber}, which concept is defined as: "${trimmedDef}"?`;
      if (usedStems.has(stem)) continue;
      usedStems.add(stem);

      // Deterministic placement rotation based on index
      const pool = [
        { term: target.term, isCorrect: true },
        ...distractors.map((d) => ({ term: d.term, isCorrect: false })),
      ];
      const shift = i % 4;
      const rotated = [...pool.slice(shift), ...pool.slice(0, shift)];
      const labels = ["A", "B", "C", "D"];
      let correctOptionId = "a";
      const options: QuestionOption[] = rotated.map((entry, optIdx) => {
        const id = labels[optIdx].toLowerCase();
        if (entry.isCorrect) correctOptionId = id;
        return { id, label: labels[optIdx], text: entry.term };
      });

      candidates.push({
        unitNumber: target.unitNumber,
        topicName: target.topicName,
        type: "mcq",
        difficulty: "medium",
        stem,
        options,
        correctOptionId,
        explanation: `Verbatim source material on ${labelPrefix} ${target.pageNumber} states — ${target.excerpt}`,
        pageNumber: target.pageNumber,
        pageLabel: `${labelPrefix} ${target.pageNumber}`,
        excerpt: target.excerpt,
        reviewStatus: "draft",
        reviewReason:
          "Auto-extracted from uploaded source text with sibling-term distractors. Admin review required before publishing.",
      });
    }
  }

  // 2. Build grounded True/False items strictly from verbatim factual statements
  for (const stmt of statementCandidates) {
    if (candidates.length >= maxQuestions) break;
    if (usedStems.has(stmt.sentence)) continue;
    usedStems.add(stmt.sentence);

    candidates.push({
      unitNumber: stmt.unitNumber,
      topicName: stmt.topicName,
      type: "true_false",
      difficulty: "easy",
      stem: stmt.sentence,
      options: [
        { id: "true", label: "True", text: "True" },
        { id: "false", label: "False", text: "False" },
      ],
      correctOptionId: "true",
      explanation: `Directly verified on ${labelPrefix} ${stmt.pageNumber}: "${stmt.sentence}"`,
      pageNumber: stmt.pageNumber,
      pageLabel: `${labelPrefix} ${stmt.pageNumber}`,
      excerpt: stmt.sentence,
      reviewStatus: stmt.ambiguous ? "needs_review" : "draft",
      reviewReason: stmt.ambiguous
        ? "Statement starts with an ambiguous pronoun ('this/these/it'); clarify subject context during admin review."
        : "Verbatim factual statement extracted for verification; consider editing or pairing with counter-statements before publishing.",
    });
  }

  return candidates;
}

export async function analyzeUploadedDocument(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  subjectTitle: string;
}): Promise<ExtractionResult> {
  const lower = params.filename.toLowerCase();
  const isPdf = lower.endsWith(".pdf") || params.mimeType === "application/pdf";
  const isPptx =
    lower.endsWith(".pptx") ||
    params.mimeType.includes("presentationml");

  if (!isPdf && !isPptx) {
    return {
      pageCount: 0,
      extractablePages: 0,
      processingStatus: "failed",
      processingNotes: [
        "Unsupported file format. Upload a PDF document (or PPTX study deck).",
      ],
      pages: [],
      extractedUnits: [],
    };
  }

  const { pages, notes } = isPdf
    ? await extractPdfPages(params.buffer)
    : await extractPptxSlides(params.buffer);

  const extractablePages = pages.filter((p) => !p.needsReview).length;
  const extractedUnits = extractCandidateUnitsAndTopics(
    pages,
    params.subjectTitle
  );

  let processingStatus: DocumentProcessingStatus = "ready";
  if (pages.length === 0) {
    processingStatus = "failed";
  } else if (extractablePages === 0 || extractablePages < pages.length * 0.5) {
    processingStatus = "needs_review";
  }

  return {
    pageCount: pages.length,
    extractablePages,
    processingStatus,
    processingNotes: notes,
    pages,
    extractedUnits,
  };
}
