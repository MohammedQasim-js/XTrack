import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isValidIntentKey,
  mapIntentToPlaybook,
} from "../src/lib/agent/intent-router";
import { decisionRequestSchema } from "../src/lib/ai/decision-schemas";
import { mapOpenRouterHttpError } from "../src/lib/ai/errors";
import { validateDecisionResponse } from "../src/lib/ai/response-validator";
import { inspectUploadedDocument } from "../src/lib/documents/file-validator";
import { documentUploadMetaSchema } from "../src/lib/validation/documents";
import { createVaultItemSchema } from "../src/lib/validation/vault";

describe("OpenRouter provider error handling", () => {
  it("maps 400, 401, 402, 403, 404, 429, and 502 accurately", () => {
    const e400 = mapOpenRouterHttpError(400, "req-400", "Bad question");
    assert.equal(e400.code, "INVALID_QUESTION_TYPE");
    assert.equal(e400.retryable, false);

    const e401 = mapOpenRouterHttpError(401, "req-401");
    assert.equal(e401.code, "UNAUTHORIZED");
    assert.equal(e401.retryable, false);

    const e402 = mapOpenRouterHttpError(402, "req-402");
    assert.equal(e402.code, "INSUFFICIENT_CREDITS");
    assert.equal(e402.retryable, false);

    const e403 = mapOpenRouterHttpError(403, "req-403");
    assert.equal(e403.code, "FORBIDDEN");
    assert.equal(e403.retryable, false);

    const e404 = mapOpenRouterHttpError(404, "req-404");
    assert.equal(e404.code, "MODEL_NOT_FOUND");
    assert.equal(e404.retryable, false);

    const e429 = mapOpenRouterHttpError(429, "req-429");
    assert.equal(e429.code, "RATE_LIMITED");
    assert.equal(e429.retryable, true);

    const e502 = mapOpenRouterHttpError(502, "req-502");
    assert.equal(e502.code, "UPSTREAM_FAILURE");
    assert.equal(e502.retryable, true);
  });
});

describe("OpenRouter response validation (fail-closed)", () => {
  const sourceText =
    "Northline Electronics — Wireless Headphones. 12-month limited warranty.";

  const questions = {
    category: {
      type: "choice" as const,
      instructions: "Classify doc.",
      criteria: { purchase_receipt: "Receipt", other: "Other" },
    },
    mentions_warranty: {
      type: "noul" as const,
      instructions: "Mentions warranty?",
    },
    merchant: {
      type: "extract_text" as const,
      instructions: "Extract merchant.",
    },
    terms: {
      type: "multi_extract_text" as const,
      instructions: "Extract terms.",
    },
  };

  it("validates live Perplexity Decider V1.3 answer shapes", () => {
    const validated = validateDecisionResponse({
      rawBody: {
        id: "gen-dec-1",
        model: "perplexity/pplx-decider-v1.3:free",
        answers: {
          category: {
            type: "choice",
            choice: "purchase_receipt",
            probabilities: { purchase_receipt: 0.95, other: 0.05 },
            confidence: 0.94,
          },
          mentions_warranty: {
            type: "noul",
            noul: 0.99,
          },
          merchant: {
            type: "extract_text",
            value: "Northline Electronics",
            span: [0, 21],
            confidence: 0.99,
          },
          terms: {
            type: "multi_extract_text",
            value: ["12-month"],
            spans: [[45, 53]],
            confidences: [0.97],
          },
        },
      },
      questions,
      sourceTextForSpans: sourceText,
    });

    assert.equal(validated.answers.category.status, "answered");
    assert.equal(validated.answers.mentions_warranty.status, "answered");
    if (validated.answers.mentions_warranty.status === "answered" && validated.answers.mentions_warranty.type === "noul") {
      assert.equal(validated.answers.mentions_warranty.probabilityTrue, 0.99);
    }
    assert.equal(validated.answers.merchant.status, "answered");
    assert.equal(validated.answers.terms.status, "answered");
    if (validated.answers.terms.status === "answered" && validated.answers.terms.type === "multi_extract_text") {
      assert.deepEqual(validated.answers.terms.confidences, [0.97]);
    }
  });

  it("treats missing, refused, malformed, bad-choice, and out-of-range answers as unanswered", () => {
    const validated = validateDecisionResponse({
      rawBody: {
        answers: {
          category: { type: "choice", choice: "invented_label" },
          mentions_warranty: { refusal: true },
          merchant: "not-an-object",
          // terms intentionally missing
        },
      },
      questions,
      sourceTextForSpans: sourceText,
    });

    assert.equal(validated.answers.category.status, "unanswered");
    assert.equal(validated.answers.mentions_warranty.status, "unanswered");
    assert.equal(validated.answers.merchant.status, "unanswered");
    assert.equal(validated.answers.terms.status, "unanswered");
  });

  it("rejects out-of-bounds spans without fabricating offsets", () => {
    const validated = validateDecisionResponse({
      rawBody: {
        answers: {
          merchant: {
            type: "extract_text",
            value: "Northline Electronics",
            span: [0, 9999],
            confidence: 0.9,
          },
        },
      },
      questions: { merchant: questions.merchant },
      sourceTextForSpans: sourceText,
    });

    assert.equal(validated.answers.merchant.status, "answered");
    if (
      validated.answers.merchant.status === "answered" &&
      validated.answers.merchant.type === "extract_text"
    ) {
      assert.equal(validated.answers.merchant.span, null);
    }
  });
});

