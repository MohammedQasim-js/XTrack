"use client";

import {
  Archive,
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  CircleAlert,
  FilePenLine,
  FileText,
  Info,
  LoaderCircle,
  Pencil,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import {
  archiveVaultItemAction,
  confirmVaultFieldAction,
  createVaultCaseAction,
  createVaultDeadlineAction,
  deleteVaultItemAction,
  updateVaultItemAction,
} from "@/app/actions/vault";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextField } from "@/components/ui/text-field";
import { FilterSelect } from "@/components/workspace/controls";
import { WorkspacePanel } from "@/components/workspace/panel";
import {
  ActionReadinessBadge,
  CanonicalEvidenceBadge,
  SubscriptionRenewalBadge,
  WarrantyPeriodBadge,
} from "@/components/workspace/rules-badges";
import {
  VaultItemEditorDialog,
  vaultRowToForm,
} from "@/components/workspace/vault/vault-item-editor";
import { formatCurrency } from "@/lib/format";
import {
  BILLING_CYCLE_LABELS,
  COVERAGE_DISTINCTION_NOTE,
  formatDateForDisplay,
  formatTimestampInTimezone,
  isoDateToUtcTimestamp,
  MONTH_END_POLICY,
  WARRANTY_START_RULE_LABELS,
  type EvaluatedVaultItem,
} from "@/lib/rules";
import type {
  ActionDraftRow,
  CaseRow,
  CaseTypeValue,
  DeadlineRow,
  DeadlineTypeValue,
  DocumentRow,
  EvidenceRow,
  VaultItemRow,
} from "@/lib/supabase/database.types";
import type { VaultActivityEntry } from "@/server/services/vault-service";

