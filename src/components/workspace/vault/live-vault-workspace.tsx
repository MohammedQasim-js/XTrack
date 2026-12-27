"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  Archive,
  ArrowRight,
  LayoutGrid,
  List,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import {
  archiveVaultItemAction,
  createVaultItemAction,
  deleteVaultItemAction,
  updateVaultItemAction,
} from "@/app/actions/vault";
import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  FilterSelect,
  SearchField,
  SegmentedPills,
  type FilterOption,
} from "@/components/workspace/controls";
import {
  ActionReadinessBadge,
  CanonicalEvidenceBadge,
  SubscriptionRenewalBadge,
  WarrantyPeriodBadge,
} from "@/components/workspace/rules-badges";
import {
  createEmptyVaultForm,
  VaultItemEditorDialog,
  vaultRowToForm,
  type VaultItemFormValues,
} from "@/components/workspace/vault/vault-item-editor";
import { formatCurrency } from "@/lib/format";
import {
  BILLING_CYCLE_LABELS,
  formatDateForDisplay,
  WARRANTY_START_RULE_LABELS,
  type EvaluatedVaultItem,
} from "@/lib/rules";
import type {
  DocumentRow,
  VaultItemRow,
  VaultItemStatus,
  VaultItemType,
} from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import type { StatusTone } from "@/types";

type VaultTab = "product" | "subscription";
type VaultView = "grid" | "list";

const STATUS_META: Record<VaultItemStatus, { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "success" },
  expiring: { label: "Expiring soon", tone: "warning" },
  expired: { label: "Expired", tone: "neutral" },
  unconfirmed: { label: "Unconfirmed", tone: "danger" },
  canceled: { label: "Canceled", tone: "neutral" },
  archived: { label: "Archived", tone: "neutral" },
};

const statusOptions: FilterOption[] = [
  { value: "all", label: "All non-archived" },
  { value: "active", label: "Active" },
  { value: "expiring", label: "Expiring soon" },
  { value: "expired", label: "Expired" },
  { value: "unconfirmed", label: "Unconfirmed" },
  { value: "canceled", label: "Canceled" },
  { value: "archived", label: "Archived" },
];

const readinessOptions: FilterOption[] = [
  { value: "all", label: "All readiness states" },
  { value: "ACTION REQUIRED", label: "ACTION REQUIRED" },
  { value: "NEEDS REVIEW", label: "NEEDS REVIEW" },
  { value: "MISSING INFORMATION", label: "MISSING INFORMATION" },
  { value: "VERIFIED", label: "VERIFIED" },
];

const sortOptions: FilterOption[] = [
  { value: "newest", label: "Newest added" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "amount-desc", label: "Highest amount" },
  { value: "date-asc", label: "Soonest expiry / renewal" },
];

