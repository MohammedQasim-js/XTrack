import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import {
  deleteDocumentForCurrentUser,
  getDocumentWithEvidence,
  updateDocumentForCurrentUser,
} from "@/server/services/documents-service";
import { ServiceError } from "@/server/services/errors";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const result = await getDocumentWithEvidence(id);
    if (!result) {
      return NextResponse.json(
        { error: "Document not found.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    return NextResponse.json(result, {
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
      { error: "Unable to load document.", code: "DATABASE_ERROR" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const document = await updateDocumentForCurrentUser({
      ...body,
      id,
    });
    revalidatePath("/documents");
    revalidatePath(`/documents/${id}`);
    return NextResponse.json({ document }, { status: 200 });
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
      { error: "Unable to update document.", code: "DATABASE_ERROR" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    await deleteDocumentForCurrentUser(id);
    revalidatePath("/documents");
    revalidatePath("/overview");
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { error: "Unable to delete document.", code: "DATABASE_ERROR" },
      { status: 500 },
    );
  }
}
