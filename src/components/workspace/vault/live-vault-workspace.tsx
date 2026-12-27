"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  Archive,
  CircleAlert,
  LayoutGrid,
  List,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";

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
import { TextField } from "@/components/ui/text-field";
import {
  FilterSelect,
  SearchField,
  SegmentedPills,
  type FilterOption,
} from "@/components/workspace/controls";
import type {
  BillingCycleValue,
  DocumentRow,
  VaultItemRow,
  VaultItemStatus,
  VaultItemType,
} from "@/lib/supabase/database.types";
import { formatCurrency, formatDate } from "@/lib/format";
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

const BILLING_LABELS: Record<BillingCycleValue, string> = {
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};

const statusOptions: FilterOption[] = [
  { value: "all", label: "All active states" },
  { value: "active", label: "Active" },
  { value: "expiring", label: "Expiring soon" },
  { value: "expired", label: "Expired" },
  { value: "unconfirmed", label: "Unconfirmed" },
  { value: "canceled", label: "Canceled" },
  { value: "archived", label: "Archived" },
];

const sortOptions: FilterOption[] = [
  { value: "newest", label: "Newest added" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "amount-desc", label: "Highest amount" },
  { value: "date-asc", label: "Soonest expiry / renewal" },
];

interface ItemFormValues {
  id?: string;
  itemType: VaultItemType;
  name: string;
  merchant: string;
  category: string;
  amount: string;
  currency: string;
  purchaseDate: string;
  warrantyDurationMonths: string;
  warrantyExpiryDate: string;
  billingCycle: string;
  nextRenewalDate: string;
  status: VaultItemStatus;
  documentId: string;
}

function emptyForm(itemType: VaultItemType, defaultCurrency: string): ItemFormValues {
  return {
    itemType,
    name: "",
    merchant: "",
    category: "",
    amount: "",
    currency: defaultCurrency,
    purchaseDate: "",
    warrantyDurationMonths: "",
    warrantyExpiryDate: "",
    billingCycle: itemType === "subscription" ? "monthly" : "",
    nextRenewalDate: "",
    status: "active",
    documentId: "",
  };
}

function rowToForm(row: VaultItemRow): ItemFormValues {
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
    warrantyExpiryDate: row.warranty_expiry_date ?? "",
    billingCycle: row.billing_cycle ?? "",
    nextRenewalDate: row.next_renewal_date ?? "",
    status: row.status,
    documentId: row.document_id ?? "",
  };
}

