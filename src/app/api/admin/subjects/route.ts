import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth-guards";
import { getDb } from "@/lib/db/mongodb";
import { getAdminSubjectsAndUnits } from "@/lib/data-service";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const subjectSchema = z.object({
  id: z.string().optional(),
  code: z.string().min(2).max(30),
  name: z.string().min(2).max(160),
  semester: z.string().min(1).max(80).default("MBA Core"),
  description: z.string().max(500).default(""),
  isPublished: z.boolean().default(true),
  isSample: z.boolean().default(false),
});

const unitSchema = z.object({
  action: z.literal("upsert_unit"),
  id: z.string().optional(),
  subjectId: z.string().min(1),
  unitNumber: z.number().int().min(1).max(30),
  title: z.string().min(2).max(160),
  description: z.string().max(400).default(""),
  topics: z.array(
    z.object({
      id: z.string().optional(),
      name: z.string().min(1).max(140),
      summary: z.string().max(300).optional(),
    })
  ),
  isVerified: z.boolean().default(true),
});

export async function GET() {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;
  const data = await getAdminSubjectsAndUnits();
  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const body = await request.json();
  const db = await getDb();
  const now = new Date();

  if (body.action === "archive_sample") {
    const [subjRes, qRes] = await Promise.all([
      db
        .collection("subjects")
        .updateMany({ isSample: true }, { $set: { isPublished: false, updatedAt: now } }),
      db
        .collection("questions")
        .updateMany(
          { isSample: true, reviewStatus: "approved" },
          { $set: { reviewStatus: "draft", reviewReason: "Archived sample content by admin.", updatedAt: now } }
        ),
    ]);
    return NextResponse.json({
      archivedSubjects: subjRes.modifiedCount,
      archivedQuestions: qRes.modifiedCount,
    });
  }

  if (body.action === "restore_sample") {
    const [subjRes, qRes] = await Promise.all([
      db
        .collection("subjects")
        .updateMany({ isSample: true }, { $set: { isPublished: true, updatedAt: now } }),
      db
        .collection("questions")
        .updateMany(
          { isSample: true, reviewReason: "Archived sample content by admin." },
          { $set: { reviewStatus: "approved", updatedAt: now } }
        ),
    ]);
    return NextResponse.json({
      restoredSubjects: subjRes.modifiedCount,
      restoredQuestions: qRes.modifiedCount,
    });
  }

  if (body.action === "upsert_unit") {
    const parsedUnit = unitSchema.safeParse(body);
    if (!parsedUnit.success) {
      return NextResponse.json(
        { error: "Invalid unit data", issues: parsedUnit.error.flatten() },
        { status: 400 }
      );
    }
    const { id, subjectId, unitNumber, title, description, topics, isVerified } =
      parsedUnit.data;
    if (!ObjectId.isValid(subjectId)) {
      return NextResponse.json({ error: "Invalid subject ID" }, { status: 400 });
    }
    const normalizedTopics = topics.map((t, idx) => ({
      id: t.id || `top_${Date.now().toString(36)}_${idx + 1}`,
      name: t.name,
      summary: t.summary,
    }));

    if (id && ObjectId.isValid(id)) {
      await db.collection("syllabus_units").updateOne(
        { _id: new ObjectId(id) },
        {
          $set: {
            unitNumber,
            title,
            description,
            topics: normalizedTopics,
            isVerified,
            updatedAt: now,
          },
        }
      );
      return NextResponse.json({ id });
    }

    const newUnitId = new ObjectId();
    await db.collection("syllabus_units").insertOne({
      _id: newUnitId,
      subjectId: new ObjectId(subjectId),
      unitNumber,
      title,
      description,
      topics: normalizedTopics,
      isSample: false,
      isVerified,
      createdAt: now,
      updatedAt: now,
    });
    return NextResponse.json({ id: newUnitId.toString() }, { status: 201 });
  }

  const parsedSubj = subjectSchema.safeParse(body);
  if (!parsedSubj.success) {
    return NextResponse.json(
      { error: "Invalid subject payload", issues: parsedSubj.error.flatten() },
      { status: 400 }
    );
  }

  const { id, code, name, semester, description, isPublished, isSample } =
    parsedSubj.data;
  const slug = `${slugify(code)}-${slugify(name)}`;

  if (id && ObjectId.isValid(id)) {
    await db.collection("subjects").updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          code: code.toUpperCase(),
          name,
          semester,
          description,
          isPublished,
          updatedAt: now,
        },
      }
    );
    return NextResponse.json({ id });
  }

  const newId = new ObjectId();
  await db.collection("subjects").insertOne({
    _id: newId,
    code: code.toUpperCase(),
    name,
    slug,
    semester,
    description,
    isSample,
    isPublished,
    createdBy: user.id,
    createdAt: now,
    updatedAt: now,
  });
  return NextResponse.json({ id: newId.toString() }, { status: 201 });
}
