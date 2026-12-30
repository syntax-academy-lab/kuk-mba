import fs from "node:fs";
import path from "node:path";
import { ObjectId } from "mongodb";
import { getDb, getGridFsBucket } from "@/lib/db/mongodb";
import { ensureDatabaseIndexes } from "@/lib/db/indexes";
import { analyzeUploadedDocument } from "@/lib/documents/extractor";
import {
  CATALOG_DOCUMENTS,
  CATALOG_QUESTIONS,
  CATALOG_SUBJECTS,
  CATALOG_UNITS,
} from "@/data/source-grounded-catalog";

const globalForSeed = globalThis as typeof globalThis & {
  _autoSeedPromise?: Promise<void>;
};

async function uploadBufferToGridFs(
  filename: string,
  mimeType: string,
  buffer: Buffer,
  metadata: Record<string, unknown>
): Promise<ObjectId> {
  const bucket = await getGridFsBucket();
  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      metadata: {
        mimeType,
        ...metadata,
      },
    });
    uploadStream.on("finish", () => resolve(uploadStream.id as ObjectId));
    uploadStream.on("error", reject);
    uploadStream.end(buffer);
  });
}

export async function seedDatabase(options?: {
  force?: boolean;
  importLocalBinaries?: boolean;
}): Promise<{
  seededSubjects: number;
  seededUnits: number;
  seededDocuments: number;
  seededQuestions: number;
  gridFsImported: number;
}> {
  const db = await getDb();
  await ensureDatabaseIndexes(db);

  const subjectsCol = db.collection("subjects");
  const unitsCol = db.collection("syllabus_units");
  const docsCol = db.collection("source_documents");
  const questionsCol = db.collection("questions");

  const existingCount = await subjectsCol.countDocuments({
    seedKey: { $exists: true },
  });

  if (existingCount > 0 && !options?.force) {
    return {
      seededSubjects: 0,
      seededUnits: 0,
      seededDocuments: 0,
      seededQuestions: 0,
      gridFsImported: 0,
    };
  }

  const now = new Date();
  const subjectIdByKey = new Map<string, ObjectId>();
  const unitIdByKey = new Map<string, ObjectId>();
  const docIdByKey = new Map<string, ObjectId>();

  let seededSubjects = 0;
  for (const subj of CATALOG_SUBJECTS) {
    const existing = await subjectsCol.findOne({ slug: subj.slug });
    if (existing) {
      subjectIdByKey.set(subj.key, existing._id);
    } else {
      const _id = new ObjectId();
      await subjectsCol.insertOne({
        _id,
        seedKey: subj.key,
        code: subj.code,
        name: subj.name,
        slug: subj.slug,
        semester: subj.semester,
        description: subj.description,
        authorNote: subj.authorNote,
        isSample: subj.isSample,
        isPublished: subj.isPublished,
        createdBy: "system-seed",
        createdAt: now,
        updatedAt: now,
      });
      subjectIdByKey.set(subj.key, _id);
      seededSubjects++;
    }
  }

  let seededUnits = 0;
  for (const unit of CATALOG_UNITS) {
    const subjectId = subjectIdByKey.get(unit.subjectKey);
    if (!subjectId) continue;

    const existing = await unitsCol.findOne({ seedKey: unit.key });
    if (existing) {
      unitIdByKey.set(unit.key, existing._id);
    } else {
      const _id = new ObjectId();
      await unitsCol.insertOne({
        _id,
        seedKey: unit.key,
        subjectId,
        unitNumber: unit.unitNumber,
        title: unit.title,
        description: unit.description,
        topics: unit.topics,
        isSample: unit.isSample,
        isVerified: unit.isVerified,
        createdAt: now,
        updatedAt: now,
      });
      unitIdByKey.set(unit.key, _id);
      seededUnits++;
    }
  }

  const storageDir = path.join(process.cwd(), "storage", "private-sources");
  const shouldImportBinaries = options?.importLocalBinaries !== false;

  let seededDocuments = 0;
  let gridFsImported = 0;

  for (const doc of CATALOG_DOCUMENTS) {
    const subjectId = subjectIdByKey.get(doc.subjectKey);
    if (!subjectId) continue;

    const existing = await docsCol.findOne({ seedKey: doc.key });
    if (existing) {
      docIdByKey.set(doc.key, existing._id);
      continue;
    }

    const _id = new ObjectId();
    let gridFsFileId: ObjectId | null = null;
    let fileSize = 0;
    let pages: Array<{
      pageNumber: number;
      charCount: number;
      needsReview: boolean;
      headings: string[];
      preview: string;
      text: string;
    }> = [];
    let extractedUnits: Array<{
      unitNumber: number;
      title: string;
      topics: string[];
      pageNumbers: number[];
    }> = [];
    let processingNotes = [...doc.processingNotes];
    let pageCount = doc.pageCount;
    let extractablePages = doc.extractablePages;
    let processingStatus = doc.processingStatus;

    const localFilePath = path.join(storageDir, doc.originalFilename);
    if (shouldImportBinaries && fs.existsSync(localFilePath)) {
      try {
        const buffer = fs.readFileSync(localFilePath);
        fileSize = buffer.length;
        gridFsFileId = await uploadBufferToGridFs(
          doc.originalFilename,
          doc.mimeType,
          buffer,
          {
            documentId: _id.toString(),
            subjectId: subjectId.toString(),
            isSample: doc.isSample,
          }
        );
        gridFsImported++;

        const subj = CATALOG_SUBJECTS.find((s) => s.key === doc.subjectKey);
        const analysis = await analyzeUploadedDocument({
          buffer,
          filename: doc.originalFilename,
          mimeType: doc.mimeType,
          subjectTitle: subj?.name || doc.title,
        });
        pages = analysis.pages;
        extractedUnits = analysis.extractedUnits;
        pageCount = analysis.pageCount || doc.pageCount;
        extractablePages = analysis.extractablePages;
        processingStatus = analysis.processingStatus;
        if (analysis.processingNotes.length > 0) {
          processingNotes = analysis.processingNotes;
        }
      } catch (err) {
        processingNotes.push(
          `Private file import warning: ${err instanceof Error ? err.message : "unknown error"}`
        );
      }
    }

    await docsCol.insertOne({
      _id,
      seedKey: doc.key,
      subjectId,
      title: doc.title,
      originalFilename: doc.originalFilename,
      mimeType: doc.mimeType,
      fileSize,
      gridFsFileId,
      documentType: doc.documentType,
      processingStatus,
      processingNotes,
      pageCount,
      extractablePages,
      pages,
      extractedUnits,
      generatedQuestionsCount: CATALOG_QUESTIONS.filter(
        (q) => q.sourceRef.documentKey === doc.key
      ).length,
      isSample: doc.isSample,
      uploadedBy: "system-seed",
      createdAt: now,
      updatedAt: now,
    });
    docIdByKey.set(doc.key, _id);
    seededDocuments++;
  }

  let seededQuestions = 0;
  for (const q of CATALOG_QUESTIONS) {
    const subjectId = subjectIdByKey.get(q.subjectKey);
    const unitId = unitIdByKey.get(q.unitKey);
    const documentId = docIdByKey.get(q.sourceRef.documentKey);
    if (!subjectId || !unitId || !documentId) continue;

    const existing = await questionsCol.findOne({ seedKey: q.key });
    if (existing) continue;

    await questionsCol.insertOne({
      _id: new ObjectId(),
      seedKey: q.key,
      subjectId,
      unitId,
      topicId: q.topicId,
      topicName: q.topicName,
      type: q.type,
      difficulty: q.difficulty,
      stem: q.stem,
      options: q.options,
      correctOptionId: q.correctOptionId,
      explanation: q.explanation,
      sourceRef: {
        documentId: documentId.toString(),
        documentName: q.sourceRef.documentName,
        pageNumber: q.sourceRef.pageNumber,
        pageLabel: q.sourceRef.pageLabel,
        excerpt: q.sourceRef.excerpt,
      },
      reviewStatus: q.reviewStatus,
      reviewReason: q.reviewReason,
      isSample: q.isSample,
      metadata: {
        schemaVersion: 1,
        tags: q.tags,
        supportsFutureTypes: true,
      },
      createdBy: "system-seed",
      reviewedBy: q.reviewStatus === "approved" ? "system-seed" : undefined,
      reviewedAt: q.reviewStatus === "approved" ? now : undefined,
      createdAt: now,
      updatedAt: now,
    });
    seededQuestions++;
  }

  return {
    seededSubjects,
    seededUnits,
    seededDocuments,
    seededQuestions,
    gridFsImported,
  };
}

export async function ensureSeededOnce(): Promise<void> {
  if (!globalForSeed._autoSeedPromise) {
    globalForSeed._autoSeedPromise = (async () => {
      try {
        const db = await getDb();
        await ensureDatabaseIndexes(db);
        const count = await db.collection("subjects").estimatedDocumentCount();
        if (count === 0) {
          await seedDatabase({ importLocalBinaries: true });
        }
      } catch {
        globalForSeed._autoSeedPromise = undefined;
      }
    })();
  }
  return globalForSeed._autoSeedPromise;
}

// Allow running directly via `npm run seed`
const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("seed.ts");

if (isDirectRun) {
  seedDatabase({ force: false, importLocalBinaries: true })
    .then((res) => {
      console.log("Seed completed:", res);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
