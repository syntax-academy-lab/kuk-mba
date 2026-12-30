import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth-guards";
import { getDb } from "@/lib/db/mongodb";

const updateQuestionSchema = z.object({
  stem: z.string().min(5).optional(),
  type: z.enum(["mcq", "true_false"]).optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  options: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        text: z.string().min(1),
      })
    )
    .min(2)
    .optional(),
  correctOptionId: z.string().min(1).optional(),
  explanation: z.string().min(5).optional(),
  reviewStatus: z.enum(["draft", "needs_review", "approved"]).optional(),
  reviewReason: z.string().optional(),
  sourceRef: z
    .object({
      documentId: z.string(),
      documentName: z.string().min(1),
      pageNumber: z.number().int().min(1).optional(),
      pageLabel: z.string().min(1),
      excerpt: z.string(),
    })
    .optional(),
});

export async function PATCH(
  request: NextRequest,
  context: RouteContext<"/api/admin/questions/[questionId]">
) {
  const { user, errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { questionId } = await context.params;
  if (!ObjectId.isValid(questionId)) {
    return NextResponse.json({ error: "Invalid question ID" }, { status: 400 });
  }

  const body = await request.json();
  const parsed = updateQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const now = new Date();
  const updateFields: Record<string, unknown> = {
    ...parsed.data,
    updatedAt: now,
  };
  if (parsed.data.reviewStatus === "approved") {
    updateFields.reviewedBy = user.id;
    updateFields.reviewedAt = now;
  }

  const db = await getDb();
  const res = await db
    .collection("questions")
    .updateOne({ _id: new ObjectId(questionId) }, { $set: updateFields });

  if (res.matchedCount === 0) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  return NextResponse.json({ updated: true });
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext<"/api/admin/questions/[questionId]">
) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { questionId } = await context.params;
  if (!ObjectId.isValid(questionId)) {
    return NextResponse.json({ error: "Invalid question ID" }, { status: 400 });
  }

  const db = await getDb();
  const res = await db
    .collection("questions")
    .deleteOne({ _id: new ObjectId(questionId) });

  if (res.deletedCount === 0) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
