import { NextResponse, type NextRequest } from "next/server";

import { ServiceError } from "@/server/services/errors";
import { getAgentRunById } from "@/server/services/workspace-records-service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const run = await getAgentRunById(id);
    if (!run) {
      return NextResponse.json(
        { error: "Agent run not found.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    return NextResponse.json({ run }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { error: "Unable to load agent run.", code: "DATABASE_ERROR" },
      { status: 500 },
    );
  }
}
