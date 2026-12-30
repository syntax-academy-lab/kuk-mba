import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { requireApiAdmin } from "@/lib/auth-guards";
import { getDb, getGridFsBucket } from "@/lib/db/mongodb";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/admin/documents/[documentId]">
) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { documentId } = await context.params;
  if (!ObjectId.isValid(documentId)) {
    return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
  }

  const db = await getDb();
  const doc = await db
    .collection("source_documents")
    .findOne({ _id: new ObjectId(documentId) });
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  return NextResponse.json({ document: doc });
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext<"/api/admin/documents/[documentId]">
) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { documentId } = await context.params;
  if (!ObjectId.isValid(documentId)) {
    return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
  }

  const db = await getDb();
  const objId = new ObjectId(documentId);
  const doc = await db.collection("source_documents").findOne({ _id: objId });
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  if (doc.gridFsFileId) {
    try {
      const bucket = await getGridFsBucket();
      const fileId =
        doc.gridFsFileId instanceof ObjectId
          ? doc.gridFsFileId
          : new ObjectId(String(doc.gridFsFileId));
      await bucket.delete(fileId);
    } catch {
      // Ignore if GridFS blob already removed
    }
  }

  await Promise.all([
    db.collection("source_documents").deleteOne({ _id: objId }),
    db
      .collection("questions")
      .deleteMany({ "sourceRef.documentId": documentId, reviewStatus: { $ne: "approved" } }),
  ]);

  return NextResponse.json({ deleted: true });
}
