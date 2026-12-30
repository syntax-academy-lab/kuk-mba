import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth-guards";
import { getDb } from "@/lib/db/mongodb";
import { getAdminQuestions } from "@/lib/data-service";
import type { ReviewStatus } from "@/types/domain";

const createQuestionSchema = z.object({
  subjectId: z.string().min(1),
  unitId: z.string().min(1),
  topicId: z.string().min(1),
  topicName: z.string().min(1),
  type: z.enum(["mcq", "true_false"]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  stem: z.string().min(8),
  options: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        text: z.string().min(1),
      })
    )
    .min(2),
  correctOptionId: z.string().min(1),
  explanation: z.string().min(5),
  sourceRef: z.object({
    documentId: z.string().default("manual"),
    documentName: z.string().min(1),
    pageNumber: z.number().int().min(1).optional(),
    pageLabel: z.string().min(1),
    excerpt: z.string().min(3),
  }),
  reviewStatus: z.enum(["draft", "needs_review", "approved"]).default("draft"),
  reviewReason: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const reviewStatus = (searchParams.get("status") || "all") as
    | ReviewStatus
    | "all";
  const subjectId = searchParams.get("subjectId") || "all";
  const type = searchParams.get("type") || "all";
  const isSample = (searchParams.get("isSample") || "all") as
    | "all"
    | "sample"
    | "uploaded";

  const questions = await getAdminQuestions({
    reviewStatus,
    subjectId,
    type,
    isSample,
  });
  return NextResponse.json({ questions });
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const body = await request.json();
  const parsed = createQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid question payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (!ObjectId.isValid(data.subjectId) || !ObjectId.isValid(data.unitId)) {
    return NextResponse.json(
      { error: "Valid subjectId and unitId are required." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const now = new Date();
  const _id = new ObjectId();

  await db.collection("questions").insertOne({
    _id,
    subjectId: new ObjectId(data.subjectId),
    unitId: new ObjectId(data.unitId),
    topicId: data.topicId,
    topicName: data.topicName,
    type: data.type,
    difficulty: data.difficulty,
    stem: data.stem,
    options: data.options,
    correctOptionId: data.correctOptionId,
    explanation: data.explanation,
    sourceRef: data.sourceRef,
    reviewStatus: data.reviewStatus,
    reviewReason: data.reviewReason,
    isSample: false,
    metadata: {
      schemaVersion: 1,
      tags: ["admin-authored"],
      supportsFutureTypes: true,
    },
    createdBy: user.id,
    reviewedBy: data.reviewStatus === "approved" ? user.id : undefined,
    reviewedAt: data.reviewStatus === "approved" ? now : undefined,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ id: _id.toString() }, { status: 201 });
}
