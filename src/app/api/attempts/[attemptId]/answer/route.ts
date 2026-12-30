import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth-guards";
import { recordStudentAnswer } from "@/lib/data-service";

const answerSchema = z.object({
  questionId: z.string().min(1),
  selectedOptionId: z.string().optional(),
  flaggedForReview: z.boolean().optional(),
  checkNow: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: RouteContext<"/api/attempts/[attemptId]/answer">
) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  try {
    const { attemptId } = await context.params;
    const body = await request.json();
    const parsed = answerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid answer payload" },
        { status: 400 }
      );
    }

    const result = await recordStudentAnswer({
      attemptId,
      studentId: user.id,
      questionId: parsed.data.questionId,
      selectedOptionId: parsed.data.selectedOptionId,
      flaggedForReview: parsed.data.flaggedForReview,
      checkNow: parsed.data.checkNow,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save answer" },
      { status: 400 }
    );
  }
}
