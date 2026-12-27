import { NextResponse, type NextRequest } from "next/server";

import { createSignedDocumentUrl } from "@/server/services/documents-service";
import { ServiceError } from "@/server/services/errors";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const payload = await createSignedDocumentUrl(id, 60);
    return NextResponse.json(payload, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { error: "Unable to create preview link.", code: "STORAGE_ERROR" },
      { status: 500 },
    );
  }
}
