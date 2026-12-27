import "server-only";

import type {
  DecisionQuestion,
  DecisionQuestionsMap,
} from "@/lib/ai/decision-schemas";

export type SpanTuple = [start: number, end: number];

export type ValidatedAnswer =
  | {
      status: "answered";
      type: "noul" | "predicate";
      probabilityTrue: number;
      probabilityFalse: number;
      confidence: number | null;
    }
  | {
      status: "answered";
      type: "choice";
      choice: string;
      probabilities: Record<string, number> | null;
      confidence: number | null;
    }
  | {
      status: "answered";
      type: "score";
      score: number;
      probabilities: Record<string, number> | null;
      confidence: number | null;
    }
  | {
      status: "answered";
      type: "extract_text";
      value: string | null;
      span: SpanTuple | null;
      sourceText: string | null;
      pNull: number | null;
      confidence: number | null;
    }
  | {
      status: "answered";
      type: "multi_extract_text";
      values: string[];
      spans: Array<SpanTuple | null>;
      confidences: Array<number | null>;
      confidence: number | null;
    }
  | {
      status: "unanswered";
      expectedType: DecisionQuestion["type"];
      reason: string;
    };

export interface ValidatedDecisionResponse {
  requestId: string | null;
  model: string | null;
  answers: Record<string, ValidatedAnswer>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validProb(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < 0 || value > 1) return null;
  return value;
}

function validSpan(
  raw: unknown,
  sourceText: string | null,
): SpanTuple | null {
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const [start, end] = raw;
  if (
    typeof start !== "number" ||
    typeof end !== "number" ||
    !Number.isInteger(start) ||
    !Number.isInteger(end)
  ) {
    return null;
  }
  if (start < 0 || end < start) return null;
  if (sourceText !== null && end > sourceText.length) return null;
  return [start, end];
}

function parseProbMap(
  raw: unknown,
  allowedKeys?: Set<string>,
): Record<string, number> | null {
  if (!isRecord(raw)) return null;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (allowedKeys && !allowedKeys.has(k)) continue;
    const p = validProb(v);
    if (p === null) return null;
    out[k] = p;
  }
  return Object.keys(out).length > 0 ? out : null;
}

function isRefusal(raw: Record<string, unknown>): boolean {
  return (
    raw.refusal === true ||
    typeof raw.refusal === "string" ||
    raw.status === "refused" ||
    raw.status === "unanswered" ||
    raw.error !== undefined
  );
}

