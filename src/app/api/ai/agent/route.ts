import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import * as z from "zod";

import { classifyUserIntent } from "@/lib/ai/decider";
import type { UserIntentKey } from "@/lib/ai/decision-schemas";
import { OpenRouterDeciderError } from "@/lib/ai/errors";
import { isOpenRouterConfigured } from "@/lib/ai/openrouter-client";
import {
  checkAgentRateLimit,
  recordAgentCall,
} from "@/lib/ai/rate-limiter";
import { daysBetween, formatDate } from "@/lib/format";
import type { Json } from "@/lib/supabase/database.types";
import { listDocuments } from "@/server/services/documents-service";
import { ServiceError } from "@/server/services/errors";
import { requireServiceUser } from "@/server/services/session";
import { listVaultItems } from "@/server/services/vault-service";
import {
  createAgentRun,
  listActionDrafts,
  listDeadlines,
  listEvidence,
} from "@/server/services/workspace-records-service";

const requestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, { error: "Enter a short question about your vault." })
    .max(1000, { error: "Keep prompts under 1,000 characters." }),
});

export interface AgentToolExecution {
  id: "vault_lookup" | "evidence_search" | "deadline_check" | "draft_builder";
  label: string;
  status: "ran" | "skipped";
  summary: string;
  rowCount: number;
  durationMs: number;
}

export interface AgentEvidenceItem {
  id: string;
  kind: "document" | "evidence" | "vault_item";
  title: string;
  detail: string;
  status: string;
  href: string;
  pageNumber?: number | null;
  span?: [number, number] | null;
}

export interface AgentClarificationCard {
  id: string;
  title: string;
  description: string;
  href: string;
  cta: string;
}

function inferLocalFallbackIntent(message: string): UserIntentKey {
  const lower = message.toLowerCase();
  if (/cancel/.test(lower)) return "cancellation_draft";
  if (/claim/.test(lower)) return "claim_draft";
  if (/renew|subscription|billing/.test(lower)) return "renewal_query";
  if (/document|receipt|upload|find|missing.*doc/.test(lower)) {
    return "document_lookup";
  }
  if (/remind/.test(lower)) return "create_reminder";
  if (/warrant/.test(lower)) return "warranty_check";
  return "general_help";
}

/**
 * Authenticated, rate-limited interactive AI Agent endpoint.
 * - Makes AT MOST 1 single Perplexity Decider V1.3 call per turn (`maxAttempts: 1`)
 *   behind a per-user cooldown (10s) and sliding window (5/min, 20/hr).
 * - Never fabricates reasoning or tool runs: runs real Supabase RLS queries
 *   and constructs a strictly grounded response from the user's own rows.
 * - Never mutates vault items, documents, evidence, or drafts automatically.
 */
