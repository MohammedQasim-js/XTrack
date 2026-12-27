import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import { uploadDocumentForCurrentUser } from "@/server/services/documents-service";
import { ServiceError } from "@/server/services/errors";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const documentType = String(formData.get("documentType") ?? "other");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Select a file to upload.", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const document = await uploadDocumentForCurrentUser({
      file,
      documentType,
    });

    revalidatePath("/documents");
    revalidatePath("/overview");

    return NextResponse.json({ document }, { status: 201 });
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
      { error: "Failed to upload document.", code: "STORAGE_ERROR" },
      { status: 500 },
    );
  }
}
