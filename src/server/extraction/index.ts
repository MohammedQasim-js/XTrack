import "server-only";

import { isOpenRouterConfigured } from "@/lib/ai/openrouter-client";
import { deterministicRuleExtractor } from "@/server/extraction/deterministic-extractor";
import { openRouterExtractionProvider } from "@/server/extraction/openrouter-provider";
import type { ExtractionProvider } from "@/server/extraction/types";

/**
 * Modular extraction entry point.
 * Uses Perplexity Decider V1.3 via OpenRouter when OPENROUTER_API_KEY is
 * configured on the server, falling back transparently to deterministic rule
 * extraction so OCR text and manual review are always preserved.
 */
export function getExtractionProvider(): ExtractionProvider {
  if (isOpenRouterConfigured()) {
    return openRouterExtractionProvider;
  }
  return deterministicRuleExtractor;
}

export type {
  ExtractedFieldCandidate,
  ExtractedPageInput,
  ExtractionMethod,
  ExtractionProvider,
  ExtractionResult,
} from "@/server/extraction/types";
