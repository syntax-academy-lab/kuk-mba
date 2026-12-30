import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth-guards";
import { getDb } from "@/lib/db/mongodb";

const applyUnitsSchema = z.object({
  units: z
    .array(
      z.object({
        unitNumber: z.number().int().min(1).max(30),
        title: z.string().min(2).max(160),
        description: z.string().max(400).optional(),
        topics: z.array(z.string().min(1).max(140)).min(1),
        pageNumbers: z.array(z.number().int().min(1)).optional(),
      })
    )
    .min(1),
});

export async function POST(
  request: NextRequest,
  context: RouteContext<"/api/admin/documents/[documentId]/apply-units">
) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { documentId } = await context.params;
  if (!ObjectId.isValid(documentId)) {
    return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
  }

  const body = await request.json();
  const parsed = applyUnitsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid syllabus units payload" },
      { status: 400 }
    );
  }

  const db = await getDb();
  const doc = await db
    .collection("source_documents")
    .findOne({ _id: new ObjectId(documentId) });
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const now = new Date();
  const unitsCol = db.collection("syllabus_units");
  let savedCount = 0;

  for (const unit of parsed.data.units) {
    const existing = await unitsCol.findOne({
      subjectId: doc.subjectId,
      unitNumber: unit.unitNumber,
    });

    const formattedTopics = unit.topics.map((t, idx) => ({
      id: `top_${documentId.slice(-6)}_${unit.unitNumber}_${idx + 1}`,
      name: t,
      sourceDocumentId: documentId,
      pageNumbers: unit.pageNumbers,
    }));

    if (existing) {
      await unitsCol.updateOne(
        { _id: existing._id },
        {
          $set: {
            title: unit.title,
            description:
              unit.description ||
              existing.description ||
              `Extracted from ${doc.originalFilename}`,
            topics: formattedTopics,
            isVerified: true,
            isSample: false,
            updatedAt: now,
          },
        }
      );
    } else {
      await unitsCol.insertOne({
        _id: new ObjectId(),
        subjectId: doc.subjectId,
        unitNumber: unit.unitNumber,
        title: unit.title,
        description:
          unit.description || `Extracted from ${doc.originalFilename}`,
        topics: formattedTopics,
        isSample: false,
        isVerified: true,
        createdAt: now,
        updatedAt: now,
      });
    }
    savedCount++;
  }

  await db.collection("source_documents").updateOne(
    { _id: doc._id },
    {
      $set: {
        extractedUnits: parsed.data.units,
        updatedAt: now,
      },
    }
  );

  return NextResponse.json({ savedUnits: savedCount });
}
