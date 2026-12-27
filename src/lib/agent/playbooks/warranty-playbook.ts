import "server-only";

import type { UserIntentKey } from "@/lib/ai/decision-schemas";
import {
  COVERAGE_DISTINCTION_NOTE,
  formatDateForDisplay,
} from "@/lib/rules";
import type { AgentStateTracker } from "../state-machine";
import {
  toolCalculateWarrantyStatus,
  toolCreateCase,
  toolCreateClaimDraft,
  toolGetAssetEvidence,
  toolGetUserVault,
  toolRequestClarification,
  type ToolContext,
} from "../tool-registry";
import type {
  AgentClarificationRequest,
  AgentDraftSummary,
  AgentEvidencePreview,
  AgentExecutionEvent,
  RegisteredToolName,
} from "../types";

function makeEvent(
  stage: AgentExecutionEvent["stage"],
  label: string,
  detail: string,
  durationMs: number,
  status: AgentExecutionEvent["status"] = "done",
  tool?: RegisteredToolName,
): AgentExecutionEvent {
  return {
    id: `${stage}-${tool ?? "step"}-${Math.random().toString(36).slice(2, 8)}`,
    stage,
    label,
    status,
    tool,
    detail,
    durationMs: Math.round(durationMs),
    at: new Date().toISOString(),
  };
}

function looksLikeDefectReport(message: string): boolean {
  return /stopped|broken|not work|doesn'?t work|fault|defect|no sound|dead|crack|issue|claim|repair|replace/i.test(
    message,
  );
}

