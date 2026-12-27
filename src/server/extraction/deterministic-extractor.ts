import "server-only";

import {
  CANDIDATE_FIELD_NAMES,
  type CandidateFieldName,
} from "@/lib/validation/documents";
import type {
  ExtractedFieldCandidate,
  ExtractedPageInput,
  ExtractionProvider,
  ExtractionResult,
} from "@/server/extraction/types";

interface MatchHit {
  rawValue: string;
  sourceText: string;
  pageNumber: number;
  characterStart: number | null;
  characterEnd: number | null;
  extractionMethod: ExtractedPageInput["method"];
  confidence: number | null;
  normalisedValue: string | null;
  isAmbiguous?: boolean;
  clarificationPrompt?: string | null;
  clarificationOptions?: string[] | null;
}

const CURRENCY_SYMBOL_TO_CODE: Record<string, string> = {
  "$": "USD",
  "€": "EUR",
  "£": "GBP",
  "₹": "INR",
  "USD": "USD",
  "EUR": "EUR",
  "GBP": "GBP",
  "CAD": "CAD",
  "AUD": "AUD",
  "INR": "INR",
};

function findSpan(
  pageText: string,
  snippet: string,
  hintIndex?: number,
): { start: number | null; end: number | null } {
  if (!snippet) return { start: null, end: null };
  const idx =
    hintIndex !== undefined && hintIndex >= 0
      ? pageText.indexOf(snippet, Math.max(0, hintIndex - 8))
      : pageText.indexOf(snippet);
  if (idx === -1) return { start: null, end: null };
  return { start: idx, end: idx + snippet.length };
}

function pageConfidence(page: ExtractedPageInput): number | null {
  if (typeof page.confidence !== "number" || !Number.isFinite(page.confidence)) {
    return null;
  }
  const normalized = Math.max(0, Math.min(100, page.confidence)) / 100;
  return Number(normalized.toFixed(3));
}

function lineAround(pageText: string, matchIndex: number): string {
  const lineStart = pageText.lastIndexOf("\n", matchIndex) + 1;
  const lineEndRaw = pageText.indexOf("\n", matchIndex);
  const lineEnd = lineEndRaw === -1 ? pageText.length : lineEndRaw;
  return pageText.slice(lineStart, lineEnd).trim().slice(0, 260);
}

function analyzeNumericDateAmbiguity(raw: string): {
  isAmbiguous: boolean;
  normalised: string | null;
  prompt: string | null;
  options: string[] | null;
} {
  // Check ISO date YYYY-MM-DD (unambiguous)
  const iso = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) {
    const [, y, m, d] = iso;
    const mm = m.padStart(2, "0");
    const dd = d.padStart(2, "0");
    return {
      isAmbiguous: false,
      normalised: `${y}-${mm}-${dd}`,
      prompt: null,
      options: null,
    };
  }

  // Check slash/dash numeric date: A/B/YYYY
  const slash = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (slash) {
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const y = slash[3];
    if (a >= 1 && a <= 12 && b >= 1 && b <= 12 && a !== b) {
      const ddMm = `${y}-${String(b).padStart(2, "0")}-${String(a).padStart(2, "0")}`;
      const mmDd = `${y}-${String(a).padStart(2, "0")}-${String(b).padStart(2, "0")}`;
      return {
        isAmbiguous: true,
        normalised: null,
        prompt: `Date "${raw}" is ambiguous. Choose whether it is DD/MM/YYYY or MM/DD/YYYY.`,
        options: [ddMm, mmDd],
      };
    }
    if (a > 12 && b >= 1 && b <= 12) {
      return {
        isAmbiguous: false,
        normalised: `${y}-${String(b).padStart(2, "0")}-${String(a).padStart(2, "0")}`,
        prompt: null,
        options: null,
      };
    }
    if (b > 12 && a >= 1 && a <= 12) {
      return {
        isAmbiguous: false,
        normalised: `${y}-${String(a).padStart(2, "0")}-${String(b).padStart(2, "0")}`,
        prompt: null,
        options: null,
      };
    }
  }

  return {
    isAmbiguous: false,
    normalised: null,
    prompt: null,
    options: null,
  };
}