export function LiveVaultWorkspace({
  initialItems,
  evaluations,
  documents,
  defaultCurrency,
  timezone,
  asOfDate,
}: {
  initialItems: VaultItemRow[];
  evaluations: Record<string, EvaluatedVaultItem>;
  documents: DocumentRow[];
  defaultCurrency: string;
  timezone: string;
  asOfDate: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<VaultItemRow[]>(initialItems);
  const [tab, setTab] = useState<VaultTab>("product");
  const [view, setView] = useState<VaultView>("grid");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [readinessFilter, setReadinessFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorInitial, setEditorInitial] = useState<VaultItemFormValues>(() =>
    createEmptyVaultForm("product", defaultCurrency),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<VaultItemRow | null>(null);
  const [isPending, startTransition] = useTransition();

  const docsById = useMemo(
    () => new Map(documents.map((doc) => [doc.id, doc])),
    [documents],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const productCount = items.filter(
    (i) => i.item_type === "product" && i.status !== "archived",
  ).length;
  const subCount = items.filter(
    (i) => i.item_type === "subscription" && i.status !== "archived",
  ).length;

  const filtered = useMemo(() => {
    const base = items.filter((item) => {
      if (item.item_type !== tab) return false;
      if (statusFilter === "all") {
        if (item.status === "archived") return false;
      } else if (item.status !== statusFilter) {
        return false;
      }
      if (readinessFilter !== "all") {
        const ev = evaluations[item.id];
        if (!ev || ev.readiness.label !== readinessFilter) return false;
      }
      if (!normalizedQuery) return true;
      return [item.name, item.merchant ?? "", item.category ?? ""].some((v) =>
        v.toLowerCase().includes(normalizedQuery),
      );
    });

    const copy = [...base];
    switch (sort) {
      case "name-asc":
        return copy.sort((a, b) => a.name.localeCompare(b.name));
      case "amount-desc":
        return copy.sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1));
      case "date-asc":
        return copy.sort((a, b) => {
          const evA = evaluations[a.id];
          const evB = evaluations[b.id];
          const da =
            (tab === "product"
              ? (evA?.warranty?.expiryDate ?? a.warranty_expiry_date)
              : (evA?.subscription?.nextRenewalDate ?? a.next_renewal_date)) ??
            "9999";
          const db =
            (tab === "product"
              ? (evB?.warranty?.expiryDate ?? b.warranty_expiry_date)
              : (evB?.subscription?.nextRenewalDate ?? b.next_renewal_date)) ??
            "9999";
          return da.localeCompare(db);
        });
      case "newest":
      default:
        return copy.sort((a, b) => b.created_at.localeCompare(a.created_at));
    }
  }, [evaluations, items, normalizedQuery, readinessFilter, sort, statusFilter, tab]);

  const selected =
    selectedId !== null
      ? (items.find((item) => item.id === selectedId) ?? null)
      : null;
  const selectedEval = selected ? evaluations[selected.id] : undefined;

  const openCreate = (itemType: VaultItemType) => {
    setEditorInitial(createEmptyVaultForm(itemType, defaultCurrency));
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (item: VaultItemRow) => {
    setEditorInitial(vaultRowToForm(item));
    setFormError(null);
    setEditorOpen(true);
  };

  const handleSave = (payload: Record<string, unknown>) => {
    setFormError(null);
    const isEdit = typeof payload.id === "string" && payload.id.length > 0;
    startTransition(async () => {
      const result = isEdit
        ? await updateVaultItemAction(payload)
        : await createVaultItemAction(payload);

      if (!result.ok || !result.data) {
        if (result.code === "UNAUTHENTICATED") {
          router.push("/login?reason=session-expired&next=/vault");
          return;
        }
        setFormError(result.error ?? "Unable to save vault item.");
        return;
      }

      const saved = result.data;
      setItems((prev) =>
        isEdit
          ? prev.map((row) => (row.id === saved.id ? saved : row))
          : [saved, ...prev],
      );
      setTab(saved.item_type);
      setSelectedId(saved.id);
      setEditorOpen(false);
      router.refresh();
    });
  };

  const handleArchive = (item: VaultItemRow) => {
    startTransition(async () => {
      const result = await archiveVaultItemAction(item.id);
      if (!result.ok || !result.data) {
        if (result.code === "UNAUTHENTICATED") {
          router.push("/login?reason=session-expired&next=/vault");
        }
        return;
      }
      const updated = result.data;
      setItems((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
      setSelectedId(null);
      router.refresh();
    });
  };

  const handleDelete = () => {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    startTransition(async () => {
      const result = await deleteVaultItemAction(id);
      if (!result.ok) {
        if (result.code === "UNAUTHENTICATED") {
          router.push("/login?reason=session-expired&next=/vault");
        }
        return;
      }
      setItems((prev) => prev.filter((row) => row.id !== id));
      if (selectedId === id) setSelectedId(null);
      setPendingDelete(null);
      router.refresh();
    });
  };

  const isProducts = tab === "product";
  const Icon = isProducts ? Package : RefreshCw;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <SegmentedPills
          label="Vault category"
          value={tab}
          onChange={(value) => {
            setTab(value as VaultTab);
            setStatusFilter("all");
          }}
          options={[
            { value: "product", label: "Products", count: productCount },
            { value: "subscription", label: "Subscriptions", count: subCount },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="View mode"
            className="flex items-center gap-1 rounded-full border border-line bg-white/[0.03] p-1"
          >
            <button
              type="button"
              aria-pressed={view === "grid"}
              aria-label="Grid view"
              onClick={() => setView("grid")}
              className={cn(
                "inline-flex size-9 items-center justify-center rounded-full transition-colors",
                view === "grid"
                  ? "bg-xtrack-primary/35 text-ink"
                  : "text-ink-subtle hover:bg-white/[0.07] hover:text-ink",
              )}
            >
              <LayoutGrid aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              aria-pressed={view === "list"}
              aria-label="List view"
              onClick={() => setView("list")}
              className={cn(
                "inline-flex size-9 items-center justify-center rounded-full transition-colors",
                view === "list"
                  ? "bg-xtrack-primary/35 text-ink"
                  : "text-ink-subtle hover:bg-white/[0.07] hover:text-ink",
              )}
            >
              <List aria-hidden="true" className="size-4" />
            </button>
          </div>
          <PrimaryButton
            size="sm"
            icon={<Plus />}
            onClick={() => openCreate(tab)}
          >
            Add {isProducts ? "product" : "subscription"}
          </PrimaryButton>
        </div>
      </div>

      <div className="xt-glass xt-glass-subtle mt-4 rounded-2xl p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SearchField
            label={`Search ${isProducts ? "products" : "subscriptions"}`}
            placeholder="Search name, merchant, or category…"
            value={query}
            onChange={setQuery}
          />
          <FilterSelect
            label="Item status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={statusOptions}
          />
          <FilterSelect
            label="Action readiness"
            value={readinessFilter}
            onChange={setReadinessFilter}
            options={readinessOptions}
          />
          <FilterSelect
            label="Sort by"
            value={sort}
            onChange={setSort}
            options={sortOptions}
          />
        </div>
      </div>

      <div className="mt-5">
        {filtered.length === 0 ? (
          <EmptyState
            icon={
              normalizedQuery ||
              statusFilter !== "all" ||
              readinessFilter !== "all"
                ? Search
                : Icon
            }
            title={
              normalizedQuery ||
              statusFilter !== "all" ||
              readinessFilter !== "all"
                ? `No ${isProducts ? "products" : "subscriptions"} match these filters`
                : `No ${isProducts ? "products" : "subscriptions"} in your vault yet`
            }
            description={
              normalizedQuery ||
              statusFilter !== "all" ||
              readinessFilter !== "all"
                ? "Clear your filters or add a new record."
                : "Add your first record to start tracking purchases, warranties, and renewals securely in Supabase."
            }
            action={
              normalizedQuery ||
              statusFilter !== "all" ||
              readinessFilter !== "all" ? (
                <SecondaryButton
                  onClick={() => {
                    setQuery("");
                    setStatusFilter("all");
                    setReadinessFilter("all");
                  }}
                >
                  Reset filters
                </SecondaryButton>
              ) : (
                <PrimaryButton icon={<Plus />} onClick={() => openCreate(tab)}>
                  Add {isProducts ? "product" : "subscription"}
                </PrimaryButton>
              )
            }
          />
        ) : view === "grid" ? (
          <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {filtered.map((item) => {
              const ev = evaluations[item.id];
              return (
                <li key={item.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="xt-glass xt-glass-interactive flex h-full w-full flex-col rounded-[1.5rem] p-5 text-left"
                  >
                    <span className="flex items-start gap-3">
                      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.95rem] font-semibold text-ink">
                          {item.name}
                        </span>
                        <span className="xt-caption mt-0.5 block truncate text-ink-muted">
                          {item.merchant || "No merchant"}
                          {item.category ? ` · ${item.category}` : ""}
                        </span>
                      </span>
                    </span>

                    <span className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3.5">
                      <span>
                        <span className="xt-meta block text-[0.6rem] text-ink-subtle">
                          {isProducts ? "Purchased" : "Cycle"}
                        </span>
                        <span className="mt-1 block text-sm font-semibold text-ink">
                          {isProducts
                            ? formatDateForDisplay(item.purchase_date, timezone)
                            : item.billing_cycle
                              ? BILLING_CYCLE_LABELS[item.billing_cycle]
                              : "Not confirmed"}
                        </span>
                      </span>
                      <span>
                        <span className="xt-meta block text-[0.6rem] text-ink-subtle">
                          {isProducts ? "Amount" : "Next renewal"}
                        </span>
                        <span className="xt-tabular mt-1 block text-sm font-semibold text-ink">
                          {isProducts
                            ? formatCurrency(item.amount, item.currency)
                            : formatDateForDisplay(
                                ev?.subscription?.nextRenewalDate ??
                                  item.next_renewal_date,
                                timezone,
                                "Unknown",
                              )}
                        </span>
                      </span>
                    </span>

                    <span className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
                      {isProducts && ev?.warranty ? (
                        <WarrantyPeriodBadge status={ev.warranty.status} />
                      ) : !isProducts && ev?.subscription ? (
                        <SubscriptionRenewalBadge
                          status={ev.subscription.status}
                        />
                      ) : (
                        <StatusBadge
                          tone={STATUS_META[item.status]?.tone ?? "neutral"}
                          dot
                        >
                          {STATUS_META[item.status]?.label ?? item.status}
                        </StatusBadge>
                      )}
                      {ev ? (
                        <CanonicalEvidenceBadge
                          status={ev.evidenceSummary.status}
                        />
                      ) : null}
                    </span>

                    {ev ? (
                      <span className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                        <ActionReadinessBadge readiness={ev.readiness} />
                        <span className="font-semibold text-xtrack-orange">
                          Details →
                        </span>
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="xt-glass overflow-hidden rounded-[1.5rem]">
            <ul className="divide-y divide-line">
              {filtered.map((item) => {
                const ev = evaluations[item.id];
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors hover:bg-white/[0.04] md:grid md:grid-cols-[1.5fr_0.8fr_0.9fr_0.9fr_0.9fr] md:items-center md:gap-4"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">
                          {item.name}
                        </span>
                        <span className="xt-caption block truncate text-ink-muted">
                          {item.merchant || "No merchant"}
                        </span>
                      </span>
                      <span className="xt-tabular text-sm font-medium text-ink">
                        {formatCurrency(item.amount, item.currency)}
                      </span>
                      <span className="xt-tabular text-sm text-ink-muted">
                        {isProducts
                          ? formatDateForDisplay(
                              ev?.warranty?.expiryDate ??
                                item.warranty_expiry_date,
                              timezone,
                              "Unknown",
                            )
                          : formatDateForDisplay(
                              ev?.subscription?.nextRenewalDate ??
                                item.next_renewal_date,
                              timezone,
                              "Unknown",
                            )}
                      </span>
                      <span>
                        {ev ? (
                          <CanonicalEvidenceBadge
                            status={ev.evidenceSummary.status}
                          />
                        ) : null}
                      </span>
                      <span>
                        {ev ? (
                          <ActionReadinessBadge readiness={ev.readiness} />
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Right-side quick detail sheet */}
      <Dialog.Root
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="xt-glass-overlay fixed inset-0 z-50" />
          <Dialog.Content className="xt-sheet fixed inset-y-0 right-0 z-50 flex w-full max-w-[30rem] flex-col overflow-hidden">
            {selected ? (
              <>
                <div className="border-b border-line px-5 py-5 sm:px-6">
                  <p className="xt-meta text-ink-subtle">
                    {selected.item_type === "product"
                      ? "Product record"
                      : "Subscription record"}
                  </p>
                  <Dialog.Title className="xt-heading-3 mt-1.5 pr-10">
                    {selected.name}
                  </Dialog.Title>
                  <Dialog.Description className="xt-caption mt-1 text-ink-muted">
                    {selected.merchant || "No merchant specified"}
                  </Dialog.Description>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <StatusBadge
                      tone={STATUS_META[selected.status]?.tone ?? "neutral"}
                      dot
                    >
                      {STATUS_META[selected.status]?.label ?? selected.status}
                    </StatusBadge>
                    {selectedEval ? (
                      <ActionReadinessBadge readiness={selectedEval.readiness} />
                    ) : null}
                  </div>
                  <IconButton
                    className="absolute right-4 top-4"
                    label="Close details"
                    icon={<X />}
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedId(null)}
                  />
                </div>

                <div className="xt-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                  {selected.item_type === "product" && selectedEval?.warranty ? (
                    <div className="rounded-2xl border border-line bg-white/[0.03] p-4 text-xs text-ink-muted">
                      <div className="flex items-center justify-between gap-2">
                        <span className="xt-meta text-[0.65rem] text-ink-subtle">
                          Warranty period check
                        </span>
                        <WarrantyPeriodBadge
                          status={selectedEval.warranty.status}
                        />
                      </div>
                      <p className="mt-2 text-sm font-semibold text-ink">
                        {selectedEval.warranty.expiryDate
                          ? `Expiry: ${formatDateForDisplay(selectedEval.warranty.expiryDate, timezone)}`
                          : "Expiry cannot be calculated yet"}
                      </p>
                      <p className="mt-1">
                        {selectedEval.warranty.coverageNote}
                      </p>
                    </div>
                  ) : null}

                  {selected.item_type === "subscription" &&
                  selectedEval?.subscription ? (
                    <div className="rounded-2xl border border-line bg-white/[0.03] p-4 text-xs text-ink-muted">
                      <div className="flex items-center justify-between gap-2">
                        <span className="xt-meta text-[0.65rem] text-ink-subtle">
                          Renewal engine
                        </span>
                        <SubscriptionRenewalBadge
                          status={selectedEval.subscription.status}
                        />
                      </div>
                      <p className="mt-2 text-sm font-semibold text-ink">
                        {selectedEval.subscription.nextRenewalDate
                          ? `Next renewal: ${formatDateForDisplay(selectedEval.subscription.nextRenewalDate, timezone)}`
                          : "Next renewal unknown"}
                      </p>
                      {selectedEval.subscription.reasons[0] ? (
                        <p className="mt-1">
                          {selectedEval.subscription.reasons[0]}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <dl className="divide-y divide-line border-y border-line text-sm">
                    <div className="flex justify-between gap-4 py-2.5">
                      <dt className="xt-caption text-ink-subtle">Category</dt>
                      <dd className="font-medium text-ink">
                        {selected.category || "—"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 py-2.5">
                      <dt className="xt-caption text-ink-subtle">Amount</dt>
                      <dd className="xt-tabular font-medium text-ink">
                        {formatCurrency(selected.amount, selected.currency)}
                      </dd>
                    </div>
                    {selected.item_type === "product" ? (
                      <>
                        <div className="flex justify-between gap-4 py-2.5">
                          <dt className="xt-caption text-ink-subtle">
                            Purchase date
                          </dt>
                          <dd className="font-medium text-ink">
                            {formatDateForDisplay(
                              selected.purchase_date,
                              timezone,
                            )}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4 py-2.5">
                          <dt className="xt-caption text-ink-subtle">
                            Start rule
                          </dt>
                          <dd className="text-right font-medium text-ink">
                            {selected.warranty_start_rule
                              ? (WARRANTY_START_RULE_LABELS[
                                  selected.warranty_start_rule
                                ] ?? selected.warranty_start_rule)
                              : "—"}
                          </dd>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex justify-between gap-4 py-2.5">
                          <dt className="xt-caption text-ink-subtle">
                            Billing cycle
                          </dt>
                          <dd className="font-medium text-ink">
                            {selected.billing_cycle
                              ? BILLING_CYCLE_LABELS[selected.billing_cycle]
                              : "Not confirmed"}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4 py-2.5">
                          <dt className="xt-caption text-ink-subtle">
                            Last billing
                          </dt>
                          <dd className="font-medium text-ink">
                            {formatDateForDisplay(
                              selected.last_billing_date,
                              timezone,
                              "—",
                            )}
                          </dd>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between gap-4 py-2.5">
                      <dt className="xt-caption text-ink-subtle">
                        Linked document
                      </dt>
                      <dd className="font-medium text-ink">
                        {selected.document_id
                          ? (docsById.get(selected.document_id)?.file_name ??
                            "Document linked")
                          : "None"}
                      </dd>
                    </div>
                  </dl>

                  <Link
                    href={`/vault/${selected.id}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-xtrack-primary/60 bg-xtrack-primary/20 px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-xtrack-primary/35"
                  >
                    Open full detail, evidence &amp; activity
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                </div>

                <div className="flex flex-wrap gap-2.5 border-t border-line px-5 py-4 sm:px-6">
                  <PrimaryButton
                    size="sm"
                    icon={<Pencil />}
                    onClick={() => openEdit(selected)}
                  >
                    Edit
                  </PrimaryButton>
                  {selected.status !== "archived" ? (
                    <SecondaryButton
                      size="sm"
                      icon={<Archive />}
                      disabled={isPending}
                      onClick={() => handleArchive(selected)}
                    >
                      Archive
                    </SecondaryButton>
                  ) : null}
                  <SecondaryButton
                    size="sm"
                    icon={<Trash2 />}
                    disabled={isPending}
                    onClick={() => setPendingDelete(selected)}
                    className="border-xtrack-orange/40 text-xtrack-orange"
                  >
                    Delete
                  </SecondaryButton>
                </div>
              </>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <VaultItemEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        initialValues={editorInitial}
        documents={documents}
        asOfDate={asOfDate}
        timezone={timezone}
        isPending={isPending}
        error={formError}
        onSubmit={handleSave}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        onConfirm={handleDelete}
        title="Delete vault item?"
        description={
          pendingDelete
            ? `Permanently delete "${pendingDelete.name}" from your vault? Linked deadlines, cases, and drafts referencing this item will also be removed.`
            : ""
        }
        confirmLabel={isPending ? "Deleting…" : "Delete item"}
        cancelLabel="Cancel"
        tone="danger"
      />
    </>
  );
}
