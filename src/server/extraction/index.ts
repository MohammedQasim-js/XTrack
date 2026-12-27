import "server-only";

import { deterministicRuleExtractor } from "@/server/extraction/deterministic-extractor";
import type { ExtractionProvider } from "@/server/extraction/types";

/**
 * Modular extraction entry point.
 * Next chunk can register an OpenRouter adapter here (when OPENROUTER_API_KEY
 * is configured) while keeping `deterministicRuleExtractor` as the safe
 * zero-hallucination fallback.
 */
export function getExtractionProvider(): ExtractionProvider {
  return deterministicRuleExtractor;
}

export type {
  ExtractedFieldCandidate,
  ExtractedPageInput,
  ExtractionMethod,
  ExtractionProvider,
  ExtractionResult,
} from "@/server/extraction/types";
