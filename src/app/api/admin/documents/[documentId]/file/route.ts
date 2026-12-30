import { NextRequest, NextResponse } from "next/server";
import { Readable } from "node:stream";
import { requireApiAdmin } from "@/lib/auth-guards";
import { getAdminDocumentGridFsStream } from "@/lib/data-service";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/admin/documents/[documentId]/file">
) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { documentId } = await context.params;
  const result = await getAdminDocumentGridFsStream(documentId);
  if (!result) {
    return NextResponse.json(
      { error: "Private file binary not found in GridFS" },
      { status: 404 }
    );
  }

  const webStream = Readable.toWeb(result.stream) as ReadableStream;
  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": result.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(result.filename)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