export async function runWarrantyPlaybook(params: {
  ctx: ToolContext;
  tracker: AgentStateTracker;
  intentKey: UserIntentKey;
  message: string;
  selectedVaultItemId?: string | null;
}): Promise<{
  summary: string;
  events: AgentExecutionEvent[];
  toolsRun: RegisteredToolName[];
  evidence: AgentEvidencePreview[];
  clarification: AgentClarificationRequest | null;
  createdCase: { id: string; caseType: string; status: string } | null;
  createdDraft: AgentDraftSummary | null;
}> {
  const { ctx, tracker } = params;
  const events: AgentExecutionEvent[] = [];
  const toolsRun: RegisteredToolName[] = [];
  const evidence: AgentEvidencePreview[] = [];

  // Step 2: Search ownership vault for products.
  const tVault = performance.now();
  const vaultRes = await toolGetUserVault(ctx, {
    itemType: "product",
    query: params.message,
    selectedVaultItemId: params.selectedVaultItemId ?? null,
  });
  toolsRun.push("get_user_vault");
  tracker.transition("CONTEXT_RETRIEVED");

  if (!vaultRes.ok) {
    events.push(
      makeEvent(
        "CONTEXT_RETRIEVED",
        "Vault search failed",
        vaultRes.message,
        performance.now() - tVault,
        "failed",
        "get_user_vault",
      ),
    );
    tracker.fail();
    return {
      summary: vaultRes.message,
      events,
      toolsRun,
      evidence,
      clarification: null,
      createdCase: null,
      createdDraft: null,
    };
  }

  const matches = vaultRes.data.matchedItems;

  // No matching products
  if (matches.length === 0) {
    events.push(
      makeEvent(
        "CONTEXT_RETRIEVED",
        "No matching product found",
        "0 products matched your request in My Vault.",
        performance.now() - tVault,
        "waiting",
        "get_user_vault",
      ),
    );
    const clarRes = await toolRequestClarification(ctx, {
      id: "no-product-match",
      title: "Which product should I check?",
      question:
        "I couldn't find a matching product in your vault. Add the product or upload its purchase receipt/warranty card first.",
      missingFields: ["product_record"],
      href: "/vault",
      cta: "Open My Vault",
    });
    toolsRun.push("request_clarification");
    tracker.transition("NEEDS_INFORMATION");
    return {
      summary:
        "I couldn't find a matching product in your vault yet. Add it in My Vault or upload a receipt in Documents, then retry.",
      events,
      toolsRun,
      evidence,
      clarification: clarRes.ok ? clarRes.data : null,
      createdCase: null,
      createdDraft: null,
    };
  }

  // Step 3: Multiple products match — pause and ask user to choose!
  if (matches.length > 1 && !params.selectedVaultItemId) {
    events.push(
      makeEvent(
        "CONTEXT_RETRIEVED",
        "Multiple products matched",
        `Found ${matches.length} possible products — waiting for you to select one.`,
        performance.now() - tVault,
        "waiting",
        "get_user_vault",
      ),
    );
    const candidates = matches.slice(0, 6).map((item) => ({
      id: item.id,
      name: item.name,
      itemType: item.item_type,
      merchant: item.merchant,
      status: item.status,
      readinessLabel:
        vaultRes.data.evaluationsById[item.id]?.readiness.label ??
        "MISSING INFORMATION",
    }));
    const clarRes = await toolRequestClarification(ctx, {
      id: "select-product",
      title: "Select the product to inspect",
      question:
        "Multiple products match your request. Pick the exact product below so I can verify its invoice, warranty card, and dates.",
      missingFields: ["selected_product"],
      candidates,
    });
    toolsRun.push("request_clarification");
    tracker.transition("NEEDS_INFORMATION");
    return {
      summary: `Found ${matches.length} matching products. Select one below to check its warranty evidence and prepare a draft if eligible.`,
      events,
      toolsRun,
      evidence,
      clarification: clarRes.ok ? clarRes.data : null,
      createdCase: null,
      createdDraft: null,
    };
  }

  const target = matches[0];
  events.push(
    makeEvent(
      "CONTEXT_RETRIEVED",
      "Product identified",
      `${target.name}${target.merchant ? ` (${target.merchant})` : ""}`,
      performance.now() - tVault,
      "done",
      "get_user_vault",
    ),
  );

  // Steps 4–5: Retrieve purchase invoice, warranty card, and confirmed terms.
  const tEv = performance.now();
  const assetRes = await toolGetAssetEvidence(ctx, { vaultItemId: target.id });
  toolsRun.push("get_asset_evidence");
  if (!assetRes.ok) {
    events.push(
      makeEvent(
        "EVIDENCE_CHECKED",
        "Evidence retrieval failed",
        assetRes.message,
        performance.now() - tEv,
        "failed",
        "get_asset_evidence",
      ),
    );
    tracker.fail();
    return {
      summary: assetRes.message,
      events,
      toolsRun,
      evidence,
      clarification: null,
      createdCase: null,
      createdDraft: null,
    };
  }

  const { documents, evidence: evRows, item } = assetRes.data;
  const invoiceDocs = documents.filter(
    (d) => d.document_type === "purchase-receipt" || d.document_type === "invoice",
  );
  const warrantyDocs = documents.filter(
    (d) =>
      d.document_type === "warranty-card" ||
      d.document_type === "warranty-policy",
  );

  events.push(
    makeEvent(
      "EVIDENCE_CHECKED",
      invoiceDocs.length > 0
        ? "Purchase document retrieved"
        : "No purchase document linked",
      invoiceDocs.length > 0
        ? invoiceDocs.map((d) => d.file_name).join(", ")
        : "No invoice or receipt linked to this product yet.",
      performance.now() - tEv,
      invoiceDocs.length > 0 ? "done" : "waiting",
      "get_asset_evidence",
    ),
  );

  events.push(
    makeEvent(
      "EVIDENCE_CHECKED",
      warrantyDocs.length > 0
        ? "Warranty evidence checked"
        : "No warranty card linked",
      warrantyDocs.length > 0
        ? warrantyDocs.map((d) => d.file_name).join(", ")
        : `${evRows.length} total evidence row(s) inspected.`,
      0,
      warrantyDocs.length > 0 ? "done" : "waiting",
      "get_asset_evidence",
    ),
  );

  // Build clickable evidence previews.
  evidence.push({
    id: `vault-${item.id}`,
    kind: "vault_item",
    title: item.name,
    detail: `Purchase: ${formatDateForDisplay(item.purchase_date, ctx.timezone)} · Duration: ${item.warranty_duration_months !== null ? `${item.warranty_duration_months} mo` : "missing"}`,
    status: assetRes.data.evaluation.readiness.label,
    href: `/vault/${item.id}`,
  });
  for (const doc of documents.slice(0, 4)) {
    evidence.push({
      id: `doc-${doc.id}`,
      kind: "document",
      title: doc.file_name,
      detail: `${doc.document_type} · ${doc.processing_status}`,
      status: doc.processing_status,
      href: `/documents/${doc.id}`,
    });
  }
  for (const row of evRows.slice(0, 4)) {
    evidence.push({
      id: `ev-${row.id}`,
      kind: "evidence",
      title: `${row.field_name}`,
      detail: row.source_text ?? row.normalised_value ?? row.raw_value ?? "—",
      status:
        row.review_status === "confirmed"
          ? row.extraction_method === "manual"
            ? "USER_PROVIDED"
            : "VERIFIED"
          : row.review_status === "conflicting"
            ? "CONFLICT"
            : "NEEDS_REVIEW",
      href: `/documents/${row.document_id}`,
      pageNumber: row.page_number,
      span:
        row.character_start !== null && row.character_end !== null
          ? [row.character_start, row.character_end]
          : null,
    });
  }

  tracker.transition("EVIDENCE_CHECKED");

  // Step 6: Run deterministic calculate_warranty_status().
  const tCalc = performance.now();
  const calcRes = await toolCalculateWarrantyStatus(ctx, {
    vaultItemId: item.id,
  });
  toolsRun.push("calculate_warranty_status");

  if (!calcRes.ok) {
    events.push(
      makeEvent(
        "EVIDENCE_CHECKED",
        "Warranty calculation failed",
        calcRes.message,
        performance.now() - tCalc,
        "failed",
        "calculate_warranty_status",
      ),
    );
    tracker.fail();
    return {
      summary: calcRes.message,
      events,
      toolsRun,
      evidence,
      clarification: null,
      createdCase: null,
      createdDraft: null,
    };
  }

  const warranty = calcRes.data;
  events.push(
    makeEvent(
      "EVIDENCE_CHECKED",
      "Warranty period calculated",
      calcRes.summary,
      performance.now() - tCalc,
      warranty.status === "unknown" ? "waiting" : "done",
      "calculate_warranty_status",
    ),
  );

  // Steps 7–8: If essential info is missing/unconfirmed, pause and request clarification.
  if (warranty.status === "unknown") {
    const clarRes = await toolRequestClarification(ctx, {
      id: `missing-warranty-${item.id}`,
      title: `Missing confirmed terms for ${item.name}`,
      question:
        `I cannot calculate the warranty period yet because these fields are missing or unconfirmed: ${warranty.missingFields.join(", ")}. Confirm them on the product detail page or upload the warranty card.`,
      missingFields: warranty.missingFields,
      href: `/vault/${item.id}`,
      cta: "Review product details",
    });
    toolsRun.push("request_clarification");
    tracker.transition("NEEDS_INFORMATION");
    events.push(
      makeEvent(
        "NEEDS_INFORMATION",
        "Waiting for missing warranty terms",
        `Missing/unconfirmed: ${warranty.missingFields.join(", ")}`,
        0,
        "waiting",
        "request_clarification",
      ),
    );
    return {
      summary: `${item.name}: Warranty period is UNKNOWN. Missing or unconfirmed: ${warranty.missingFields.join(", ")}. ${warranty.reasons[0] ?? ""}`.trim(),
      events,
      toolsRun,
      evidence,
      clarification: clarRes.ok ? clarRes.data : null,
      createdCase: null,
      createdDraft: null,
    };
  }

  const wantsDraft =
    params.intentKey === "claim_draft" || looksLikeDefectReport(params.message);

  // Read-only warranty check without defect/claim request.
  if (!wantsDraft) {
    tracker.transition("COMPLETED");
    return {
      summary:
        warranty.status === "within_period"
          ? `${item.name} is WITHIN its stated warranty period until ${formatDateForDisplay(warranty.expiryDate, ctx.timezone)} (${warranty.daysRemaining} day(s) remaining). ${COVERAGE_DISTINCTION_NOTE}`
          : `${item.name}'s stated warranty period ended on ${formatDateForDisplay(warranty.expiryDate, ctx.timezone)}. You may still ask support about paid service or goodwill options.`,
      events,
      toolsRun,
      evidence,
      clarification: null,
      createdCase: null,
      createdDraft: null,
    };
  }

  // Steps 9–10: Create case & prepare claim draft from confirmed facts.
  tracker.transition("READY_FOR_DRAFT");

  const tCase = performance.now();
  const caseRes = await toolCreateCase(ctx, {
    vaultItemId: item.id,
    caseType: "warranty_claim",
    issueDescription: params.message,
  });
  toolsRun.push("create_case");

  const createdCase = caseRes.ok
    ? {
        id: caseRes.data.id,
        caseType: caseRes.data.case_type,
        status: caseRes.data.status,
      }
    : null;

  events.push(
    makeEvent(
      "READY_FOR_DRAFT",
      caseRes.ok ? "Issue case recorded" : "Case creation failed",
      caseRes.ok ? caseRes.summary : caseRes.message,
      performance.now() - tCase,
      caseRes.ok ? "done" : "failed",
      "create_case",
    ),
  );

  const tDraft = performance.now();
  const draftRes = await toolCreateClaimDraft(ctx, {
    vaultItemId: item.id,
    caseId: createdCase?.id ?? null,
    issueDescription: params.message,
  });
  toolsRun.push("create_claim_draft");

  if (!draftRes.ok) {
    events.push(
      makeEvent(
        "READY_FOR_DRAFT",
        "Claim draft failed",
        draftRes.message,
        performance.now() - tDraft,
        "failed",
        "create_claim_draft",
      ),
    );
    tracker.fail();
    return {
      summary: `Evaluated warranty (${warranty.status}) for ${item.name}, but could not save the claim draft: ${draftRes.message}`,
      events,
      toolsRun,
      evidence,
      clarification: null,
      createdCase,
      createdDraft: null,
    };
  }

  tracker.transition("PENDING_APPROVAL");
  events.push(
    makeEvent(
      "PENDING_APPROVAL",
      "Claim draft prepared",
      draftRes.summary,
      performance.now() - tDraft,
      "done",
      "create_claim_draft",
    ),
  );
  events.push(
    makeEvent(
      "PENDING_APPROVAL",
      "Waiting for user review",
      "Review, edit, approve, or export the draft in Draft Center. Nothing was submitted automatically.",
      0,
      "waiting",
    ),
  );

  return {
    summary:
      warranty.status === "within_period"
        ? `${item.name} is within its stated warranty period until ${formatDateForDisplay(warranty.expiryDate, ctx.timezone)}. A warranty claim draft has been saved to Draft Center for your review (NOT submitted). ${COVERAGE_DISTINCTION_NOTE}`
        : `${item.name}'s stated warranty period ended on ${formatDateForDisplay(warranty.expiryDate, ctx.timezone)}. A service/claim inquiry draft has been saved to Draft Center for your review (NOT submitted).`,
    events,
    toolsRun,
    evidence,
    clarification: null,
    createdCase,
    createdDraft: {
      id: draftRes.data.id,
      vaultItemId: draftRes.data.vault_item_id,
      caseId: draftRes.data.case_id,
      draftType: draftRes.data.draft_type,
      subject: draftRes.data.subject,
      draftContent: draftRes.data.draft_content,
      status: draftRes.data.status,
    },
  };
}
