import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { requireApiAdmin } from "@/lib/auth-guards";
import { getDb, getGridFsBucket } from "@/lib/db/mongodb";
import {
  analyzeUploadedDocument,
  generateGroundedQuestionsFromPages,
} from "@/lib/documents/extractor";
import type { DocumentKind } from "@/types/domain";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a PDF or PPTX file." },
        { status: 400 }
      );
    }

    const maxMb = Number(process.env.MAX_UPLOAD_MB) || 25;
    if (file.size === 0) {
      return NextResponse.json(
        { error: "Uploaded file is empty." },
        { status: 400 }
      );
    }
    if (file.size > maxMb * 1024 * 1024) {
      return NextResponse.json(
        { error: `File exceeds maximum allowed size (${maxMb} MB).` },
        { status: 400 }
      );
    }

    const filename = file.name || "uploaded-material.pdf";
    const lower = filename.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".pptx")) {
      return NextResponse.json(
        { error: "Unsupported format. Upload a .pdf textbook/syllabus or .pptx deck." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const subjectsCol = db.collection("subjects");
    const unitsCol = db.collection("syllabus_units");
    const docsCol = db.collection("source_documents");
    const questionsCol = db.collection("questions");

    let subjectIdStr = String(formData.get("subjectId") || "").trim();
    const newSubjectCode = String(formData.get("newSubjectCode") || "").trim();
    const newSubjectName = String(formData.get("newSubjectName") || "").trim();
    const newSubjectSemester =
      String(formData.get("newSubjectSemester") || "").trim() || "MBA Core";

    let subjectObjectId: ObjectId | null = null;
    let subjectTitle = newSubjectName || "MBA Curriculum";

    if (subjectIdStr && ObjectId.isValid(subjectIdStr)) {
      subjectObjectId = new ObjectId(subjectIdStr);
      const foundSubject = await subjectsCol.findOne({ _id: subjectObjectId });
      if (!foundSubject) {
        return NextResponse.json(
          { error: "Selected subject does not exist." },
          { status: 404 }
        );
      }
      subjectTitle = String(foundSubject.name || subjectTitle);
    } else if (newSubjectCode && newSubjectName) {
      const slug = `${slugify(newSubjectCode)}-${slugify(newSubjectName)}`;
      const existing = await subjectsCol.findOne({ slug });
      if (existing) {
        subjectObjectId = existing._id;
        subjectIdStr = existing._id.toString();
        subjectTitle = String(existing.name || newSubjectName);
      } else {
        subjectObjectId = new ObjectId();
        subjectIdStr = subjectObjectId.toString();
        const now = new Date();
        await subjectsCol.insertOne({
          _id: subjectObjectId,
          code: newSubjectCode.toUpperCase(),
          name: newSubjectName,
          slug,
          semester: newSubjectSemester,
          description: `Uploaded Kurukshetra University MBA material for ${newSubjectName}.`,
          isSample: false,
          isPublished: true,
          createdBy: user.id,
          createdAt: now,
          updatedAt: now,
        });
      }
    } else {
      return NextResponse.json(
        { error: "Choose an existing subject or provide a new subject code and name." },
        { status: 400 }
      );
    }

    const title =
      String(formData.get("title") || "").trim() ||
      filename.replace(/\.(pdf|pptx)$/i, "");
    const documentType = (String(formData.get("documentType") || "textbook") as DocumentKind);
    const autoGenerate = String(formData.get("autoGenerate") || "true") === "true";

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const docId = new ObjectId();
    const now = new Date();

    // Save original file privately in MongoDB GridFS (never exposed under /public)
    const bucket = await getGridFsBucket();
    const gridFsFileId = await new Promise<ObjectId>((resolve, reject) => {
      const uploadStream = bucket.openUploadStream(filename, {
        metadata: {
          documentId: docId.toString(),
          subjectId: subjectObjectId!.toString(),
          mimeType: file.type || "application/pdf",
          uploadedBy: user.id,
        },
      });
      uploadStream.on("finish", () => resolve(uploadStream.id as ObjectId));
      uploadStream.on("error", reject);
      uploadStream.end(buffer);
    });

    // Extract text pages and candidate syllabus structure
    const analysis = await analyzeUploadedDocument({
      buffer,
      filename,
      mimeType: file.type || "application/pdf",
      subjectTitle,
    });

    // Map or create initial draft syllabus units if subject currently has none
    const existingUnits = await unitsCol
      .find({ subjectId: subjectObjectId })
      .sort({ unitNumber: 1 })
      .toArray();

    const unitIdByNumber = new Map<number, ObjectId>();
    for (const u of existingUnits) {
      unitIdByNumber.set(Number(u.unitNumber) || 1, u._id);
    }

    if (existingUnits.length === 0 && analysis.extractedUnits.length > 0) {
      for (const eu of analysis.extractedUnits) {
        const uId = new ObjectId();
        await unitsCol.insertOne({
          _id: uId,
          subjectId: subjectObjectId,
          unitNumber: eu.unitNumber,
          title: eu.title,
          description: `Extracted from ${filename} (pp. ${eu.pageNumbers.join(", ")})`,
          topics: eu.topics.map((t, idx) => ({
            id: `top_${docId.toString().slice(-6)}_${eu.unitNumber}_${idx + 1}`,
            name: t,
            sourceDocumentId: docId.toString(),
            pageNumbers: eu.pageNumbers,
          })),
          isSample: false,
          isVerified: false,
          createdAt: now,
          updatedAt: now,
        });
        unitIdByNumber.set(eu.unitNumber, uId);
      }
    }

    let fallbackUnitId = existingUnits[0]?._id || unitIdByNumber.values().next().value;
    if (!fallbackUnitId) {
      fallbackUnitId = new ObjectId();
      await unitsCol.insertOne({
        _id: fallbackUnitId,
        subjectId: subjectObjectId,
        unitNumber: 1,
        title: `Unit 1: ${subjectTitle}`,
        description: `Uploaded source material: ${filename}`,
        topics: [
          {
            id: `top_${docId.toString().slice(-6)}_1`,
            name: title,
            sourceDocumentId: docId.toString(),
          },
        ],
        isSample: false,
        isVerified: false,
        createdAt: now,
        updatedAt: now,
      });
      unitIdByNumber.set(1, fallbackUnitId);
    }

    let generatedQuestionsCount = 0;
    if (autoGenerate && analysis.extractablePages > 0) {
      const candidates = generateGroundedQuestionsFromPages({
        pages: analysis.pages,
        extractedUnits: analysis.extractedUnits,
        isPresentation: lower.endsWith(".pptx"),
        maxQuestions: 14,
      });

      if (candidates.length > 0) {
        const questionDocs = candidates.map((c, idx) => {
          const targetUnitId = unitIdByNumber.get(c.unitNumber) || fallbackUnitId!;
          return {
            _id: new ObjectId(),
            subjectId: subjectObjectId,
            unitId: targetUnitId,
            topicId: `top_${docId.toString().slice(-6)}_${c.unitNumber}_${idx + 1}`,
            topicName: c.topicName,
            type: c.type,
            difficulty: c.difficulty,
            stem: c.stem,
            options: c.options,
            correctOptionId: c.correctOptionId,
            explanation: c.explanation,
            sourceRef: {
              documentId: docId.toString(),
              documentName: filename,
              pageNumber: c.pageNumber,
              pageLabel: c.pageLabel,
              excerpt: c.excerpt,
            },
            reviewStatus: c.reviewStatus,
            reviewReason: c.reviewReason,
            isSample: false,
            metadata: {
              schemaVersion: 1,
              tags: ["uploaded-source", documentType],
              supportsFutureTypes: true,
            },
            createdBy: user.id,
            createdAt: now,
            updatedAt: now,
          };
        });
        await questionsCol.insertMany(questionDocs);
        generatedQuestionsCount = questionDocs.length;
      }
    }

    await docsCol.insertOne({
      _id: docId,
      subjectId: subjectObjectId,
      title,
      originalFilename: filename,
      mimeType: file.type || "application/pdf",
      fileSize: buffer.length,
      gridFsFileId,
      documentType,
      processingStatus: analysis.processingStatus,
      processingNotes: analysis.processingNotes,
      pageCount: analysis.pageCount,
      extractablePages: analysis.extractablePages,
      pages: analysis.pages,
      extractedUnits: analysis.extractedUnits,
      generatedQuestionsCount,
      isSample: false,
      uploadedBy: user.id,
      createdAt: now,
      updatedAt: now,
    });

    return NextResponse.json(
      {
        documentId: docId.toString(),
        subjectId: subjectObjectId.toString(),
        processingStatus: analysis.processingStatus,
        processingNotes: analysis.processingNotes,
        pageCount: analysis.pageCount,
        extractablePages: analysis.extractablePages,
        extractedUnitsCount: analysis.extractedUnits.length,
        generatedQuestionsCount,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to upload and process document",
      },
      { status: 500 }
    );
  }
}
