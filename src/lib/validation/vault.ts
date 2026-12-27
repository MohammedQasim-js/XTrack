import * as z from "zod";

import { parseDateInput } from "@/lib/rules/dates";

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

/**
 * Validates optional calendar dates strictly:
 * - Preserves empty as null
 * - Rejects invalid dates (e.g. 2026-02-30)
 * - Refuses to guess ambiguous numeric dates (e.g. 03/04/2026) and surfaces a
 *   clear confirmation error asking the user to pick YYYY-MM-DD.
 */
const optionalCalendarDate = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;
    const parsed = parseDateInput(value);
    if (parsed.status === "empty") return null;
    if (parsed.status === "ambiguous") {
      ctx.addIssue({
        code: "custom",
        message:
          parsed.reason ??
          "Ambiguous date. Please confirm using YYYY-MM-DD format.",
      });
      return z.NEVER;
    }
    if (parsed.status !== "parsed" || !parsed.normalisedDate) {
      ctx.addIssue({
        code: "custom",
        message: parsed.reason ?? "Enter a valid calendar date (YYYY-MM-DD).",
      });
      return z.NEVER;
    }
    return parsed.normalisedDate;
  });

const optionalUuid = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || z.uuid().safeParse(value).success, {
    error: "Invalid document reference.",
  });

export const vaultItemTypeSchema = z.enum(["product", "subscription"]);
export const warrantyStartRuleSchema = z.enum([
  "purchase_date",
  "delivery_date",
  "registration_date",
  "custom",
]);
export const billingCycleSchema = z.enum([
  "weekly",
  "monthly",
  "quarterly",
  "half_yearly",
  "yearly",
  "custom",
]);
export const vaultItemStatusSchema = z.enum([
  "active",
  "expiring",
  "expired",
  "unconfirmed",
  "canceled",
  "archived",
]);

export const createVaultItemSchema = z.object({
  itemType: vaultItemTypeSchema,
  documentId: optionalUuid,
  name: z
    .string()
    .trim()
    .min(1, { error: "Item name is required." })
    .max(160, { error: "Item name must be 160 characters or fewer." }),
  merchant: optionalTrimmedString(160),
  category: optionalTrimmedString(80),
  amount: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((value) => {
      if (value === null || value === undefined || value === "") return null;
      const num = typeof value === "number" ? value : Number(value);
      return Number.isFinite(num) ? num : NaN;
    })
    .refine(
      (value) => value === null || (Number.isFinite(value) && value >= 0),
      {
        error: "Amount must be zero or a positive number.",
      },
    ),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, { error: "Use a 3-letter ISO currency code." })
    .default("USD"),
  purchaseDate: optionalCalendarDate,
  warrantyDurationMonths: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((value) => {
      if (value === null || value === undefined || value === "") return null;
      const num = typeof value === "number" ? value : Number(value);
      return Number.isInteger(num) ? num : NaN;
    })
    .refine(
      (value) =>
        value === null || (Number.isInteger(value) && value >= 0 && value <= 600),
      {
        error: "Warranty duration must be a whole number of months (0–600).",
      },
    ),
  warrantyStartRule: warrantyStartRuleSchema.nullable().optional(),
  warrantyExpiryDate: optionalCalendarDate,
  warrantyCoverageSummary: optionalTrimmedString(1000),
  billingCycle: billingCycleSchema.nullable().optional(),
  lastBillingDate: optionalCalendarDate,
  nextRenewalDate: optionalCalendarDate,
  cancellationTerms: optionalTrimmedString(1000),
  notes: optionalTrimmedString(2000),
  status: vaultItemStatusSchema.default("active"),
  /**
   * When true, marks newly supplied non-null fields in `field_provenance` as
   * explicitly confirmed `USER_PROVIDED` so deterministic rules may use them.
   * When false, fields without verified document evidence stay `NEEDS_REVIEW`.
   */
  confirmEnteredValues: z.boolean().default(false),
});

export const updateVaultItemSchema = createVaultItemSchema
  .partial()
  .extend({
    id: z.uuid({ error: "Invalid item ID." }),
  });

export const vaultItemIdSchema = z.uuid({ error: "Invalid item ID." });

export const confirmVaultFieldSchema = z.object({
  itemId: z.uuid({ error: "Invalid item ID." }),
  fieldName: z.enum([
    "name",
    "merchant",
    "category",
    "amount",
    "currency",
    "purchase_date",
    "warranty_duration_months",
    "warranty_start_rule",
    "warranty_coverage_summary",
    "billing_cycle",
    "last_billing_date",
    "next_renewal_date",
    "cancellation_terms",
  ]),
});

export type CreateVaultItemInput = z.infer<typeof createVaultItemSchema>;
export type UpdateVaultItemInput = z.infer<typeof updateVaultItemSchema>;