export async function POST(request: NextRequest) {
  const requestStart = performance.now();

  try {
    const user = await requireServiceUser();

    const body = await request.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid prompt.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const message = parsed.data.message;
    const rateCheck = checkAgentRateLimit(user.id);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: rateCheck.reason,
          code: "RATE_LIMITED",
          retryAfterSeconds: rateCheck.retryAfterSeconds,
          cooldownSeconds: rateCheck.cooldownSeconds,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateCheck.retryAfterSeconds),
          },
        },
      );
    }

    // 1. Single-shot Decider intent + cancellation classification (never retries bursts).
    let aiMode: "live" | "fallback" | "unconfigured" = "unconfigured";
    let model: string | null = null;
    let requestId: string | null = null;
    let intentKey: UserIntentKey = inferLocalFallbackIntent(message);
    let intentConfidence: number | null = null;
    let intentAnswered = false;
    let isCancellation: { answered: boolean; probabilityTrue: number | null } = {
      answered: false,
      probabilityTrue: null,
    };
    let aiWarning: string | null = null;

    if (isOpenRouterConfigured()) {
      recordAgentCall(user.id);
      try {
        const result = await classifyUserIntent(message, { maxAttempts: 1 });
        aiMode = "live";
        model = result.model;
        requestId = result.requestId;
        isCancellation = {
          answered: result.isCancellation.answered,
          probabilityTrue: result.isCancellation.probabilityTrue,
        };
        if (
          result.intent.status === "answered" &&
          result.intent.type === "choice" &&
          result.intentKey
        ) {
          intentKey = result.intentKey;
          intentConfidence = result.intent.confidence;
          intentAnswered = true;
        } else {
          aiWarning =
            "Decider returned an unanswered intent; used keyword routing to inspect your records safely.";
        }
      } catch (err) {
        aiMode = "fallback";
        if (err instanceof OpenRouterDeciderError) {
          aiWarning =
            err.code === "RATE_LIMITED"
              ? "OpenRouter free tier is currently rate-limited (429). Your real vault records were still queried below without waiting."
              : `${err.code}: ${err.message} Falling back to direct vault lookup.`;
        } else {
          aiWarning =
            "OpenRouter could not be reached. Your real vault records were still queried below.";
        }
      }
    } else {
      aiWarning =
        "OPENROUTER_API_KEY is not configured. Ran direct Supabase lookup only.";
    }

    // 2. Real Supabase RLS tool lookups (never touches other users' records).
    const todayIso = new Date().toISOString().slice(0, 10);
    const tVault = performance.now();
    const [vaultItems, documents, evidenceRows, deadlines, drafts] =
      await Promise.all([
        listVaultItems(),
        listDocuments(),
        listEvidence(),
        listDeadlines(),
        listActionDrafts(),
      ]);
    const lookupMs = Math.round(performance.now() - tVault);

    const activeItems = vaultItems.filter((item) => item.status !== "archived");
    const products = activeItems.filter((i) => i.item_type === "product");
    const subscriptions = activeItems.filter(
      (i) => i.item_type === "subscription",
    );
    const vaultById = new Map(vaultItems.map((i) => [i.id, i]));
    const docsById = new Map(documents.map((d) => [d.id, d]));

    const missingWarrantyProducts = products.filter(
      (p) => !p.document_id || !p.warranty_expiry_date,
    );
    const upcomingRenewals = subscriptions.filter((s) => {
      if (s.status !== "active" || !s.next_renewal_date) return false;
      const days = daysBetween(todayIso, s.next_renewal_date);
      return days >= 0 && days <= 30;
    });
    const upcomingDeadlines = deadlines.filter((d) => d.status === "upcoming");
    const conflictingEvidence = evidenceRows.filter(
      (e) => e.review_status === "conflicting",
    );
    const needsReviewDocs = documents.filter(
      (d) =>
        d.processing_status === "NEEDS_REVIEW" ||
        d.processing_status === "OCR_FAILED",
    );

    const tools: AgentToolExecution[] = [
      {
        id: "vault_lookup",
        label: "Vault lookup",
        status: "ran",
        summary: `Read ${activeItems.length} active vault items (${products.length} products, ${subscriptions.length} subscriptions).`,
        rowCount: activeItems.length,
        durationMs: lookupMs,
      },
      {
        id: "evidence_search",
        label: "Document evidence search",
        status: "ran",
        summary: `Read ${documents.length} documents and ${evidenceRows.length} evidence rows.`,
        rowCount: documents.length + evidenceRows.length,
        durationMs: lookupMs,
      },
      {
        id: "deadline_check",
        label: "Timeline deadline check",
        status: "ran",
        summary: `Read ${upcomingDeadlines.length} upcoming deadlines and ${upcomingRenewals.length} renewals (next 30 days).`,
        rowCount: upcomingDeadlines.length + upcomingRenewals.length,
        durationMs: lookupMs,
      },
      {
        id: "draft_builder",
        label: "Draft builder",
        status: "skipped",
        summary: `Never executes automatically. ${drafts.length} saved drafts available in Draft Center.`,
        rowCount: drafts.length,
        durationMs: 0,
      },
    ];

    // 3. Build grounded summary + retrieved evidence + real clarification cards.
    const lines: string[] = [];
    const retrievedEvidence: AgentEvidenceItem[] = [];
    const clarifications: AgentClarificationCard[] = [];

    if (
      intentKey === "warranty_check" ||
      /missing.*warrant|warrant/i.test(message)
    ) {
      if (products.length === 0) {
        lines.push(
          "Your vault has no products yet. Add a product in My Vault or upload a receipt/warranty card in Documents.",
        );
      } else if (missingWarrantyProducts.length === 0) {
        lines.push(
          `All ${products.length} products in your vault have both a linked document and a warranty expiry date.`,
        );
      } else {
        lines.push(
          `${missingWarrantyProducts.length} of ${products.length} product(s) are missing a linked document or confirmed warranty expiry date: ${missingWarrantyProducts
            .slice(0, 5)
            .map((p) => p.name)
            .join(", ")}.`,
        );
        for (const p of missingWarrantyProducts.slice(0, 4)) {
          retrievedEvidence.push({
            id: `vault-${p.id}`,
            kind: "vault_item",
            title: p.name,
            detail: !p.document_id
              ? "Missing linked document"
              : "Missing warranty expiry date",
            status: p.status,
            href: "/vault",
          });
        }
      }
    } else if (
      intentKey === "renewal_query" ||
      intentKey === "cancellation_draft"
    ) {
      if (upcomingRenewals.length === 0) {
        lines.push(
          `No active subscriptions are scheduled to renew within 30 days (${subscriptions.length} subscription(s) tracked total).`,
        );
      } else {
        lines.push(
          `${upcomingRenewals.length} active subscription(s) renew within 30 days: ${upcomingRenewals
            .slice(0, 5)
            .map(
              (s) =>
                `${s.name} (${formatDate(s.next_renewal_date)}${s.amount !== null ? ` · ${s.currency} ${s.amount}` : ""})`,
            )
            .join("; ")}.`,
        );
        for (const s of upcomingRenewals.slice(0, 4)) {
          retrievedEvidence.push({
            id: `sub-${s.id}`,
            kind: "vault_item",
            title: s.name,
            detail: `Renews ${formatDate(s.next_renewal_date)}`,
            status: s.status,
            href: "/vault",
          });
        }
      }
      if (intentKey === "cancellation_draft") {
        lines.push(
          "XTrack never cancels subscriptions or sends requests automatically. Review drafts manually in Draft Center.",
        );
      }
    } else if (intentKey === "document_lookup") {
      if (documents.length === 0) {
        lines.push(
          "No documents are uploaded yet. Drop a PDF, JPG, or PNG in Documents to extract text and evidence.",
        );
      } else {
        lines.push(
          `Found ${documents.length} uploaded document(s) in your private vault (${needsReviewDocs.length} need review or failed OCR).`,
        );
      }
    } else if (intentKey === "claim_draft") {
      lines.push(
        `You have ${drafts.length} saved draft(s) in Draft Center and ${products.length} tracked product(s). XTrack never submits claims automatically.`,
      );
    } else if (intentKey === "create_reminder") {
      lines.push(
        `You have ${upcomingDeadlines.length} upcoming deadline(s) in Timeline. Automatic reminder creation is not enabled in this endpoint yet.`,
      );
    } else if (intentKey === "needs_clarification") {
      lines.push(
        "Your request was ambiguous. Specify a product, subscription, or document you want to inspect.",
      );
      clarifications.push({
        id: "intent-clarify",
        title: "Clarify what you want to check",
        description:
          "Mention whether you want to inspect warranty coverage, upcoming renewals, uploaded documents, or claim drafts.",
        href: "/vault",
        cta: "Browse My Vault",
      });
    } else {
      lines.push(
        `Your vault currently tracks ${activeItems.length} item(s), ${documents.length} document(s), ${upcomingDeadlines.length} upcoming deadline(s), and ${drafts.length} draft(s).`,
      );
    }

    // Add real documents needing review / OCR failure & conflicting evidence.
    for (const doc of needsReviewDocs.slice(0, 3)) {
      retrievedEvidence.push({
        id: `doc-${doc.id}`,
        kind: "document",
        title: doc.file_name,
        detail: `${doc.processing_status}${doc.extraction_method ? ` · ${doc.extraction_method}` : ""}`,
        status: doc.processing_status,
        href: `/documents/${doc.id}`,
      });
      if (clarifications.length < 3) {
        clarifications.push({
          id: `clarify-doc-${doc.id}`,
          title: `Review ${doc.file_name}`,
          description:
            doc.processing_status === "OCR_FAILED"
              ? doc.processing_error ?? "OCR failed — retry or upload a clearer scan."
              : "Unconfirmed extracted fields remain NEEDS_REVIEW until you confirm them.",
          href: `/documents/${doc.id}`,
          cta: "Open review",
        });
      }
    }

    for (const row of conflictingEvidence.slice(0, 3)) {
      const doc = docsById.get(row.document_id);
      const item = row.vault_item_id
        ? vaultById.get(row.vault_item_id)
        : undefined;
      retrievedEvidence.push({
        id: `ev-${row.id}`,
        kind: "evidence",
        title: `${item?.name ?? doc?.file_name ?? "Evidence"} · ${row.field_name}`,
        detail: row.source_text ?? row.raw_value ?? "Conflicting value",
        status: row.review_status,
        href: `/documents/${row.document_id}`,
        pageNumber: row.page_number,
        span:
          row.character_start !== null && row.character_end !== null
            ? [row.character_start, row.character_end]
            : null,
      });
      if (clarifications.length < 4) {
        clarifications.push({
          id: `clarify-ev-${row.id}`,
          title: `Clarify ${row.field_name}`,
          description:
            row.clarification_prompt ??
            "Conflicting or ambiguous value detected. Confirm in document review.",
          href: `/documents/${row.document_id}`,
          cta: "Resolve in review",
        });
      }
    }

    const totalMs = Math.round(performance.now() - requestStart);

    // Best-effort audit log into `agent_runs` (no fabricated reasoning).
    try {
      await createAgentRun({
        intent: intentKey,
        status: "completed",
        executionSteps: tools.map((t) => ({
          id: t.id,
          status: t.status,
          rowCount: t.rowCount,
          durationMs: t.durationMs,
        })) as unknown as Json[],
        decisionResults: {
          aiMode,
          model,
          requestId,
          intentKey,
          intentAnswered,
          intentConfidence,
          isCancellation,
        } as unknown as Record<string, Json | undefined>,
      });
      revalidatePath("/agent");
      revalidatePath("/overview");
    } catch {
      // Never block returning read-only results if audit insert fails.
    }

    return NextResponse.json(
      {
        aiMode,
        model,
        requestId,
        intentKey,
        intentAnswered,
        intentConfidence,
        isCancellation,
        aiWarning,
        summary: lines.join(" "),
        tools,
        evidence: retrievedEvidence,
        clarifications,
        durationMs: totalMs,
        cooldownSeconds: rateCheck.cooldownSeconds,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { error: "Unable to process agent request.", code: "AGENT_ERROR" },
      { status: 500 },
    );
  }
}