function collectRegexHits(
  pages: ExtractedPageInput[],
  regex: RegExp,
  options?: {
    transform?: (match: RegExpExecArray) => {
      rawValue: string;
      normalisedValue?: string | null;
      isAmbiguous?: boolean;
      clarificationPrompt?: string | null;
      clarificationOptions?: string[] | null;
    } | null;
    maxHits?: number;
  },
): MatchHit[] {
  const hits: MatchHit[] = [];
  const maxHits = options?.maxHits ?? 4;

  for (const page of pages) {
    const flags = regex.flags.includes("g") ? regex.flags : `${regex.flags}g`;
    const clone = new RegExp(regex.source, flags);
    let match: RegExpExecArray | null;

    while ((match = clone.exec(page.text)) !== null) {
      const transformed = options?.transform
        ? options.transform(match)
        : { rawValue: (match[1] ?? match[0]).trim() };

      if (!transformed || !transformed.rawValue) continue;

      const sourceText = lineAround(page.text, match.index);
      const span = findSpan(page.text, transformed.rawValue, match.index);

      hits.push({
        rawValue: transformed.rawValue,
        normalisedValue: transformed.normalisedValue ?? null,
        sourceText: sourceText || match[0].trim(),
        pageNumber: page.pageNumber,
        characterStart: span.start,
        characterEnd: span.end,
        extractionMethod: page.method,
        confidence: pageConfidence(page),
        isAmbiguous: transformed.isAmbiguous ?? false,
        clarificationPrompt: transformed.clarificationPrompt ?? null,
        clarificationOptions: transformed.clarificationOptions ?? null,
      });

      if (hits.length >= maxHits) return hits;
    }
  }

  return hits;
}

function toCandidate(
  fieldName: CandidateFieldName,
  hits: MatchHit[],
): ExtractedFieldCandidate | null {
  if (hits.length === 0) return null;

  const uniqueValues = Array.from(
    new Set(hits.map((h) => h.rawValue.trim()).filter(Boolean)),
  );
  const first = hits[0];
  const hasConflict = uniqueValues.length > 1;
  const isAmbiguous = Boolean(first.isAmbiguous);

  return {
    fieldName,
    rawValue: first.rawValue,
    normalisedValue: hasConflict ? null : first.normalisedValue,
    sourceText: first.sourceText,
    pageNumber: first.pageNumber,
    characterStart: first.characterStart,
    characterEnd: first.characterEnd,
    extractionMethod: first.extractionMethod,
    confidence: first.confidence,
    reviewStatus: hasConflict || isAmbiguous ? "conflicting" : "pending",
    isAmbiguous: hasConflict || isAmbiguous,
    clarificationPrompt: hasConflict
      ? `Multiple candidate values were found (${uniqueValues.slice(0, 3).join(", ")}). Select or enter the correct value.`
      : first.clarificationPrompt ?? null,
    clarificationOptions: hasConflict
      ? uniqueValues.slice(0, 4)
      : first.clarificationOptions ?? null,
  };
}

const DATE_PATTERN_PART =
  "(?:\\d{4}[-/]\\d{1,2}[-/]\\d{1,2}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{4}|\\d{1,2}\\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?\\s+\\d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?\\s+\\d{1,2},?\\s+\\d{4})";

/**
 * Deterministic rule-based extraction provider.
 * Designed behind `ExtractionProvider` so OpenRouter LLM extraction can be
 * swapped or layered in cleanly without changing API routes or UI contracts.
 */
