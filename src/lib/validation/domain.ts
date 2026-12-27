import * as z from "zod";

export const createEvidenceSchema = z
  .object({
    documentId: z.uuid(),
    vaultItemId: z.uuid().nullable().optional(),
    fieldName: z.string().trim().min(1).max(120),
    rawValue: z.string().nullable().optional(),
    normalisedValue: z.string().nullable().optional(),
    sourceText: z.string().nullable().optional(),
    pageNumber: z.number().int().positive().nullable().optional(),
    characterStart: z.number().int().nonnegative().nullable().optional(),
    characterEnd: z.number().int().nonnegative().nullable().optional(),
    confidence: z.number().min(0).max(1).nullable().optional(),
    reviewStatus: z
      .enum(["pending", "confirmed", "rejected", "conflicting"])
      .default("pending"),
    extractionModel: z.string().trim().max(120).nullable().optional(),
  })
  .refine(
    (data) =>
      data.characterStart == null ||
      data.characterEnd == null ||
      data.characterEnd >= data.characterStart,
    { error: "characterEnd must be greater than or equal to characterStart." },
  );

export const createDeadlineSchema = z.object({
  vaultItemId: z.uuid(),
  deadlineType: z.enum([
    "warranty_expiry",
    "subscription_renewal",
    "cancellation_deadline",
    "action_reminder",
  ]),
  dueAt: z.iso.datetime(),
  status: z
    .enum(["upcoming", "completed", "dismissed", "missed"])
    .default("upcoming"),
  sourceEvidenceId: z.uuid().nullable().optional(),
  origin: z.enum(["manual", "rules_engine"]).default("manual"),
  title: z.string().trim().max(180).nullable().optional(),
});

export const updateDeadlineStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["upcoming", "completed", "dismissed", "missed"]),
});

export const createCaseSchema = z.object({
  vaultItemId: z.uuid(),
  caseType: z.enum([
    "warranty_claim",
    "cancellation",
    "refund",
    "dispute",
    "other",
  ]),
  issueDescription: z.string().trim().min(1).max(4000),
  status: z.enum(["open", "in_review", "resolved", "closed"]).default("open"),
});

export const draftStatusSchema = z.enum([
  "DRAFTED",
  "PENDING_REVIEW",
  "EDITED",
  "APPROVED_FOR_EXPORT",
  "REJECTED",
  "EXPORTED",
]);

export const createActionDraftSchema = z.object({
  caseId: z.uuid().nullable().optional(),
  vaultItemId: z.uuid(),
  draftType: z.enum(["warranty_claim", "cancellation"]),
  subject: z.string().trim().min(1).max(240),
  draftContent: z.string().min(1).max(20000),
  status: draftStatusSchema.default("PENDING_REVIEW"),
  templateVersion: z.string().trim().max(80).default("v1"),
  originalSubject: z.string().trim().max(240).nullable().optional(),
  originalContent: z.string().max(20000).nullable().optional(),
  missingFields: z.array(z.string()).default([]),
  supportingEvidenceIds: z.array(z.string()).default([]),
});

export const updateActionDraftContentSchema = z.object({
  id: z.uuid(),
  subject: z.string().trim().min(1, { error: "Subject is required." }).max(240),
  draftContent: z.string().trim().min(1, { error: "Message body is required." }).max(20000),
});

export const updateActionDraftStatusSchema = z.object({
  id: z.uuid(),
  status: draftStatusSchema,
  approvedConfirmed: z.boolean().optional(),
});

export const agentRunStatusSchema = z.enum([
  "RECEIVED",
  "CLASSIFIED",
  "CONTEXT_RETRIEVED",
  "EVIDENCE_CHECKED",
  "NEEDS_INFORMATION",
  "READY_FOR_DRAFT",
  "PENDING_APPROVAL",
  "APPROVED_FOR_EXPORT",
  "EXPORTED",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
]);

export const createAgentRunSchema = z.object({
  intent: z.string().trim().min(1).max(200),
  executionSteps: z.array(z.unknown()).default([]),
  decisionResults: z.record(z.string(), z.unknown()).default({}),
  status: agentRunStatusSchema.default("RECEIVED"),
  lastSuccessfulStage: agentRunStatusSchema.nullable().optional(),
  errorCode: z.string().trim().max(120).nullable().optional(),
  errorMessage: z.string().trim().max(500).nullable().optional(),
  completedAt: z.iso.datetime().nullable().optional(),
});

export const updateAgentRunSchema = z.object({
  id: z.uuid(),
  intent: z.string().trim().min(1).max(200).optional(),
  executionSteps: z.array(z.unknown()).optional(),
  decisionResults: z.record(z.string(), z.unknown()).optional(),
  status: agentRunStatusSchema.optional(),
  lastSuccessfulStage: agentRunStatusSchema.nullable().optional(),
  errorCode: z.string().trim().max(120).nullable().optional(),
  errorMessage: z.string().trim().max(500).nullable().optional(),
  completedAt: z.iso.datetime().nullable().optional(),
});

export const createReminderEventSchema = z.object({
  deadlineId: z.uuid(),
  reminderKey: z.string().trim().min(1).max(160),
  reminderType: z
    .enum([
      "warranty_expiry_approaching",
      "subscription_renewal_approaching",
      "cancellation_action_required",
      "missing_document_information",
      "action_required",
    ])
    .default("action_required"),
  title: z.string().trim().max(240).nullable().optional(),
  scheduledFor: z.iso.datetime(),
  status: z
    .enum(["scheduled", "snoozed", "completed", "dismissed", "sent", "failed"])
    .default("scheduled"),
});

export const updateReminderEventStatusSchema = z.object({
  id: z.uuid(),
  action: z.enum(["complete", "dismiss", "snooze"]),
  snoozedUntil: z.iso.datetime().nullable().optional(),
});
