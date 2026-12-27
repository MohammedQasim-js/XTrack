import "server-only";

export type OpenRouterErrorCode =
  | "MISSING_API_KEY"
  | "INVALID_QUESTION_TYPE" // 400
  | "UNAUTHORIZED" // 401
  | "INSUFFICIENT_CREDITS" // 402
  | "FORBIDDEN" // 403
  | "MODEL_NOT_FOUND" // 404
  | "RATE_LIMITED" // 429
  | "UPSTREAM_FAILURE" // 502 / 5xx
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "INVALID_RESPONSE";

const RETRYABLE_CODES = new Set<OpenRouterErrorCode>([
  "RATE_LIMITED",
  "UPSTREAM_FAILURE",
  "NETWORK_ERROR",
  "TIMEOUT",
]);

export class OpenRouterDeciderError extends Error {
  readonly code: OpenRouterErrorCode;
  readonly httpStatus: number | null;
  readonly retryable: boolean;
  readonly requestId: string | null;

  constructor(params: {
    code: OpenRouterErrorCode;
    message: string;
    httpStatus?: number | null;
    requestId?: string | null;
    retryable?: boolean;
  }) {
    super(params.message);
    this.name = "OpenRouterDeciderError";
    this.code = params.code;
    this.httpStatus = params.httpStatus ?? null;
    this.requestId = params.requestId ?? null;
    this.retryable = params.retryable ?? RETRYABLE_CODES.has(params.code);
  }
}

export function mapOpenRouterHttpError(
  status: number,
  requestId: string | null,
  detail?: string,
): OpenRouterDeciderError {
  const safeDetail = detail ? detail.slice(0, 240) : undefined;

  switch (status) {
    case 400:
      return new OpenRouterDeciderError({
        code: "INVALID_QUESTION_TYPE",
        httpStatus: 400,
        requestId,
        retryable: false,
        message:
          safeDetail ??
          "Invalid decision request or unsupported question type for the selected model.",
      });
    case 401:
      return new OpenRouterDeciderError({
        code: "UNAUTHORIZED",
        httpStatus: 401,
        requestId,
        retryable: false,
        message: "OpenRouter API key is missing or invalid.",
      });
    case 402:
      return new OpenRouterDeciderError({
        code: "INSUFFICIENT_CREDITS",
        httpStatus: 402,
        requestId,
        retryable: false,
        message: "OpenRouter account has insufficient credits for this request.",
      });
    case 403:
      return new OpenRouterDeciderError({
        code: "FORBIDDEN",
        httpStatus: 403,
        requestId,
        retryable: false,
        message:
          "OpenRouter key is disabled, restricted, or has hit its spend limit.",
      });
    case 404:
      return new OpenRouterDeciderError({
        code: "MODEL_NOT_FOUND",
        httpStatus: 404,
        requestId,
        retryable: false,
        message:
          "Requested OpenRouter model or provider endpoint was not found.",
      });
    case 429:
      return new OpenRouterDeciderError({
        code: "RATE_LIMITED",
        httpStatus: 429,
        requestId,
        retryable: true,
        message: "OpenRouter rate limit reached. Try again shortly.",
      });
    case 502:
    case 503:
    case 504:
      return new OpenRouterDeciderError({
        code: "UPSTREAM_FAILURE",
        httpStatus: status,
        requestId,
        retryable: true,
        message: "Upstream decision model failed to respond.",
      });
    default:
      return new OpenRouterDeciderError({
        code: status >= 500 ? "UPSTREAM_FAILURE" : "INVALID_RESPONSE",
        httpStatus: status,
        requestId,
        retryable: status >= 500,
        message:
          safeDetail ?? `OpenRouter Decisions API returned HTTP ${status}.`,
      });
  }
}

export function isUnsupportedQuestionError(error: unknown): boolean {
  return (
    error instanceof OpenRouterDeciderError &&
    error.code === "INVALID_QUESTION_TYPE"
  );
}
