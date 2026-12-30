import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth-guards";
import { submitStudentAttempt } from "@/lib/data-service";

const submitSchema = z.object({
  clientElapsedSeconds: z.number().int().min(0).optional(),
});

export async function POST(
  request: NextRequest,
  context: RouteContext<"/api/attempts/[attemptId]/submit">
) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  try {
    const { attemptId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = submitSchema.safeParse(body);

    const result = await submitStudentAttempt({
      attemptId,
      studentId: user.id,
      clientElapsedSeconds: parsed.success
        ? parsed.data.clientElapsedSeconds
        : undefined,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit attempt" },
      { status: 400 }
    );
  }
}
