import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import { confirmDocumentToVault } from "@/server/services/documents-service";
import { ServiceError } from "@/server/services/errors";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await confirmDocumentToVault(id, body);
    revalidatePath("/documents");
    revalidatePath(`/documents/${id}`);
    revalidatePath("/vault");
    revalidatePath("/overview");
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { error: "Unable to save confirmed data to My Vault.", code: "DATABASE_ERROR" },
      { status: 500 },
    );
  }
}
