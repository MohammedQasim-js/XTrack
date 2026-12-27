/**
 * Internal development-only smoke test for Perplexity Decider V1.3 via
 * OpenRouter's Decisions API (`POST https://openrouter.ai/api/v1/decisions`).
 *
 * Batches choice, noul, extract_text, and multi_extract_text into ONE request
 * to avoid hitting free-tier burst rate limits. Never prints your API key.
 *
 * Usage:
 *   node scripts/smoke-test-openrouter-decider.mjs
 */
import { existsSync, readFileSync } from "node:fs";

if (!process.env.OPENROUTER_API_KEY && existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, rawVal] = match;
    if (process.env[key] !== undefined) continue;
    process.env[key] = rawVal.replace(/^["']|["']$/g, "");
  }
}

const apiKey = process.env.OPENROUTER_API_KEY?.trim();
const model =
  process.env.OPENROUTER_MODEL?.trim() || "perplexity/pplx-decider-v1.3:free";
const endpoint = "https://openrouter.ai/api/v1/decisions";

if (!apiKey) {
  console.error("Missing OPENROUTER_API_KEY in environment or .env.local.");
  process.exit(1);
}

const sampleState =
  "Northline Electronics — Purchase Receipt. Product: Wireless Headphones Pro. " +
  "Purchase Date: 12 Jan 2026. Total Paid: $249.00 USD. " +
  "Includes 12-month limited warranty and 24-month extended motor option. " +
  "For warranty claims contact support@northline.example.";

const questions = {
  document_category: {
    type: "choice",
    instructions: "Classify this document.",
    criteria: {
      purchase_receipt: "Point-of-sale or online purchase receipt.",
      invoice: "Formal invoice with payment terms.",
      warranty_card: "Short warranty card or registration slip.",
      warranty_policy: "Full warranty policy document.",
      subscription_notice: "Subscription renewal or billing notice.",
      other: "Any other document.",
    },
  },
  mentions_warranty: {
    type: "noul",
    instructions: "Does the document explicitly mention a warranty?",
  },
  merchant: {
    type: "extract_text",
    instructions: "Extract the exact merchant name.",
  },
  warranty_wording: {
    type: "multi_extract_text",
    instructions: "Extract explicit warranty duration wording snippets.",
  },
};

const startedAt = performance.now();
const response = await fetch(endpoint, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  },
  body: JSON.stringify({ model, state: sampleState, questions }),
});

const durationMs = Math.round(performance.now() - startedAt);
const requestId =
  response.headers.get("x-request-id") ??
  response.headers.get("openrouter-request-id") ??
  null;

const text = await response.text();
let json = null;
try {
  json = JSON.parse(text);
} catch {
  json = null;
}

console.log(
  JSON.stringify({
    status: response.status,
    ok: response.ok,
    model,
    requestId: json?.id ?? requestId,
    durationMs,
    questionIds: Object.keys(questions),
  }),
);

if (!response.ok) {
  console.log("Response error detail:", text.slice(0, 400));
  process.exit(1);
}

console.log("Answers:", JSON.stringify(json?.answers ?? null, null, 2));
