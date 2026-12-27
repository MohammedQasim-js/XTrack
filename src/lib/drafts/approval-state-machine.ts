/**
 * Explicit approval state machine for XTrack drafts.
 *
 * IMPORTANT: An EXPORTED draft is NEVER a submitted external request.
 */

export const DRAFT_APPROVAL_STATES = [
  "DRAFTED",
  "PENDING_REVIEW",
  "EDITED",
  "APPROVED_FOR_EXPORT",
  "REJECTED",
  "EXPORTED",
] as const;

export type DraftApprovalStatus = (typeof DRAFT_APPROVAL_STATES)[number];

export const ALLOWED_DRAFT_TRANSITIONS: Record<
  DraftApprovalStatus,
  readonly DraftApprovalStatus[]
> = {
  DRAFTED: ["PENDING_REVIEW", "EDITED", "REJECTED"],
  PENDING_REVIEW: ["EDITED", "APPROVED_FOR_EXPORT", "REJECTED"],
  EDITED: ["PENDING_REVIEW", "APPROVED_FOR_EXPORT", "REJECTED"],
  APPROVED_FOR_EXPORT: ["EXPORTED", "EDITED", "REJECTED"],
  REJECTED: ["EDITED", "PENDING_REVIEW"],
  // Re-editing an exported draft requires fresh review & approval before re-export.
  EXPORTED: ["EDITED"],
};

export function canTransitionDraftStatus(
  from: DraftApprovalStatus,
  to: DraftApprovalStatus,
): boolean {
  if (from === to) return false;
  return ALLOWED_DRAFT_TRANSITIONS[from].includes(to);
}

export function isDraftOpenForReview(status: string): boolean {
  return (
    status === "DRAFTED" ||
    status === "PENDING_REVIEW" ||
    status === "EDITED"
  );
}

export function canExportDraft(status: string): boolean {
  return status === "APPROVED_FOR_EXPORT" || status === "EXPORTED";
}

export const DRAFT_STATUS_LABELS: Record<DraftApprovalStatus, string> = {
  DRAFTED: "Drafted",
  PENDING_REVIEW: "Pending review",
  EDITED: "Edited",
  APPROVED_FOR_EXPORT: "Approved for export",
  REJECTED: "Rejected",
  EXPORTED: "Exported",
};