function validateSingleAnswer(
  question: DecisionQuestion,
  raw: unknown,
  sourceText: string | null,
): ValidatedAnswer {
  if (raw === undefined || raw === null) {
    return {
      status: "unanswered",
      expectedType: question.type,
      reason: "Answer missing from provider response.",
    };
  }

  if (!isRecord(raw)) {
    return {
      status: "unanswered",
      expectedType: question.type,
      reason: "Malformed non-object answer structure.",
    };
  }

  if (isRefusal(raw)) {
    return {
      status: "unanswered",
      expectedType: question.type,
      reason: "Provider refused or declined to answer this question.",
    };
  }

  const returnedType = typeof raw.type === "string" ? raw.type : undefined;
  const confidence = validProb(raw.confidence);

  // noul / predicate (accepts alias interchangeability between noul and predicate)
  if (question.type === "noul" || question.type === "predicate") {
    if (
      returnedType &&
      returnedType !== "noul" &&
      returnedType !== "predicate"
    ) {
      return {
        status: "unanswered",
        expectedType: question.type,
        reason: `Unexpected answer type "${returnedType}".`,
      };
    }

    const pTrue =
      validProb(raw.true) ??
      validProb(raw.probability) ??
      validProb(raw.noul) ??
      (typeof raw.value === "number" ? validProb(raw.value) : null);

    if (pTrue === null) {
      return {
        status: "unanswered",
        expectedType: question.type,
        reason: "Missing or out-of-range probability for boolean judgement.",
      };
    }

    const pFalse = validProb(raw.false) ?? Number((1 - pTrue).toFixed(6));

    return {
      status: "answered",
      type: question.type,
      probabilityTrue: pTrue,
      probabilityFalse: pFalse,
      confidence,
    };
  }

  // choice
  if (question.type === "choice") {
    if (returnedType && returnedType !== "choice") {
      return {
        status: "unanswered",
        expectedType: "choice",
        reason: `Unexpected answer type "${returnedType}".`,
      };
    }

    const allowedKeys = new Set(Object.keys(question.criteria));
    const winningKey =
      typeof raw.choice === "string"
        ? raw.choice
        : typeof raw.value === "string"
          ? raw.value
          : null;

    if (!winningKey || !allowedKeys.has(winningKey)) {
      return {
        status: "unanswered",
        expectedType: "choice",
        reason: "Returned choice key is missing or not in allowed criteria.",
      };
    }

    const probabilities = parseProbMap(raw.probabilities, allowedKeys);
    if (raw.probabilities !== undefined && probabilities === null) {
      return {
        status: "unanswered",
        expectedType: "choice",
        reason: "Choice probability distribution is malformed.",
      };
    }

    return {
      status: "answered",
      type: "choice",
      choice: winningKey,
      probabilities,
      confidence,
    };
  }

  // score
  if (question.type === "score") {
    if (returnedType && returnedType !== "score") {
      return {
        status: "unanswered",
        expectedType: "score",
        reason: `Unexpected answer type "${returnedType}".`,
      };
    }

    const rawScore =
      typeof raw.expected_score === "number"
        ? raw.expected_score
        : typeof raw.score === "number"
          ? raw.score
          : typeof raw.value === "number"
            ? raw.value
            : null;

    if (
      rawScore === null ||
      !Number.isFinite(rawScore) ||
      rawScore < 0 ||
      rawScore > question.criteria.length
    ) {
      return {
        status: "unanswered",
        expectedType: "score",
        reason: "Score value is missing or outside rubric bounds.",
      };
    }

    const probabilities = parseProbMap(raw.probabilities);
    return {
      status: "answered",
      type: "score",
      score: rawScore,
      probabilities,
      confidence,
    };
  }

  // extract_text
  if (question.type === "extract_text") {
    if (returnedType && returnedType !== "extract_text") {
      return {
        status: "unanswered",
        expectedType: "extract_text",
        reason: `Unexpected answer type "${returnedType}".`,
      };
    }

    const pNull = validProb(raw.p_null);
    if (raw.value === null) {
      return {
        status: "answered",
        type: "extract_text",
        value: null,
        span: null,
        sourceText: null,
        pNull,
        confidence,
      };
    }

    if (typeof raw.value !== "string") {
      return {
        status: "unanswered",
        expectedType: "extract_text",
        reason: "Extracted text value is neither string nor null.",
      };
    }

    const span = validSpan(raw.span, sourceText);
    const verifiedSnippet =
      span !== null && sourceText !== null
        ? sourceText.slice(span[0], span[1])
        : typeof raw.source === "string"
          ? raw.source
          : null;

    return {
      status: "answered",
      type: "extract_text",
      value: raw.value,
      span,
      sourceText: verifiedSnippet,
      pNull,
      confidence,
    };
  }

  // multi_extract_text
  if (returnedType && returnedType !== "multi_extract_text") {
    return {
      status: "unanswered",
      expectedType: "multi_extract_text",
      reason: `Unexpected answer type "${returnedType}".`,
    };
  }

  if (!Array.isArray(raw.value) || !raw.value.every((v) => typeof v === "string")) {
    return {
      status: "unanswered",
      expectedType: "multi_extract_text",
      reason: "Extracted list value must be an array of strings.",
    };
  }

  const rawSpans = Array.isArray(raw.spans) ? raw.spans : [];
  const spans = raw.value.map((_, index) => validSpan(rawSpans[index], sourceText));
  const rawConfidences = Array.isArray(raw.confidences) ? raw.confidences : [];
  const confidences = raw.value.map((_, index) => validProb(rawConfidences[index]));
  const firstConfidence = confidence ?? confidences.find((c) => c !== null) ?? null;

  return {
    status: "answered",
    type: "multi_extract_text",
    values: raw.value,
    spans,
    confidences,
    confidence: firstConfidence,
  };
}

/**
 * Validates the raw JSON response from `POST https://openrouter.ai/api/v1/decisions`.
 * Refusals, missing question IDs, bad choice keys, out-of-range probabilities,
 * and malformed answers are ALWAYS returned as `status: "unanswered"` — never
 * coerced into `false` or permission to proceed.
 */
export function validateDecisionResponse(params: {
  rawBody: unknown;
  questions: DecisionQuestionsMap;
  headerRequestId?: string | null;
  sourceTextForSpans?: string | null;
}): ValidatedDecisionResponse {
  const { rawBody, questions, headerRequestId, sourceTextForSpans = null } = params;

  if (!isRecord(rawBody) || !isRecord(rawBody.answers)) {
    const fallbackAnswers: Record<string, ValidatedAnswer> = {};
    for (const [qId, q] of Object.entries(questions)) {
      fallbackAnswers[qId] = {
        status: "unanswered",
        expectedType: q.type,
        reason: "Response payload did not include a valid answers object.",
      };
    }
    return {
      requestId: headerRequestId ?? null,
      model: null,
      answers: fallbackAnswers,
    };
  }

  const requestId =
    typeof rawBody.id === "string"
      ? rawBody.id
      : headerRequestId ?? null;
  const model = typeof rawBody.model === "string" ? rawBody.model : null;

  const answers: Record<string, ValidatedAnswer> = {};
  for (const [qId, question] of Object.entries(questions)) {
    answers[qId] = validateSingleAnswer(
      question,
      rawBody.answers[qId],
      sourceTextForSpans,
    );
  }

  return {
    requestId,
    model,
    answers,
  };
}
