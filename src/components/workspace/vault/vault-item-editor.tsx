"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { CircleAlert, Info, LoaderCircle, X } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";

import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import {
  FilterSelect,
  type FilterOption,
} from "@/components/workspace/controls";
import {
  BILLING_CYCLE_LABELS,
  calculateNextRenewal,
  calculateWarrantyStatus,
  formatDateForDisplay,
  MONTH_END_POLICY,
  parseDateInput,
  WARRANTY_START_RULE_LABELS,
} from "@/lib/rules";
import type {
  BillingCycleValue,
  DocumentRow,
  VaultItemRow,
  VaultItemStatus,
  VaultItemType,
  WarrantyStartRule,
} from "@/lib/supabase/database.types";

export interface VaultItemFormValues {
  id?: string;
  itemType: VaultItemType;
  name: string;
  merchant: string;
  category: string;
  amount: string;
  currency: string;
  purchaseDate: string;
  warrantyDurationMonths: string;
  warrantyStartRule: string;
  warrantyExpiryDate: string;
  warrantyCoverageSummary: string;
  billingCycle: string;
  lastBillingDate: string;
  nextRenewalDate: string;
  cancellationTerms: string;
  notes: string;
  status: VaultItemStatus;
  documentId: string;
  confirmEnteredValues: boolean;
}

export function createEmptyVaultForm(
  itemType: VaultItemType,
  defaultCurrency: string,
): VaultItemFormValues {
  return {
    itemType,
    name: "",
    merchant: "",
    category: "",
    amount: "",
    currency: defaultCurrency,
    purchaseDate: "",
    warrantyDurationMonths: "",
    warrantyStartRule: itemType === "product" ? "purchase_date" : "",
    warrantyExpiryDate: "",
    warrantyCoverageSummary: "",
    billingCycle: "",
    lastBillingDate: "",
    nextRenewalDate: "",
    cancellationTerms: "",
    notes: "",
    status: "active",
    documentId: "",
    confirmEnteredValues: true,
  };
}

export function vaultRowToForm(row: VaultItemRow): VaultItemFormValues {
  return {
    id: row.id,
    itemType: row.item_type,
    name: row.name,
    merchant: row.merchant ?? "",
    category: row.category ?? "",
    amount: row.amount !== null ? String(row.amount) : "",
    currency: row.currency,
    purchaseDate: row.purchase_date ?? "",
    warrantyDurationMonths:
      row.warranty_duration_months !== null
        ? String(row.warranty_duration_months)
        : "",
    warrantyStartRule: row.warranty_start_rule ?? "",
    warrantyExpiryDate: row.warranty_expiry_date ?? "",
    warrantyCoverageSummary: row.warranty_coverage_summary ?? "",
    billingCycle: row.billing_cycle ?? "",
    lastBillingDate: row.last_billing_date ?? "",
    nextRenewalDate: row.next_renewal_date ?? "",
    cancellationTerms: row.cancellation_terms ?? "",
    notes: row.notes ?? "",
    status: row.status,
    documentId: row.document_id ?? "",
    confirmEnteredValues: false,
  };
}

const statusOptions: FilterOption[] = [
  { value: "active", label: "Active" },
  { value: "expiring", label: "Expiring soon" },
  { value: "expired", label: "Expired" },
  { value: "unconfirmed", label: "Unconfirmed" },
  { value: "canceled", label: "Canceled" },
  { value: "archived", label: "Archived" },
];

const startRuleOptions: FilterOption[] = [
  { value: "", label: "Not specified (UNKNOWN)" },
  { value: "purchase_date", label: WARRANTY_START_RULE_LABELS.purchase_date },
  { value: "delivery_date", label: WARRANTY_START_RULE_LABELS.delivery_date },
  {
    value: "registration_date",
    label: WARRANTY_START_RULE_LABELS.registration_date,
  },
  { value: "custom", label: WARRANTY_START_RULE_LABELS.custom },
];

