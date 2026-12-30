import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth-guards";
import {
  getStudentBookmarkedQuestionIds,
  toggleBookmarkForStudent,
} from "@/lib/data-service";

const bookmarkSchema = z.object({
  questionId: z.string().min(1),
  subjectId: z.string().optional(),
});

export async function GET() {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const ids = await getStudentBookmarkedQuestionIds(user.id);
  return NextResponse.json({ questionIds: ids });
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = bookmarkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid bookmark payload" },
        { status: 400 }
      );
    }
    const result = await toggleBookmarkForStudent({
      studentId: user.id,
      questionId: parsed.data.questionId,
      subjectId: parsed.data.subjectId,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update bookmark" },
      { status: 400 }
    );
  }
}
