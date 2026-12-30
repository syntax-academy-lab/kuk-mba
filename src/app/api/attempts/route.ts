import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth-guards";
import { createPersistedStudentAttempt } from "@/lib/data-service";

const createAttemptSchema = z.object({
  mode: z.enum(["practice", "exam"]),
  config: z.object({
    subjectId: z.string().optional(),
    unitId: z.string().optional(),
    topicId: z.string().optional(),
    sourceFilter: z
      .enum(["all", "bookmarked", "incorrect", "weak_topics"])
      .default("all"),
    difficulty: z.enum(["all", "easy", "medium", "hard"]).default("all"),
    questionTypes: z
      .array(z.enum(["mcq", "true_false"]))
      .min(1)
      .default(["mcq", "true_false"]),
    questionCount: z.number().int().min(1).max(50).default(10),
    timed: z.boolean().default(false),
    durationSeconds: z.number().int().min(60).max(10800).optional(),
  }),
});

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createAttemptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid test configuration", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const attempt = await createPersistedStudentAttempt({
      studentId: user.id,
      mode: parsed.data.mode,
      config: parsed.data.config,
    });

    return NextResponse.json({ attemptId: attempt.id, attempt }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not create test attempt",
      },
      { status: 400 }
    );
  }
}