export const deterministicRuleExtractor: ExtractionProvider = {
  name: "deterministic-rules-v1",

  async extract({ documentType, pages }): Promise<ExtractionResult> {
    const nonEmptyPages = pages.filter((p) => p.text.trim().length > 0);
    const hitsByField = new Map<CandidateFieldName, MatchHit[]>();

    // 1. Merchant (explicit label or clean first header line on receipts/invoices)
    let merchantHits = collectRegexHits(
      nonEmptyPages,
      /(?:merchant|seller|vendor|sold\s+by|store|company)\s*[:\-]\s*([^\n\r]{2,80})/i,
      { maxHits: 2 },
    );
    if (
      merchantHits.length === 0 &&
      (documentType === "purchase-receipt" ||
        documentType === "invoice" ||
        documentType === "warranty-card")
    ) {
      const firstPage = nonEmptyPages[0];
      if (firstPage) {
        const lines = firstPage.text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.length >= 3 && l.length <= 60 && !/^[\d\W]+$/.test(l));
        const candidate = lines.find(
          (l) => !/^(receipt|invoice|tax\s+invoice|warranty|order\s+summary|page\s+\d+)/i.test(l),
        );
        if (candidate) {
          const span = findSpan(firstPage.text, candidate);
          merchantHits = [
            {
              rawValue: candidate,
              normalisedValue: null,
              sourceText: candidate,
              pageNumber: firstPage.pageNumber,
              characterStart: span.start,
              characterEnd: span.end,
              extractionMethod: firstPage.method,
              confidence: pageConfidence(firstPage),
            },
          ];
        }
      }
    }
    hitsByField.set("merchant", merchantHits);

    // 2. Product name
    hitsByField.set(
      "product_name",
      collectRegexHits(
        nonEmptyPages,
        /(?:product(?:\s+name)?|item(?:\s+name)?|model(?:\s+name|\s+number)?|description)\s*[:\-]\s*([^\n\r]{2,100})/i,
        { maxHits: 3 },
      ),
    );

    // 3. Invoice number
    hitsByField.set(
      "invoice_number",
      collectRegexHits(
        nonEmptyPages,
        /(?:invoice|receipt|order)\s*(?:no\.?|number|#)\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-/]{2,40})/i,
        { maxHits: 3 },
      ),
    );

    // 4. Purchase date (raw)
    hitsByField.set(
      "purchase_date",
      collectRegexHits(
        nonEmptyPages,
        new RegExp(
          `(?:purchase\\s+date|date\\s+of\\s+purchase|invoice\\s+date|order\\s+date|date)\\s*[:\\-]?\\s*(${DATE_PATTERN_PART})`,
          "i",
        ),
        {
          maxHits: 3,
          transform: (m) => {
            const raw = m[1].trim();
            const info = analyzeNumericDateAmbiguity(raw);
            return {
              rawValue: raw,
              normalisedValue: info.normalised,
              isAmbiguous: info.isAmbiguous,
              clarificationPrompt: info.prompt,
              clarificationOptions: info.options,
            };
          },
        },
      ),
    );

    // 5. Amount (raw) & 6. Currency (raw)
    const amountHits = collectRegexHits(
      nonEmptyPages,
      /(?:grand\s+total|amount\s+paid|total\s+paid|total\s+amount|total)\s*[:\-]?\s*(USD|EUR|GBP|CAD|AUD|INR|\$|€|£|₹)?\s*([\d,]+\.\d{2})/i,
      {
        maxHits: 3,
        transform: (m) => {
          const val = m[2].replace(/\s+/g, "").trim();
          return {
            rawValue: val,
            normalisedValue: val.replace(/,/g, ""),
          };
        },
      },
    );
    hitsByField.set("amount", amountHits);

    const currencyHits = collectRegexHits(
      nonEmptyPages,
      /(?:currency\s*[:\-]?\s*(USD|EUR|GBP|CAD|AUD|INR)|(USD|EUR|GBP|CAD|AUD|INR|\$|€|£|₹)\s*[\d,]+\.\d{2})/i,
      {
        maxHits: 3,
        transform: (m) => {
          const token = (m[1] ?? m[2] ?? "").trim();
          if (!token) return null;
          return {
            rawValue: token,
            normalisedValue: CURRENCY_SYMBOL_TO_CODE[token.toUpperCase()] ?? CURRENCY_SYMBOL_TO_CODE[token] ?? null,
          };
        },
      },
    );
    hitsByField.set("currency", currencyHits);

    // 7. Warranty duration wording
    hitsByField.set(
      "warranty_duration",
      collectRegexHits(
        nonEmptyPages,
        /(\b\d{1,3}\s*[-–]?\s*(?:month|months|year|years|yr|yrs)\s+(?:limited\s+|manufacturer\s+|extended\s+)?warranty\b|\bwarranty(?:\s+period)?\s*[:\-]\s*\d{1,3}\s*(?:month|months|year|years|yr|yrs)\b)/i,
        { maxHits: 3 },
      ),
    );

    // 8. Warranty coverage wording
    hitsByField.set(
      "warranty_coverage",
      collectRegexHits(
        nonEmptyPages,
        /(?:coverage|covered\s+under\s+warranty|warranty\s+covers)\s*[:\-]?\s*([^\n\r.]{5,180})/i,
        { maxHits: 2 },
      ),
    );

    // 9. Warranty start condition
    hitsByField.set(
      "warranty_start_condition",
      collectRegexHits(
        nonEmptyPages,
        /(?:starts?\s+from|begins?\s+on|effective\s+from|valid\s+from)\s+(?:the\s+)?([^\n\r.]{4,120})/i,
        { maxHits: 2 },
      ),
    );

    // 10. Subscription provider
    hitsByField.set(
      "subscription_provider",
      collectRegexHits(
        nonEmptyPages,
        /(?:provider|subscription\s+service|plan\s+provider|billed\s+by)\s*[:\-]\s*([^\n\r]{2,80})/i,
        { maxHits: 2 },
      ),
    );

    // 11. Billing amount
    hitsByField.set(
      "billing_amount",
      collectRegexHits(
        nonEmptyPages,
        /(?:billing\s+amount|renewal\s+(?:price|amount|fee)|subscription\s+fee|recurring\s+(?:charge|amount))\s*[:\-]?\s*((?:USD|EUR|GBP|CAD|AUD|INR|\$|€|£|₹)?\s*[\d,]+\.\d{2}(?:\s*\/\s*(?:mo|month|yr|year))?)/i,
        { maxHits: 3 },
      ),
    );

    // 12. Billing interval wording
    hitsByField.set(
      "billing_interval",
      collectRegexHits(
        nonEmptyPages,
        /(?:billing\s+(?:cycle|interval|frequency)|billed)\s*[:\-]?\s*(weekly|monthly|quarterly|annually|yearly|every\s+\d+\s*(?:month|months|year|years|day|days))/i,
        { maxHits: 3 },
      ),
    );

    // 13. Next renewal date (raw)
    hitsByField.set(
      "next_renewal_date",
      collectRegexHits(
        nonEmptyPages,
        new RegExp(
          `(?:next\\s+renewal(?:\\s+date)?|renews?(?:\\s+on)?|next\\s+billing\\s+date)\\s*[:\\-]?\\s*(${DATE_PATTERN_PART})`,
          "i",
        ),
        {
          maxHits: 3,
          transform: (m) => {
            const raw = m[1].trim();
            const info = analyzeNumericDateAmbiguity(raw);
            return {
              rawValue: raw,
              normalisedValue: info.normalised,
              isAmbiguous: info.isAmbiguous,
              clarificationPrompt: info.prompt,
              clarificationOptions: info.options,
            };
          },
        },
      ),
    );

    // 14. Cancellation terms wording
    hitsByField.set(
      "cancellation_terms",
      collectRegexHits(
        nonEmptyPages,
        /(?:cancel(?:lation)?\s+(?:policy|terms|notice|deadline)|to\s+cancel[^\n\r.]{0,20})[:\-]?\s*([^\n\r]{8,200})/i,
        { maxHits: 2 },
      ),
    );

    const fields = Object.fromEntries(
      CANDIDATE_FIELD_NAMES.map((name) => [name, null]),
    ) as Record<CandidateFieldName, string | null>;

    const evidence: ExtractedFieldCandidate[] = [];

    for (const name of CANDIDATE_FIELD_NAMES) {
      const candidate = toCandidate(name, hitsByField.get(name) ?? []);
      if (candidate) {
        fields[name] = candidate.rawValue;
        evidence.push(candidate);
      }
    }

    return {
      providerName: this.name,
      fields,
      evidence,
    };
  },
};
