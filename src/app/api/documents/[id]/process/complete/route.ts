import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import { completeDocumentProcessing } from "@/server/services/documents-service";
import { ServiceError } from "@/server/services/errors";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await completeDocumentProcessing(id, body);
    revalidatePath("/documents");
    revalidatePath(`/documents/${id}`);
    revalidatePath("/overview");
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
          fieldErrors: error.fieldErrors,
        },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { error: "Unable to save extraction results.", code: "DATABASE_ERROR" },
      { status: 500 },
    );
  }
}
