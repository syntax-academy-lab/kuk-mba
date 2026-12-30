import type { Db } from "mongodb";

const globalForIndexes = globalThis as typeof globalThis & {
  _indexesPromise?: Promise<void>;
};

export async function ensureDatabaseIndexes(db: Db): Promise<void> {
  if (!globalForIndexes._indexesPromise) {
    globalForIndexes._indexesPromise = (async () => {
      await Promise.all([
        db.collection("users").createIndex({ email: 1 }, { unique: true, sparse: true }),
        db.collection("subjects").createIndex({ slug: 1 }, { unique: true }),
        db.collection("subjects").createIndex({ isPublished: 1, isSample: 1 }),
        db.collection("syllabus_units").createIndex({ subjectId: 1, unitNumber: 1 }),
        db.collection("source_documents").createIndex({ subjectId: 1, createdAt: -1 }),
        db.collection("source_documents").createIndex({ processingStatus: 1 }),
        db.collection("questions").createIndex({ subjectId: 1, reviewStatus: 1, difficulty: 1, type: 1 }),
        db.collection("questions").createIndex({ unitId: 1, topicId: 1, reviewStatus: 1 }),
        db.collection("questions").createIndex({ reviewStatus: 1, updatedAt: -1 }),
        db.collection("questions").createIndex({ "sourceRef.documentId": 1 }),
        db.collection("test_attempts").createIndex({ studentId: 1, submittedAt: -1 }),
        db.collection("test_attempts").createIndex({ studentId: 1, status: 1, startedAt: -1 }),
        db
          .collection("student_bookmarks")
          .createIndex({ studentId: 1, questionId: 1 }, { unique: true }),
        db.collection("student_bookmarks").createIndex({ studentId: 1, createdAt: -1 }),
      ]);
    })().catch((err) => {
      globalForIndexes._indexesPromise = undefined;
      throw err;
    });
  }
  return globalForIndexes._indexesPromise;
}