function FieldRow({
  label,
  value,
  fieldKey,
  evaluation,
  canConfirm,
  isPending,
  onConfirm,
}: {
  label: string;
  value: string;
  fieldKey: string;
  evaluation: EvaluatedVaultItem;
  canConfirm: boolean;
  isPending: boolean;
  onConfirm: (fieldKey: string) => void;
}) {
  const field = evaluation.fields[fieldKey];
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="xt-caption text-ink-subtle">{label}</p>
        <p className="mt-0.5 text-sm font-medium text-ink">{value}</p>
        {field?.clarificationPrompt ? (
          <p className="mt-1 text-xs text-xtrack-orange">
            {field.clarificationPrompt}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {field ? <CanonicalEvidenceBadge status={field.status} /> : null}
        {canConfirm && field?.status === "NEEDS_REVIEW" ? (
          <button
            type="button"
            disabled={isPending}
            onClick={() => onConfirm(fieldKey)}
            className="inline-flex items-center gap-1 rounded-full border border-xtrack-primary/50 bg-xtrack-primary/15 px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:bg-xtrack-primary/30 disabled:opacity-60"
          >
            <CheckCircle2 aria-hidden="true" className="size-3.5" />
            Confirm
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function VaultItemDetail({
  item,
  evaluation,
  linkedDocuments,
  allDocuments,
  evidence,
  deadlines,
  cases,
  drafts,
  activity,
  timezone,
  asOfDate,
}: {
  item: VaultItemRow;
  evaluation: EvaluatedVaultItem;
  linkedDocuments: DocumentRow[];
  allDocuments: DocumentRow[];
  evidence: EvidenceRow[];
  deadlines: DeadlineRow[];
  cases: CaseRow[];
  drafts: ActionDraftRow[];
  activity: VaultActivityEntry[];
  timezone: string;
  asOfDate: string;
}) {
  const router = useRouter();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [caseType, setCaseType] = useState<CaseTypeValue>("warranty_claim");
  const [issueText, setIssueText] = useState("");
  const [deadlineType, setDeadlineType] = useState<DeadlineTypeValue>(
    item.item_type === "subscription"
      ? "cancellation_deadline"
      : "action_reminder",
  );
  const [deadlineDate, setDeadlineDate] = useState("");
  const [deadlineTitle, setDeadlineTitle] = useState("");
  const [isPending, startTransition] = useTransition();

  const isProduct = item.item_type === "product";

  const handleEditSubmit = (payload: Record<string, unknown>) => {
    setEditorError(null);
    startTransition(async () => {
      const result = await updateVaultItemAction(payload);
      if (!result.ok) {
        setEditorError(result.error ?? "Unable to save changes.");
        return;
      }
      setEditorOpen(false);
      setActionMessage("Changes saved and deterministic rules recalculated.");
      router.refresh();
    });
  };

  const handleConfirmField = (fieldName: string) => {
    setActionMessage(null);
    startTransition(async () => {
      const result = await confirmVaultFieldAction({
        itemId: item.id,
        fieldName,
      });
      if (!result.ok) {
        setActionMessage(result.error ?? "Could not confirm field.");
        return;
      }
      setActionMessage(
        `Field "${fieldName}" confirmed as USER_PROVIDED and rules recalculated.`,
      );
      router.refresh();
    });
  };

  const handleArchive = () => {
    startTransition(async () => {
      const result = await archiveVaultItemAction(item.id);
      if (result.ok) {
        setActionMessage("Item archived.");
        router.refresh();
      }
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteVaultItemAction(item.id);
      if (result.ok) {
        router.push("/vault");
      }
    });
  };

  const handleCreateCase = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!issueText.trim()) return;
    startTransition(async () => {
      const result = await createVaultCaseAction({
        vaultItemId: item.id,
        caseType,
        issueDescription: issueText.trim(),
        status: "open",
      });
      if (!result.ok) {
        setActionMessage(result.error ?? "Could not create issue case.");
        return;
      }
      setIssueText("");
      setActionMessage("Issue reported and saved to your account.");
      router.refresh();
    });
  };

  const handleCreateDeadline = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!deadlineDate) return;
    startTransition(async () => {
      let dueAt: string;
      try {
        dueAt = isoDateToUtcTimestamp(deadlineDate);
      } catch {
        setActionMessage("Enter a valid YYYY-MM-DD deadline date.");
        return;
      }
      const result = await createVaultDeadlineAction({
        vaultItemId: item.id,
        deadlineType,
        dueAt,
        status: "upcoming",
        origin: "manual",
        title:
          deadlineTitle.trim() ||
          `${item.name} · ${deadlineType.replace("_", " ")}`,
      });
      if (!result.ok) {
        setActionMessage(result.error ?? "Could not save deadline.");
        return;
      }
      setDeadlineDate("");
      setDeadlineTitle("");
      setActionMessage("Deadline saved and added to Timeline.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/vault"
          className="inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          Back to My Vault
        </Link>

        <div className="flex flex-wrap gap-2">
          <SecondaryButton href="/agent" size="sm" icon={<Sparkles />}>
            Ask AI Agent
          </SecondaryButton>
          <PrimaryButton
            size="sm"
            icon={<Pencil />}
            onClick={() => {
              setEditorError(null);
              setEditorOpen(true);
            }}
          >
            Edit {isProduct ? "product" : "subscription"}
          </PrimaryButton>
          {item.status !== "archived" ? (
            <SecondaryButton
              size="sm"
              icon={<Archive />}
              disabled={isPending}
              onClick={handleArchive}
            >
              Archive
            </SecondaryButton>
          ) : null}
          <SecondaryButton
            size="sm"
            icon={<Trash2 />}
            disabled={isPending}
            onClick={() => setDeleteOpen(true)}
            className="border-xtrack-orange/40 text-xtrack-orange"
          >
            Delete
          </SecondaryButton>
        </div>
      </div>

      {/* Header card */}
      <div className="xt-glass rounded-[1.75rem] p-6">
        <p className="xt-meta text-ink-subtle">
          {isProduct ? "Product detail" : "Subscription detail"} · Timezone{" "}
          {timezone}
        </p>
        <h1 className="xt-heading-2 mt-1.5 text-ink">{item.name}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {item.merchant || "No merchant / provider specified"}
          {item.category ? ` · ${item.category}` : ""}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <ActionReadinessBadge readiness={evaluation.readiness} />
          <CanonicalEvidenceBadge status={evaluation.evidenceSummary.status} />
          {isProduct && evaluation.warranty ? (
            <WarrantyPeriodBadge status={evaluation.warranty.status} />
          ) : null}
          {!isProduct && evaluation.subscription ? (
            <SubscriptionRenewalBadge status={evaluation.subscription.status} />
          ) : null}
          <StatusBadge tone="neutral">{item.status}</StatusBadge>
        </div>

        {/* Qualitative action readiness explanation (NO claim probabilities) */}
        <div className="mt-4 rounded-2xl border border-line bg-white/[0.03] p-4 text-xs text-ink-muted">
          <p className="font-semibold text-ink">
            Action readiness: {evaluation.readiness.label}
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {evaluation.readiness.reasons.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
          <p className="mt-2 text-ink-subtle">
            Qualitative indicator derived only from confirmed evidence and
            rules — never an invented probability of claim approval.
          </p>
        </div>

        {actionMessage ? (
          <p
            role="status"
            className="mt-4 rounded-2xl border border-xtrack-primary/45 bg-xtrack-primary/15 px-4 py-2.5 text-xs text-ink"
          >
            {actionMessage}
          </p>
        ) : null}
      </div>

      {/* Prominent warranty distinction OR subscription recurrence banner */}
      {isProduct && evaluation.warranty ? (
        <div
          className={
            evaluation.warranty.status === "within_period"
              ? "flex items-start gap-3 rounded-[1.5rem] border border-xtrack-orange/45 bg-xtrack-orange/12 p-5 text-sm text-ink"
              : "flex items-start gap-3 rounded-[1.5rem] border border-line bg-white/[0.04] p-5 text-sm text-ink-muted"
          }
        >
          {evaluation.warranty.status === "within_period" ? (
            <ShieldAlert
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-xtrack-orange"
            />
          ) : (
            <Info
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-ink-subtle"
            />
          )}
          <div className="space-y-1">
            <p className="font-semibold text-ink">
              {evaluation.warranty.status === "within_period"
                ? `Within stated warranty period until ${formatDateForDisplay(evaluation.warranty.expiryDate, timezone)} (${evaluation.warranty.daysRemaining} day(s) remaining)`
                : evaluation.warranty.status === "expired"
                  ? `Stated warranty period expired on ${formatDateForDisplay(evaluation.warranty.expiryDate, timezone)}`
                  : "Warranty period is UNKNOWN"}
            </p>
            <p className="text-xs text-ink-muted">
              {evaluation.warranty.status === "within_period"
                ? COVERAGE_DISTINCTION_NOTE
                : evaluation.warranty.coverageNote}
            </p>
            {evaluation.warranty.reasons.map((r, i) => (
              <p key={i} className="text-xs text-ink-subtle">
                {r}
              </p>
            ))}
          </div>
        </div>
      ) : null}

      {!isProduct && evaluation.subscription ? (
        <div className="flex items-start gap-3 rounded-[1.5rem] border border-line bg-white/[0.04] p-5 text-sm text-ink-muted">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-xtrack-orange"
          />
          <div className="space-y-1">
            <p className="font-semibold text-ink">
              {evaluation.subscription.nextRenewalDate
                ? `Next renewal: ${formatDateForDisplay(evaluation.subscription.nextRenewalDate, timezone)} (${evaluation.subscription.status.replace("_", " ")})`
                : "Next renewal date is UNKNOWN"}
            </p>
            {evaluation.subscription.reasons.map((r, i) => (
              <p key={i} className="text-xs text-ink-muted">
                {r}
              </p>
            ))}
            <p className="text-xs text-ink-subtle">{MONTH_END_POLICY}</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Core details with field-level evidence badges */}
        <WorkspacePanel
          title={isProduct ? "Product details" : "Subscription details"}
          description="Only VERIFIED or explicitly confirmed USER_PROVIDED fields are used in rule calculations."
          icon={Info}
        >
          <div className="divide-y divide-line">
            <FieldRow
              label={isProduct ? "Product name" : "Subscription name"}
              value={item.name}
              fieldKey="name"
              evaluation={evaluation}
              canConfirm={Boolean(item.name)}
              isPending={isPending}
              onConfirm={handleConfirmField}
            />
            <FieldRow
              label={isProduct ? "Merchant" : "Provider"}
              value={item.merchant || "Not provided"}
              fieldKey="merchant"
              evaluation={evaluation}
              canConfirm={Boolean(item.merchant)}
              isPending={isPending}
              onConfirm={handleConfirmField}
            />
            <FieldRow
              label="Category"
              value={item.category || "Not provided"}
              fieldKey="category"
              evaluation={evaluation}
              canConfirm={Boolean(item.category)}
              isPending={isPending}
              onConfirm={handleConfirmField}
            />
            <FieldRow
              label={isProduct ? "Purchase amount" : "Billing amount"}
              value={formatCurrency(item.amount, item.currency)}
              fieldKey="amount"
              evaluation={evaluation}
              canConfirm={item.amount !== null}
              isPending={isPending}
              onConfirm={handleConfirmField}
            />
            <FieldRow
              label="Currency"
              value={item.currency}
              fieldKey="currency"
              evaluation={evaluation}
              canConfirm={Boolean(item.currency)}
              isPending={isPending}
              onConfirm={handleConfirmField}
            />

            {isProduct ? (
              <>
                <FieldRow
                  label="Purchase date"
                  value={formatDateForDisplay(item.purchase_date, timezone)}
                  fieldKey="purchase_date"
                  evaluation={evaluation}
                  canConfirm={Boolean(item.purchase_date)}
                  isPending={isPending}
                  onConfirm={handleConfirmField}
                />
                <FieldRow
                  label="Warranty duration"
                  value={
                    item.warranty_duration_months !== null
                      ? `${item.warranty_duration_months} calendar month(s)`
                      : "Not confirmed"
                  }
                  fieldKey="warranty_duration_months"
                  evaluation={evaluation}
                  canConfirm={item.warranty_duration_months !== null}
                  isPending={isPending}
                  onConfirm={handleConfirmField}
                />
                <FieldRow
                  label="Warranty start rule"
                  value={
                    item.warranty_start_rule
                      ? (WARRANTY_START_RULE_LABELS[item.warranty_start_rule] ??
                        item.warranty_start_rule)
                      : "Not confirmed"
                  }
                  fieldKey="warranty_start_rule"
                  evaluation={evaluation}
                  canConfirm={Boolean(item.warranty_start_rule)}
                  isPending={isPending}
                  onConfirm={handleConfirmField}
                />
                <div className="py-3">
                  <p className="xt-caption text-ink-subtle">
                    Calculated expiry date (calendar-month arithmetic)
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-xtrack-orange">
                    {evaluation.warranty?.expiryDate
                      ? formatDateForDisplay(
                          evaluation.warranty.expiryDate,
                          timezone,
                        )
                      : "UNKNOWN (requires confirmed purchase date, duration & purchase_date start rule)"}
                  </p>
                </div>
                <FieldRow
                  label="Coverage wording"
                  value={item.warranty_coverage_summary || "Not provided"}
                  fieldKey="warranty_coverage_summary"
                  evaluation={evaluation}
                  canConfirm={Boolean(item.warranty_coverage_summary)}
                  isPending={isPending}
                  onConfirm={handleConfirmField}
                />
              </>
            ) : (
              <>
                <FieldRow
                  label="Billing cycle"
                  value={
                    item.billing_cycle
                      ? BILLING_CYCLE_LABELS[item.billing_cycle]
                      : "Not confirmed (never inferred)"
                  }
                  fieldKey="billing_cycle"
                  evaluation={evaluation}
                  canConfirm={Boolean(item.billing_cycle)}
                  isPending={isPending}
                  onConfirm={handleConfirmField}
                />
                <FieldRow
                  label="Last billing date"
                  value={formatDateForDisplay(
                    item.last_billing_date,
                    timezone,
                    "Not provided",
                  )}
                  fieldKey="last_billing_date"
                  evaluation={evaluation}
                  canConfirm={Boolean(item.last_billing_date)}
                  isPending={isPending}
                  onConfirm={handleConfirmField}
                />
                <FieldRow
                  label="Next renewal date"
                  value={formatDateForDisplay(
                    evaluation.subscription?.nextRenewalDate ??
                      item.next_renewal_date,
                    timezone,
                    "UNKNOWN",
                  )}
                  fieldKey="next_renewal_date"
                  evaluation={evaluation}
                  canConfirm={Boolean(item.next_renewal_date)}
                  isPending={isPending}
                  onConfirm={handleConfirmField}
                />
                <FieldRow
                  label="Cancellation terms"
                  value={item.cancellation_terms || "Not provided"}
                  fieldKey="cancellation_terms"
                  evaluation={evaluation}
                  canConfirm={Boolean(item.cancellation_terms)}
                  isPending={isPending}
                  onConfirm={handleConfirmField}
                />
              </>
            )}
          </div>
          {item.notes ? (
            <div className="mt-4 rounded-2xl border border-line bg-white/[0.03] p-3.5 text-xs text-ink-muted">
              <p className="xt-meta text-[0.65rem] text-ink-subtle">Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-ink">{item.notes}</p>
            </div>
          ) : null}
        </WorkspacePanel>

        {/* Right column: Linked documents & field-level evidence */}
        <div className="space-y-5">
          <WorkspacePanel
            title={isProduct ? "Linked documents" : "Linked notice / document"}
            description="Original files remain private in Supabase Storage."
            icon={FileText}
          >
            {linkedDocuments.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No documents linked yet.{" "}
                <Link
                  href="/documents"
                  className="font-semibold text-xtrack-orange hover:underline"
                >
                  Upload one in Documents →
                </Link>
              </p>
            ) : (
              <ul className="space-y-2.5">
                {linkedDocuments.map((doc) => (
                  <li key={doc.id}>
                    <Link
                      href={`/documents/${doc.id}`}
                      className="group flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/[0.03] px-4 py-3 transition-colors hover:bg-white/[0.06]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {doc.file_name}
                        </p>
                        <p className="xt-caption text-ink-muted">
                          {doc.document_type} · {doc.processing_status}
                        </p>
                      </div>
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-xtrack-orange transition-transform group-hover:translate-x-0.5"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </WorkspacePanel>

          <WorkspacePanel
            title="Field-level evidence"
            description="Exact source snippets, page numbers, and review state — never fabricated spans."
            icon={CircleAlert}
          >
            {evidence.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No extracted evidence rows are linked to this item yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {evidence.map((row) => (
                  <li
                    key={row.id}
                    className="rounded-2xl border border-line bg-white/[0.03] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink">
                        {row.field_name}
                      </span>
                      <StatusBadge
                        tone={
                          row.review_status === "confirmed"
                            ? "success"
                            : row.review_status === "conflicting"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {row.review_status === "confirmed"
                          ? row.extraction_method === "manual"
                            ? "USER_PROVIDED"
                            : "VERIFIED"
                          : row.review_status === "conflicting"
                            ? "CONFLICT"
                            : row.review_status === "pending"
                              ? "NEEDS_REVIEW"
                              : "MISSING"}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 text-ink">
                      {row.normalised_value ?? row.raw_value ?? "—"}
                    </p>
                    {row.source_text ? (
                      <p className="mt-1 rounded-xl border border-line bg-white/[0.02] px-2.5 py-1.5 text-ink-muted">
                        &ldquo;{row.source_text}&rdquo;
                      </p>
                    ) : null}
                    <p className="mt-1.5 text-ink-subtle">
                      Method: {row.extraction_method ?? "unknown"}
                      {row.page_number ? ` · Page ${row.page_number}` : ""}
                      {row.character_start !== null &&
                      row.character_end !== null
                        ? ` · Span [${row.character_start}, ${row.character_end}]`
                        : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </WorkspacePanel>
        </div>
      </div>

      {/* Cases, Drafts & Deadlines */}
      <div className="grid gap-5 lg:grid-cols-2">
        <WorkspacePanel
          title={isProduct ? "Reported issues & claims" : "Issues & cancellation tasks"}
          description="Track product faults or cancellation requests linked to this record."
          icon={FilePenLine}
        >
          {cases.length > 0 ? (
            <ul className="mb-4 space-y-2.5">
              {cases.map((c) => (
                <li
                  key={c.id}
                  className="rounded-2xl border border-line bg-white/[0.03] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold uppercase text-ink">
                      {c.case_type.replace("_", " ")}
                    </span>
                    <StatusBadge tone="info">{c.status}</StatusBadge>
                  </div>
                  <p className="mt-1 text-ink-muted">{c.issue_description}</p>
                  <p className="mt-1 text-ink-subtle">
                    {formatTimestampInTimezone(c.created_at, timezone)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-ink-muted">
              No issues reported for this item yet.
            </p>
          )}

          {drafts.length > 0 ? (
            <div className="mb-4 border-t border-line pt-4">
              <p className="xt-meta mb-2 text-[0.65rem] text-ink-subtle">
                Saved drafts
              </p>
              <ul className="space-y-2">
                {drafts.map((d) => (
                  <li key={d.id}>
                    <Link
                      href="/drafts"
                      className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-xs hover:bg-white/[0.06]"
                    >
                      <span className="truncate font-medium text-ink">
                        {d.subject}
                      </span>
                      <StatusBadge tone="neutral">{d.status}</StatusBadge>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <form
            onSubmit={handleCreateCase}
            className="space-y-3 border-t border-line pt-4"
          >
            <p className="xt-meta text-[0.65rem] text-ink-subtle">
              Report an issue
            </p>
            <FilterSelect
              label="Issue type"
              value={caseType}
              onChange={(val) => setCaseType(val as CaseTypeValue)}
              options={[
                { value: "warranty_claim", label: "Warranty claim" },
                { value: "cancellation", label: "Cancellation" },
                { value: "refund", label: "Refund" },
                { value: "dispute", label: "Dispute" },
                { value: "other", label: "Other" },
              ]}
            />
            <textarea
              rows={2}
              value={issueText}
              onChange={(e) => setIssueText(e.target.value)}
              placeholder="Describe the defect or issue clearly…"
              className="w-full rounded-2xl border border-line bg-white/[0.04] px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-xtrack-primary focus:outline-none"
            />
            <SecondaryButton
              type="submit"
              size="sm"
              disabled={isPending || !issueText.trim()}
              icon={
                isPending ? (
                  <LoaderCircle className="animate-spin" />
                ) : undefined
              }
            >
              Save issue report
            </SecondaryButton>
          </form>
        </WorkspacePanel>

        <WorkspacePanel
          title="Deadlines & reminders"
          description="Calculated expiries/renewals sync automatically; add custom cancellation or action deadlines below."
          icon={CalendarPlus}
        >
          {deadlines.length > 0 ? (
            <ul className="mb-4 space-y-2">
              {deadlines.map((dl) => (
                <li
                  key={dl.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white/[0.03] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      {dl.title ?? dl.deadline_type.replace("_", " ")}
                    </p>
                    <p className="text-ink-subtle">
                      {dl.origin === "rules_engine"
                        ? "Rules engine"
                        : "Manual"}{" "}
                      · {dl.status}
                    </p>
                  </div>
                  <span className="xt-tabular font-semibold text-xtrack-orange">
                    {formatDateForDisplay(dl.due_at.slice(0, 10), timezone)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-ink-muted">
              No deadlines stored for this item yet.
            </p>
          )}

          <form
            onSubmit={handleCreateDeadline}
            className="space-y-3 border-t border-line pt-4"
          >
            <p className="xt-meta text-[0.65rem] text-ink-subtle">
              Add manual deadline / cancellation reminder
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <FilterSelect
                label="Deadline type"
                value={deadlineType}
                onChange={(val) => setDeadlineType(val as DeadlineTypeValue)}
                options={[
                  {
                    value: "cancellation_deadline",
                    label: "Cancellation deadline",
                  },
                  { value: "action_reminder", label: "Action reminder" },
                  { value: "warranty_expiry", label: "Warranty expiry" },
                  {
                    value: "subscription_renewal",
                    label: "Subscription renewal",
                  },
                ]}
              />
              <TextField
                label="Due date"
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
              />
            </div>
            <TextField
              label="Label (optional)"
              value={deadlineTitle}
              onChange={(e) => setDeadlineTitle(e.target.value)}
              placeholder="e.g. Cancel before 7-day notice window"
            />
            <SecondaryButton
              type="submit"
              size="sm"
              disabled={isPending || !deadlineDate}
            >
              Add deadline
            </SecondaryButton>
          </form>
        </WorkspacePanel>
      </div>

      {/* Activity log */}
      <WorkspacePanel
        title="Activity history"
        description={`Timestamps shown in your configured timezone (${timezone}).`}
        icon={Sparkles}
      >
        <ul className="divide-y divide-line">
          {activity.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">
                  {entry.href ? (
                    <Link href={entry.href} className="hover:underline">
                      {entry.title}
                    </Link>
                  ) : (
                    entry.title
                  )}
                </p>
                <p className="xt-caption text-ink-muted">{entry.description}</p>
              </div>
              <span className="xt-tabular shrink-0 text-xs text-ink-subtle">
                {formatTimestampInTimezone(entry.timestamp, timezone)}
              </span>
            </li>
          ))}
        </ul>
      </WorkspacePanel>

      <VaultItemEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        initialValues={vaultRowToForm(item)}
        documents={allDocuments}
        asOfDate={asOfDate}
        timezone={timezone}
        isPending={isPending}
        error={editorError}
        onSubmit={handleEditSubmit}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={handleDelete}
        title="Delete vault item?"
        description={`Permanently delete "${item.name}"? Linked deadlines, cases, and drafts referencing this item will also be removed.`}
        confirmLabel={isPending ? "Deleting…" : "Delete item"}
        cancelLabel="Cancel"
        tone="danger"
      />
    </div>
  );
}
