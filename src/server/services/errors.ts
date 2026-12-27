import "server-only";

export type ServiceErrorCode =
  | "UNAUTHENTICATED"
  | "NOT_CONFIGURED"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "DUPLICATE_DOCUMENT"
  | "CONFLICT"
  | "STORAGE_ERROR"
  | "DATABASE_ERROR";

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;
  readonly statusCode: number;
  readonly fieldErrors?: Record<string, string[] | undefined>;

  constructor(
    code: ServiceErrorCode,
    message: string,
    statusCode: number,
    fieldErrors?: Record<string, string[] | undefined>,
  ) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.fieldErrors = fieldErrors;
  }
}

export function mapPostgresError(
  error: { code?: string; message?: string },
  context: string,
): ServiceError {
  if (error.code === "23505") {
    return new ServiceError(
      "CONFLICT",
      `${context} conflicts with an existing record.`,
      409,
    );
  }
  if (error.code === "23503") {
    return new ServiceError(
      "VALIDATION_ERROR",
      `A linked record for ${context} does not exist or belongs to another account.`,
      400,
    );
  }
  if (error.code === "42501") {
    return new ServiceError(
      "UNAUTHENTICATED",
      "You do not have permission to access this resource.",
      403,
    );
  }
  if (error.code === "PGRST116") {
    return new ServiceError("NOT_FOUND", `${context} was not found.`, 404);
  }
  return new ServiceError(
    "DATABASE_ERROR",
    `Unable to complete ${context}. Please try again.`,
    500,
  );
}
