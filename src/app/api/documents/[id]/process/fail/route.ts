import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import { failDocumentProcessing } from "@/server/services/documents-service";
import { ServiceError } from "@/server/services/errors";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const document = await failDocumentProcessing(id, body);
    revalidatePath("/documents");
    revalidatePath(`/documents/${id}`);
    return NextResponse.json({ document }, { status: 200 });
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { error: "Unable to record processing failure.", code: "DATABASE_ERROR" },
      { status: 500 },
    );
  }
}