export function LiveVaultWorkspace({
  initialItems,
  documents,
  defaultCurrency,
}: {
  initialItems: VaultItemRow[];
  documents: DocumentRow[];
  defaultCurrency: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<VaultItemRow[]>(initialItems);
  const [tab, setTab] = useState<VaultTab>("product");
  const [view, setView] = useState<VaultView>("grid");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<ItemFormValues>(() =>
    emptyForm("product", defaultCurrency),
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
          const da =
            (tab === "product" ? a.warranty_expiry_date : a.next_renewal_date) ??
            "9999";
          const db =
            (tab === "product" ? b.warranty_expiry_date : b.next_renewal_date) ??
            "9999";
          return da.localeCompare(db);
        });
      case "newest":
      default:
        return copy.sort((a, b) => b.created_at.localeCompare(a.created_at));
    }
  }, [items, normalizedQuery, sort, statusFilter, tab]);

  const selected =
    selectedId !== null
      ? (items.find((item) => item.id === selectedId) ?? null)
      : null;

  const openCreate = (itemType: VaultItemType) => {
    setForm(emptyForm(itemType, defaultCurrency));
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (item: VaultItemRow) => {
    setForm(rowToForm(item));
    setFormError(null);
    setEditorOpen(true);
  };

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const payload = {
      ...(form.id ? { id: form.id } : {}),
      itemType: form.itemType,
      name: form.name,
      merchant: form.merchant,
      category: form.category,
      amount: form.amount,
      currency: form.currency,
      purchaseDate: form.purchaseDate,
      warrantyDurationMonths: form.warrantyDurationMonths,
      warrantyExpiryDate: form.warrantyExpiryDate,
      billingCycle: form.billingCycle ? (form.billingCycle as BillingCycleValue) : null,
      nextRenewalDate: form.nextRenewalDate,
      status: form.status,
      documentId: form.documentId || null,
    };

    startTransition(async () => {
      const result = form.id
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
        form.id
          ? prev.map((row) => (row.id === saved.id ? saved : row))
          : [saved, ...prev],
      );
      setTab(saved.item_type);
      setSelectedId(saved.id);
      setEditorOpen(false);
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
    });
  };

  const documentOptions: FilterOption[] = [
    { value: "", label: "No linked document" },
    ...documents.map((doc) => ({ value: doc.id, label: doc.file_name })),
  ];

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
        <div className="grid gap-3 sm:grid-cols-3">
          <SearchField
            label={`Search ${isProducts ? "products" : "subscriptions"}`}
            placeholder="Search name, merchant, or category…"
            value={query}
            onChange={setQuery}
          />
          <FilterSelect
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={statusOptions}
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
            icon={normalizedQuery || statusFilter !== "all" ? Search : Icon}
            title={
              normalizedQuery || statusFilter !== "all"
                ? `No ${isProducts ? "products" : "subscriptions"} match these filters`
                : `No ${isProducts ? "products" : "subscriptions"} in your vault yet`
            }
            description={
              normalizedQuery || statusFilter !== "all"
                ? "Clear your filters or add a new record."
                : "Add your first record to start tracking purchases, warranties, and renewals securely in Supabase."
            }
            action={
              normalizedQuery || statusFilter !== "all" ? (
                <SecondaryButton
                  onClick={() => {
                    setQuery("");
                    setStatusFilter("all");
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
              const meta = STATUS_META[item.status] ?? STATUS_META.active;
              const linkedDoc = item.document_id
                ? docsById.get(item.document_id)
                : undefined;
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
                            ? formatDate(item.purchase_date)
                            : item.billing_cycle
                              ? BILLING_LABELS[item.billing_cycle]
                              : "Not set"}
                        </span>
                      </span>
                      <span>
                        <span className="xt-meta block text-[0.6rem] text-ink-subtle">
                          Amount
                        </span>
                        <span className="xt-tabular mt-1 block text-sm font-semibold text-ink">
                          {formatCurrency(item.amount, item.currency)}
                        </span>
                      </span>
                    </span>

                    <span className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
                      <StatusBadge tone={meta.tone} dot>
                        {meta.label}
                      </StatusBadge>
                      <StatusBadge tone={linkedDoc ? "info" : "warning"}>
                        {linkedDoc ? "Evidence linked" : "No document"}
                      </StatusBadge>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="xt-glass overflow-hidden rounded-[1.5rem]">
            <ul className="divide-y divide-line">
              {filtered.map((item) => {
                const meta = STATUS_META[item.status] ?? STATUS_META.active;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors hover:bg-white/[0.04] md:grid md:grid-cols-[1.6fr_0.9fr_0.9fr_0.8fr] md:items-center md:gap-4"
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
                          ? formatDate(item.warranty_expiry_date, "Unconfirmed")
                          : formatDate(item.next_renewal_date, "Not scheduled")}
                      </span>
                      <span>
                        <StatusBadge tone={meta.tone} dot>
                          {meta.label}
                        </StatusBadge>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Right-side detail sheet */}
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
                    <div className="flex justify-between gap-4 py-2.5">
                      <dt className="xt-caption text-ink-subtle">
                        {selected.item_type === "product"
                          ? "Purchase date"
                          : "Billing cycle"}
                      </dt>
                      <dd className="font-medium text-ink">
                        {selected.item_type === "product"
                          ? formatDate(selected.purchase_date)
                          : selected.billing_cycle
                            ? BILLING_LABELS[selected.billing_cycle]
                            : "—"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 py-2.5">
                      <dt className="xt-caption text-ink-subtle">
                        {selected.item_type === "product"
                          ? "Warranty expiry"
                          : "Next renewal"}
                      </dt>
                      <dd className="xt-tabular font-medium text-ink">
                        {selected.item_type === "product"
                          ? formatDate(selected.warranty_expiry_date)
                          : formatDate(selected.next_renewal_date)}
                      </dd>
                    </div>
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

      {/* Create / Edit dialog */}
      <Dialog.Root open={editorOpen} onOpenChange={setEditorOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="xt-glass-overlay fixed inset-0 z-50" />
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6">
            <Dialog.Content className="xt-glass xt-glass-modal relative max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto p-6">
              <Dialog.Title className="xt-heading-3 pr-10">
                {form.id ? "Edit vault item" : `Add ${form.itemType}`}
              </Dialog.Title>
              <Dialog.Description className="xt-caption mt-1 text-ink-muted">
                Saved directly to your account in Supabase with Row Level
                Security.
              </Dialog.Description>
              <IconButton
                className="absolute right-4 top-4"
                label="Close dialog"
                icon={<X />}
                size="sm"
                variant="ghost"
                onClick={() => setEditorOpen(false)}
              />

              <form onSubmit={handleSave} className="mt-5 space-y-4">
                {formError ? (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl border border-xtrack-orange/45 bg-xtrack-orange/12 px-4 py-3 text-sm text-ink"
                  >
                    <CircleAlert
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                    />
                    {formError}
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
                    label={
                      form.itemType === "product" ? "Merchant" : "Provider"
                    }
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
                  />
                  <TextField
                    label="Amount"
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
                    options={statusOptions.filter((o) => o.value !== "all")}
                  />

                  {form.itemType === "product" ? (
                    <>
                      <TextField
                        label="Purchase date"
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
                      <TextField
                        label="Warranty expiry date"
                        type="date"
                        value={form.warrantyExpiryDate}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            warrantyExpiryDate: e.target.value,
                          }))
                        }
                      />
                    </>
                  ) : (
                    <>
                      <FilterSelect
                        label="Billing cycle"
                        value={form.billingCycle}
                        onChange={(billingCycle) =>
                          setForm((prev) => ({ ...prev, billingCycle }))
                        }
                        options={[
                          { value: "weekly", label: "Weekly" },
                          { value: "monthly", label: "Monthly" },
                          { value: "quarterly", label: "Quarterly" },
                          { value: "yearly", label: "Yearly" },
                        ]}
                      />
                      <TextField
                        label="Next renewal date"
                        type="date"
                        value={form.nextRenewalDate}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            nextRenewalDate: e.target.value,
                          }))
                        }
                      />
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
                </div>

                <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
                  <SecondaryButton
                    type="button"
                    onClick={() => setEditorOpen(false)}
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

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        onConfirm={handleDelete}
        title="Delete vault item?"
        description={
          pendingDelete
            ? `Permanently delete "${pendingDelete.name}" from your vault? Linked deadlines and drafts referencing this item will also be removed.`
            : ""
        }
        confirmLabel={isPending ? "Deleting…" : "Delete item"}
        cancelLabel="Cancel"
        tone="danger"
      />
    </>
  );
}
