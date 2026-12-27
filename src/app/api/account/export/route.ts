import { NextResponse } from "next/server";

import { ServiceError } from "@/server/services/errors";
import { exportCurrentUserData } from "@/server/services/workspace-records-service";

export async function GET() {
  try {
    const payload = await exportCurrentUserData();
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="xtrack-data-export.json"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { error: "Unable to export account data.", code: "DATABASE_ERROR" },
      { status: 500 },
    );
  }
}