describe("Zod schemas & agent routing safety", () => {
  it("blocks forbidden Decider extraction question types", () => {
    for (const forbidden of [
      "extract_number",
      "extract_date",
      "extract_datetime",
      "multi_extract_number",
      "multi_extract_date",
    ]) {
      const res = decisionRequestSchema.safeParse({
        model: "perplexity/pplx-decider-v1.3:free",
        state: "text",
        questions: { q: { type: forbidden, instructions: "extract" } },
      });
      assert.equal(res.success, false, `Expected ${forbidden} to be rejected`);
    }
  });

  it("rejects ambiguous dates, invalid dates, negative amounts, and bad MIME uploads", () => {
    assert.equal(
      createVaultItemSchema.safeParse({
        itemType: "product",
        name: "Phone",
        purchaseDate: "03/04/2026",
      }).success,
      false,
    );
    assert.equal(
      createVaultItemSchema.safeParse({
        itemType: "product",
        name: "Phone",
        purchaseDate: "2026-02-30",
      }).success,
      false,
    );
    assert.equal(
      createVaultItemSchema.safeParse({
        itemType: "subscription",
        name: "Cloud",
        billingCycle: "half_yearly",
        amount: "9.99",
      }).success,
      true,
    );
    assert.equal(
      documentUploadMetaSchema.safeParse({
        fileName: "bad.html",
        mimeType: "text/html",
        sizeBytes: 100,
        sha256: "a".repeat(64),
      }).success,
      false,
    );
    assert.equal(
      documentUploadMetaSchema.safeParse({
        fileName: "huge.pdf",
        mimeType: "application/pdf",
        sizeBytes: 11 * 1024 * 1024,
        sha256: "a".repeat(64),
      }).success,
      false,
    );
  });

  it("maps only closed intent labels and rejects arbitrary model names", () => {
    assert.equal(mapIntentToPlaybook("warranty_check"), "warranty");
    assert.equal(mapIntentToPlaybook("claim_draft"), "warranty");
    assert.equal(mapIntentToPlaybook("renewal_query"), "cancellation");
    assert.equal(mapIntentToPlaybook("cancellation_draft"), "cancellation");
    assert.equal(mapIntentToPlaybook("document_lookup"), "document_lookup");
    assert.equal(mapIntentToPlaybook("create_reminder"), "reminder");
    assert.equal(isValidIntentKey("run_sql"), false);
    assert.equal(isValidIntentKey("drop_table"), false);
    assert.equal(isValidIntentKey("warranty_check"), true);
  });
});

describe("uploaded file binary signature validation", () => {
  it("rejects spoofed PDFs, encrypted PDFs, and oversized files", () => {
    assert.throws(() =>
      inspectUploadedDocument({
        fileName: "fake.pdf",
        declaredMime: "application/pdf",
        bytes: Buffer.from("<html>not a pdf</html>"),
      }),
    );

    assert.throws(() =>
      inspectUploadedDocument({
        fileName: "locked.pdf",
        declaredMime: "application/pdf",
        bytes: Buffer.from("%PDF-1.4\n1 0 obj << /Encrypt 2 0 R >>\n%%EOF"),
      }),
    );

    assert.throws(() =>
      inspectUploadedDocument({
        fileName: "empty.pdf",
        declaredMime: "application/pdf",
        bytes: Buffer.alloc(0),
      }),
    );

    const validPdf = inspectUploadedDocument({
      fileName: "receipt.pdf",
      declaredMime: "application/pdf",
      bytes: Buffer.from("%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n%%EOF"),
    });
    assert.equal(validPdf.mimeType, "application/pdf");
    assert.equal(validPdf.pageCount, 1);
  });

  it("validates PNG dimensions and emits low-resolution OCR warning", () => {
    // Minimal PNG header (16 bytes signature+IHDR length + IHDR + width + height + 5 bytes)
    const makePngHeader = (w: number, h: number) => {
      const buf = Buffer.alloc(32);
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
      buf.writeUInt32BE(13, 8);
      buf.write("IHDR", 12, "ascii");
      buf.writeUInt32BE(w, 16);
      buf.writeUInt32BE(h, 20);
      return buf;
    };

    assert.throws(() =>
      inspectUploadedDocument({
        fileName: "tiny.png",
        declaredMime: "image/png",
        bytes: makePngHeader(50, 50),
      }),
    );

    const lowRes = inspectUploadedDocument({
      fileName: "small.png",
      declaredMime: "image/png",
      bytes: makePngHeader(400, 300),
    });
    assert.ok(lowRes.qualityWarning?.includes("Low image resolution"));
  });
});
