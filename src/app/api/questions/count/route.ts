import { NextRequest, NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth-guards";
import { queryApprovedQuestions } from "@/lib/data-service";
import type { DifficultyLevel, TestConfigDTO } from "@/types/domain";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user = await getOptionalUser();

    const subjectId = searchParams.get("subjectId") || undefined;
    const unitId = searchParams.get("unitId") || undefined;
    const topicId = searchParams.get("topicId") || undefined;
    const difficulty = (searchParams.get("difficulty") || "all") as
      | "all"
      | DifficultyLevel;
    const sourceFilter = (searchParams.get("sourceFilter") ||
      "all") as TestConfigDTO["sourceFilter"];
    const typesParam = searchParams.get("types");
    const questionTypes: Array<"mcq" | "true_false"> = typesParam
      ? (typesParam
          .split(",")
          .filter((t) => t === "mcq" || t === "true_false") as Array<
          "mcq" | "true_false"
        >)
      : ["mcq", "true_false"];

    if (
      (sourceFilter === "bookmarked" ||
        sourceFilter === "incorrect" ||
        sourceFilter === "weak_topics") &&
      !user
    ) {
      return NextResponse.json({
        count: 0,
        requiresAuth: true,
      });
    }

    const items = await queryApprovedQuestions(
      {
        subjectId,
        unitId,
        topicId,
        difficulty,
        questionTypes,
        sourceFilter,
      },
      user?.id
    );

    return NextResponse.json({ count: items.length, requiresAuth: false });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to count questions" },
      { status: 500 }
    );
  }
}
