import { NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth-guards";
import {
  getPublishedSubjectsWithUnits,
  getStudentBookmarkedQuestionIds,
  getStudentIncorrectQuestionIds,
} from "@/lib/data-service";

export async function GET() {
  try {
    const [curriculum, user] = await Promise.all([
      getPublishedSubjectsWithUnits(),
      getOptionalUser(),
    ]);

    let bookmarkedCount = 0;
    let incorrectCount = 0;
    if (user) {
      const [bIds, iIds] = await Promise.all([
        getStudentBookmarkedQuestionIds(user.id),
        getStudentIncorrectQuestionIds(user.id),
      ]);
      bookmarkedCount = bIds.length;
      incorrectCount = iIds.length;
    }

    return NextResponse.json({
      ...curriculum,
      studentStats: user ? { bookmarkedCount, incorrectCount } : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load curriculum" },
      { status: 500 }
    );
  }
}