const billingCycleOptions: FilterOption[] = [
  { value: "", label: "Not confirmed (never inferred)" },
  { value: "weekly", label: BILLING_CYCLE_LABELS.weekly },
  { value: "monthly", label: BILLING_CYCLE_LABELS.monthly },
  { value: "quarterly", label: BILLING_CYCLE_LABELS.quarterly },
  { value: "half_yearly", label: BILLING_CYCLE_LABELS.half_yearly },
  { value: "yearly", label: BILLING_CYCLE_LABELS.yearly },
  { value: "custom", label: BILLING_CYCLE_LABELS.custom },
];

export function VaultItemEditorDialog({
  open,
  onOpenChange,
  initialValues,
  documents,
  asOfDate,
  timezone,
  isPending,
  error,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValues: VaultItemFormValues;
  documents: DocumentRow[];
  asOfDate: string;
  timezone: string;
  isPending: boolean;
  error: string | null;
  onSubmit: (payload: Record<string, unknown>) => void;
}) {
  const [form, setForm] = useState<VaultItemFormValues>(initialValues);
  const [prevKey, setPrevKey] = useState<string>("");

  const currentKey = `${open ? "1" : "0"}-${initialValues.id ?? "new"}-${initialValues.itemType}`;
  if (currentKey !== prevKey) {
    setPrevKey(currentKey);
    if (open) {
      setForm(initialValues);
    }
  }

  const documentOptions: FilterOption[] = useMemo(
    () => [
      { value: "", label: "No linked document" },
      ...documents.map((doc) => ({ value: doc.id, label: doc.file_name })),
    ],
    [documents],
  );

  // Live deterministic rules preview (no fake values — reflects exact engine output).
  const preview = useMemo(() => {
    if (form.itemType === "product") {
      const duration =
        form.warrantyDurationMonths.trim() === ""
          ? null
          : Number(form.warrantyDurationMonths);
      return {
        kind: "product" as const,
        result: calculateWarrantyStatus({
          purchaseDate: form.purchaseDate || null,
          warrantyDurationMonths:
            duration !== null && Number.isInteger(duration) ? duration : null,
          warrantyStartRule: form.warrantyStartRule || null,
          asOfDate,
        }),
      };
    }

    return {
      kind: "subscription" as const,
      result: calculateNextRenewal({
        billingCycle: form.billingCycle || null,
        lastBillingDate: form.lastBillingDate || null,
        explicitNextRenewalDate: form.nextRenewalDate || null,
        asOfDate,
        itemStatus: form.status,
      }),
    };
  }, [
    asOfDate,
    form.billingCycle,
    form.itemType,
    form.lastBillingDate,
    form.nextRenewalDate,
    form.purchaseDate,
    form.status,
    form.warrantyDurationMonths,
    form.warrantyStartRule,
  ]);

  const dateHint = useMemo(() => {
    const raw =
      form.itemType === "product" ? form.purchaseDate : form.lastBillingDate;
    if (!raw) return null;
    const parsed = parseDateInput(raw);
    if (parsed.status === "ambiguous" || parsed.status === "invalid") {
      return parsed.reason;
    }
    return null;
  }, [form.itemType, form.lastBillingDate, form.purchaseDate]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit({
      ...(form.id ? { id: form.id } : {}),
      itemType: form.itemType,
      name: form.name,
      merchant: form.merchant,
      category: form.category,
      amount: form.amount,
      currency: form.currency,
      purchaseDate: form.purchaseDate,
      warrantyDurationMonths: form.warrantyDurationMonths,
      warrantyStartRule: form.warrantyStartRule
        ? (form.warrantyStartRule as WarrantyStartRule)
        : null,
      warrantyExpiryDate: form.warrantyExpiryDate || null,
      warrantyCoverageSummary: form.warrantyCoverageSummary,
      billingCycle: form.billingCycle
        ? (form.billingCycle as BillingCycleValue)
        : null,
      lastBillingDate: form.lastBillingDate,
      nextRenewalDate: form.nextRenewalDate,
      cancellationTerms: form.cancellationTerms,
      notes: form.notes,
      status: form.status,
      documentId: form.documentId || null,
      confirmEnteredValues: form.confirmEnteredValues,
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="xt-glass-overlay fixed inset-0 z-50" />
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6">
          <Dialog.Content className="xt-glass xt-glass-modal relative max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto p-6">
            <Dialog.Title className="xt-heading-3 pr-10">
              {form.id ? "Edit vault item" : `Add ${form.itemType}`}
            </Dialog.Title>
            <Dialog.Description className="xt-caption mt-1 text-ink-muted">
              Saved directly to Supabase under Row Level Security. Date checks
              use your timezone ({timezone}).
            </Dialog.Description>
            <IconButton
              className="absolute right-4 top-4"
              label="Close dialog"
              icon={<X />}
              size="sm"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            />

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {error ? (
                <p
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-xtrack-orange/45 bg-xtrack-orange/12 px-4 py-3 text-sm text-ink"
                >
                  <CircleAlert
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                  />
                  {error}
                </p>
              ) : null}

              {dateHint ? (
                <p
                  role="status"
                  className="flex items-start gap-2 rounded-2xl border border-xtrack-orange/45 bg-xtrack-orange/12 px-4 py-3 text-xs text-ink"
                >
                  <Info
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                  />
                  {dateHint}
                </p>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Name"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder={
                    form.itemType === "product"
                      ? "Wireless Headphones"
                      : "Cloud Backup · 2 TB"
                  }
                />
                <TextField
                  label={form.itemType === "product" ? "Merchant" : "Provider"}
                  value={form.merchant}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, merchant: e.target.value }))
                  }
                />
                <TextField
                  label="Category"
                  value={form.category}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, category: e.target.value }))
                  }
                  placeholder={
                    form.itemType === "product" ? "Electronics" : "Software"
                  }
                />
                <TextField
                  label={
                    form.itemType === "product"
                      ? "Purchase amount"
                      : "Billing amount"
                  }
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.amount}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, amount: e.target.value }))
                  }
                />
                <FilterSelect
                  label="Currency"
                  value={form.currency}
                  onChange={(currency) =>
                    setForm((prev) => ({ ...prev, currency }))
                  }
                  options={[
                    { value: "USD", label: "USD" },
                    { value: "EUR", label: "EUR" },
                    { value: "GBP", label: "GBP" },
                    { value: "CAD", label: "CAD" },
                    { value: "AUD", label: "AUD" },
                    { value: "INR", label: "INR" },
                  ]}
                />
                <FilterSelect
                  label="Status"
                  value={form.status}
                  onChange={(status) =>
                    setForm((prev) => ({
                      ...prev,
                      status: status as VaultItemStatus,
                    }))
                  }
                  options={statusOptions}
                />

                {form.itemType === "product" ? (
                  <>
                    <TextField
                      label="Purchase date (YYYY-MM-DD)"
                      type="date"
                      value={form.purchaseDate}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          purchaseDate: e.target.value,
                        }))
                      }
                    />
                    <TextField
                      label="Warranty duration (months)"
                      type="number"
                      min="0"
                      max="600"
                      value={form.warrantyDurationMonths}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          warrantyDurationMonths: e.target.value,
                        }))
                      }
                    />
                    <FilterSelect
                      label="Warranty start rule"
                      value={form.warrantyStartRule}
                      onChange={(warrantyStartRule) =>
                        setForm((prev) => ({ ...prev, warrantyStartRule }))
                      }
                      options={startRuleOptions}
                      className="sm:col-span-2"
                    />
                    <div className="sm:col-span-2">
                      <label className="xt-caption mb-1.5 block font-medium text-ink-muted">
                        Warranty coverage wording (optional)
                      </label>
                      <textarea
                        rows={2}
                        value={form.warrantyCoverageSummary}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            warrantyCoverageSummary: e.target.value,
                          }))
                        }
                        placeholder="e.g. Covers manufacturing defects only; excludes accidental damage."
                        className="w-full rounded-2xl border border-line bg-white/[0.04] px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-xtrack-primary focus:outline-none"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <FilterSelect
                      label="Billing cycle"
                      value={form.billingCycle}
                      onChange={(billingCycle) =>
                        setForm((prev) => ({ ...prev, billingCycle }))
                      }
                      options={billingCycleOptions}
                      className="sm:col-span-2"
                    />
                    <TextField
                      label="Last billing date"
                      type="date"
                      value={form.lastBillingDate}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          lastBillingDate: e.target.value,
                        }))
                      }
                    />
                    <TextField
                      label="Explicit next renewal date"
                      type="date"
                      value={form.nextRenewalDate}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          nextRenewalDate: e.target.value,
                        }))
                      }
                    />
                    <div className="sm:col-span-2">
                      <label className="xt-caption mb-1.5 block font-medium text-ink-muted">
                        Cancellation terms (optional)
                      </label>
                      <textarea
                        rows={2}
                        value={form.cancellationTerms}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            cancellationTerms: e.target.value,
                          }))
                        }
                        placeholder="e.g. Cancel at least 7 days before next billing date."
                        className="w-full rounded-2xl border border-line bg-white/[0.04] px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-xtrack-primary focus:outline-none"
                      />
                    </div>
                  </>
                )}

                <FilterSelect
                  label="Linked document"
                  value={form.documentId}
                  onChange={(documentId) =>
                    setForm((prev) => ({ ...prev, documentId }))
                  }
                  options={documentOptions}
                  className="sm:col-span-2"
                />

                <div className="sm:col-span-2">
                  <label className="xt-caption mb-1.5 block font-medium text-ink-muted">
                    Notes (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    className="w-full rounded-2xl border border-line bg-white/[0.04] px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-xtrack-primary focus:outline-none"
                  />
                </div>
              </div>

              {/* Deterministic engine preview */}
              <div className="rounded-2xl border border-line bg-white/[0.03] p-4 text-xs text-ink-muted">
                <p className="xt-meta text-[0.65rem] text-ink-subtle">
                  Rules engine preview
                </p>
                {preview.kind === "product" ? (
                  <div className="mt-1.5 space-y-1">
                    <p className="font-medium text-ink">
                      Calculated status:{" "}
                      <span className="uppercase">{preview.result.status}</span>
                      {preview.result.expiryDate
                        ? ` · Expiry ${formatDateForDisplay(preview.result.expiryDate, timezone)}`
                        : ""}
                    </p>
                    <p>{preview.result.coverageNote}</p>
                    {preview.result.missingFields.length > 0 ? (
                      <p className="text-xtrack-orange">
                        Missing/unsupported:{" "}
                        {preview.result.missingFields.join(", ")}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-1.5 space-y-1">
                    <p className="font-medium text-ink">
                      Calculated renewal:{" "}
                      {preview.result.nextRenewalDate
                        ? formatDateForDisplay(
                            preview.result.nextRenewalDate,
                            timezone,
                          )
                        : "UNKNOWN"}
                      {` · ${preview.result.status.toUpperCase()}`}
                    </p>
                    <p>{MONTH_END_POLICY}</p>
                    {preview.result.reasons[0] ? (
                      <p className="text-xtrack-orange">
                        {preview.result.reasons[0]}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Explicit confirmation toggle */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line bg-white/[0.03] p-3.5 text-xs text-ink-muted">
                <input
                  type="checkbox"
                  checked={form.confirmEnteredValues}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      confirmEnteredValues: e.target.checked,
                    }))
                  }
                  className="mt-0.5 size-4 accent-xtrack-primary"
                />
                <span>
                  <strong className="text-ink">
                    Confirm entered values as USER_PROVIDED
                  </strong>{" "}
                  so the warranty/renewal rules engine can calculate dates from
                  them. Uncheck to save as <code>NEEDS_REVIEW</code> until you
                  confirm later.
                </span>
              </label>

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
                <SecondaryButton
                  type="button"
                  onClick={() => onOpenChange(false)}
                  disabled={isPending}
                >
                  Cancel
                </SecondaryButton>
                <PrimaryButton
                  type="submit"
                  disabled={isPending}
                  icon={
                    isPending ? (
                      <LoaderCircle className="animate-spin" />
                    ) : undefined
                  }
                >
                  {isPending
                    ? "Saving…"
                    : form.id
                      ? "Save changes"
                      : "Add to Vault"}
                </PrimaryButton>
              </div>
            </form>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
