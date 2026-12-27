import * as z from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || isoDateRegex.test(value), {
    error: "Use YYYY-MM-DD date format.",
  });

const optionalUuid = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine(
    (value) => value === null || z.uuid().safeParse(value).success,
    { error: "Invalid document reference." },
  );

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
  "yearly",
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
    .transform((value) => {
      if (value === null || value === undefined || value === "") return null;
      const num = typeof value === "number" ? value : Number(value);
      return Number.isFinite(num) ? num : NaN;
    })
    .refine((value) => value === null || (Number.isFinite(value) && value >= 0), {
      error: "Amount must be zero or a positive number.",
    }),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, { error: "Use a 3-letter ISO currency code." })
    .default("USD"),
  purchaseDate: optionalDateString,
  warrantyDurationMonths: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((value) => {
      if (value === null || value === undefined || value === "") return null;
      const num = typeof value === "number" ? value : Number(value);
      return Number.isInteger(num) ? num : NaN;
    })
    .refine(
      (value) => value === null || (Number.isInteger(value) && value >= 0 && value <= 600),
      { error: "Warranty duration must be a whole number of months (0–600)." },
    ),
  warrantyStartRule: warrantyStartRuleSchema.nullable().optional(),
  warrantyExpiryDate: optionalDateString,
  billingCycle: billingCycleSchema.nullable().optional(),
  nextRenewalDate: optionalDateString,
  status: vaultItemStatusSchema.default("active"),
});

export const updateVaultItemSchema = createVaultItemSchema
  .partial()
  .extend({
    id: z.uuid({ error: "Invalid item ID." }),
  });

export const vaultItemIdSchema = z.uuid({ error: "Invalid item ID." });

export type CreateVaultItemInput = z.infer<typeof createVaultItemSchema>;
export type UpdateVaultItemInput = z.infer<typeof updateVaultItemSchema>;
