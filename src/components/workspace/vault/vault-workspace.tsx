"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowUpDown,
  LayoutGrid,
  List,
  Search,
  X,
} from "lucide-react";

import { SecondaryButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { getAssetIcon } from "@/components/workspace/asset-icons";
import {
  EvidenceBadge,
  SubscriptionStatusBadge,
  WarrantyBadge,
} from "@/components/workspace/badges";
import {
  FilterSelect,
  SearchField,
  SegmentedPills,
  type FilterOption,
} from "@/components/workspace/controls";
import { AssetDetailSheet } from "@/components/workspace/vault/asset-detail-sheet";
import {
  billingCycleMeta,
  DEMO_TODAY,
  demoProducts,
  demoSubscriptions,
  type DemoProduct,
  type DemoSubscription,
} from "@/lib/demo/data";
import {
  countdownLabel,
  daysBetween,
  formatCurrency,
  formatDate,
} from "@/lib/format";
import { cn } from "@/lib/utils";

type VaultTab = "products" | "subscriptions";
type VaultView = "grid" | "list";

const warrantyFilterOptions: FilterOption[] = [
  { value: "all", label: "All warranty states" },
  { value: "active", label: "Active" },
  { value: "expiring", label: "Expiring soon" },
  { value: "expired", label: "Expired" },
  { value: "unconfirmed", label: "Unconfirmed" },
];

const evidenceFilterOptions: FilterOption[] = [
  { value: "all", label: "All evidence states" },
  { value: "complete", label: "Complete" },
  { value: "partial", label: "Partial" },
  { value: "missing", label: "Missing" },
];

const subscriptionStatusOptions: FilterOption[] = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "canceled", label: "Canceled" },
];

const cycleOptions: FilterOption[] = [
  { value: "all", label: "All billing cycles" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

const productSortOptions: FilterOption[] = [
  { value: "newest", label: "Newest purchase" },
  { value: "oldest", label: "Oldest purchase" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "amount-desc", label: "Highest amount" },
  { value: "warranty-end", label: "Warranty ending soonest" },
];

const subscriptionSortOptions: FilterOption[] = [
  { value: "renewal-asc", label: "Next renewal" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "amount-desc", label: "Highest billing amount" },
];

function sortProducts(products: DemoProduct[], sort: string): DemoProduct[] {
  const copy = [...products];
  switch (sort) {
    case "oldest":
      return copy.sort((a, b) =>
        (a.purchaseDate ?? "9999").localeCompare(b.purchaseDate ?? "9999"),
      );
    case "name-asc":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "amount-desc":
      return copy.sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1));
    case "warranty-end":
      return copy.sort((a, b) =>
        (a.warrantyEnd ?? "9999").localeCompare(b.warrantyEnd ?? "9999"),
      );
    case "newest":
    default:
      return copy.sort((a, b) =>
        (b.purchaseDate ?? "").localeCompare(a.purchaseDate ?? ""),
      );
  }
}

function sortSubscriptions(
  subscriptions: DemoSubscription[],
  sort: string,
): DemoSubscription[] {
  const copy = [...subscriptions];
  switch (sort) {
    case "name-asc":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "amount-desc":
      return copy.sort((a, b) => b.amount - a.amount);
    case "renewal-asc":
    default:
      return copy.sort((a, b) =>
        (a.nextRenewal ?? "9999").localeCompare(b.nextRenewal ?? "9999"),
      );
  }
}

function MutedValue({ children }: { children: ReactNode }) {
  return (
    <span className="text-xs font-normal text-ink-subtle">{children}</span>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="xt-meta text-[0.6rem] text-ink-subtle">{label}</p>
      <div className="mt-1 text-sm font-semibold text-ink">{children}</div>
    </div>
  );
}

function ProductCard({
  product,
  onOpen,
}: {
  product: DemoProduct;
  onOpen: () => void;
}) {
  const Icon = getAssetIcon(product);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open details for ${product.name}`}
      className="xt-glass xt-glass-interactive flex h-full w-full flex-col rounded-[1.5rem] p-5 text-left"
    >
      <span className="flex items-start gap-3">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.95rem] font-semibold leading-snug text-ink">
            {product.name}
          </span>
          <span className="xt-caption mt-0.5 block text-ink-muted">
            {product.merchant} · {product.category}
          </span>
        </span>
      </span>

      <span className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3.5">
        <Field label="Purchased">
          {product.purchaseDate ? (
            formatDate(product.purchaseDate)
          ) : (
            <MutedValue>Not confirmed</MutedValue>
          )}
        </Field>
        <Field label="Amount">
          {product.amount !== null ? (
            <span className="xt-tabular">
              {formatCurrency(product.amount, product.currency)}
            </span>
          ) : (
            <MutedValue>Not confirmed</MutedValue>
          )}
        </Field>
      </span>

      <span className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3.5">
        <span>
          <span className="xt-meta block text-[0.6rem] text-ink-subtle">
            Warranty
          </span>
          <span className="mt-1.5 block">
            <WarrantyBadge status={product.warrantyStatus} />
          </span>
        </span>
        <span>
          <span className="xt-meta block text-[0.6rem] text-ink-subtle">
            Evidence
          </span>
          <span className="mt-1.5 block">
            <EvidenceBadge status={product.evidenceStatus} />
          </span>
        </span>
      </span>
    </button>
  );
}

function SubscriptionCard({
  subscription,
  onOpen,
}: {
  subscription: DemoSubscription;
  onOpen: () => void;
}) {
  const Icon = getAssetIcon(subscription);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open details for ${subscription.name}`}
      className="xt-glass xt-glass-interactive flex h-full w-full flex-col rounded-[1.5rem] p-5 text-left"
    >
      <span className="flex items-start gap-3">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.95rem] font-semibold leading-snug text-ink">
            {subscription.name}
          </span>
          <span className="xt-caption mt-0.5 block text-ink-muted">
            {subscription.provider}
          </span>
        </span>
      </span>

      <span className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3.5">
        <Field label="Billing amount">
          <span className="xt-tabular">
            {formatCurrency(subscription.amount, subscription.currency)}
            <MutedValue>
              {subscription.cycle === "monthly" ? " / month" : " / year"}
            </MutedValue>
          </span>
        </Field>
        <Field label="Billing cycle">
          {billingCycleMeta[subscription.cycle]}
        </Field>
      </span>

      <span className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3.5">
        <span>
          <span className="xt-meta block text-[0.6rem] text-ink-subtle">
            Next renewal
          </span>
          <span className="mt-1 block">
            {subscription.nextRenewal ? (
              <>
                <span className="xt-tabular text-sm font-semibold text-ink">
                  {formatDate(subscription.nextRenewal)}
                </span>
                <span className="xt-tabular mt-0.5 block text-xs text-ink-subtle">
                  {countdownLabel(subscription.nextRenewal, DEMO_TODAY)}
                </span>
              </>
            ) : subscription.accessEnds ? (
              <>
                <MutedValue>No renewal</MutedValue>
                <span className="xt-tabular mt-0.5 block text-xs text-ink-subtle">
                  Access ends {formatDate(subscription.accessEnds)}
                </span>
              </>
            ) : (
              <MutedValue>None scheduled</MutedValue>
            )}
          </span>
        </span>
        <span>
          <span className="xt-meta block text-[0.6rem] text-ink-subtle">
            Status
          </span>
          <span className="mt-1.5 block">
            <SubscriptionStatusBadge status={subscription.status} />
          </span>
          <span className="mt-2 block">
            <EvidenceBadge status={subscription.evidenceStatus} />
          </span>
        </span>
      </span>
    </button>
  );
}

const listGridProducts =
  "md:grid md:grid-cols-[minmax(0,1.7fr)_minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,0.8fr)] md:items-center md:gap-4";
const listGridSubscriptions =
  "md:grid md:grid-cols-[minmax(0,1.7fr)_minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,0.8fr)] md:items-center md:gap-4";

export function VaultWorkspace() {
  const [tab, setTab] = useState<VaultTab>("products");
  const [view, setView] = useState<VaultView>("grid");
  const [query, setQuery] = useState("");
  const [warrantyFilter, setWarrantyFilter] = useState("all");
  const [evidenceFilter, setEvidenceFilter] = useState("all");
  const [subStatusFilter, setSubStatusFilter] = useState("all");
  const [cycleFilter, setCycleFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const switchTab = (next: VaultTab) => {
    if (next === tab) return;
    setTab(next);
    setQuery("");
    setWarrantyFilter("all");
    setEvidenceFilter("all");
    setSubStatusFilter("all");
    setCycleFilter("all");
    setSort(next === "products" ? "newest" : "renewal-asc");
  };

  const resetFilters = () => {
    setQuery("");
    if (tab === "products") {
      setWarrantyFilter("all");
      setEvidenceFilter("all");
      setSort("newest");
    } else {
      setSubStatusFilter("all");
      setCycleFilter("all");
      setSort("renewal-asc");
    }
  };

  const normalizedQuery = query.trim().toLowerCase();

  const filteredProducts = sortProducts(
    demoProducts.filter((product) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        [product.name, product.merchant, product.category].some((value) =>
          value.toLowerCase().includes(normalizedQuery),
        );
      const matchesWarranty =
        warrantyFilter === "all" ||
        product.warrantyStatus === warrantyFilter;
      const matchesEvidence =
        evidenceFilter === "all" ||
        product.evidenceStatus === evidenceFilter;
      return matchesQuery && matchesWarranty && matchesEvidence;
    }),
    sort,
  );

  const filteredSubscriptions = sortSubscriptions(
    demoSubscriptions.filter((subscription) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        [subscription.name, subscription.provider].some((value) =>
          value.toLowerCase().includes(normalizedQuery),
        );
      const matchesStatus =
        subStatusFilter === "all" ||
        subscription.status === subStatusFilter;
      const matchesCycle =
        cycleFilter === "all" || subscription.cycle === cycleFilter;
      return matchesQuery && matchesStatus && matchesCycle;
    }),
    sort,
  );

  const isProducts = tab === "products";
  const visibleCount = isProducts
    ? filteredProducts.length
    : filteredSubscriptions.length;
  const totalCount = isProducts ? demoProducts.length : demoSubscriptions.length;
  const noun = isProducts ? "products" : "subscriptions";

  const filtersActive =
    normalizedQuery.length > 0 ||
    (isProducts
      ? warrantyFilter !== "all" || evidenceFilter !== "all"
      : subStatusFilter !== "all" || cycleFilter !== "all");

  const selectedProduct =
    selectedId !== null
      ? demoProducts.find((product) => product.id === selectedId) ?? null
      : null;
  const selectedSubscription =
    selectedId !== null
      ? demoSubscriptions.find(
          (subscription) => subscription.id === selectedId,
        ) ?? null
      : null;
  const selectedAsset = selectedProduct ?? selectedSubscription;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <SegmentedPills
          label="Vault category"
          value={tab}
          onChange={(value) => switchTab(value as VaultTab)}
          options={[
            {
              value: "products",
              label: "Products",
              count: demoProducts.length,
            },
            {
              value: "subscriptions",
              label: "Subscriptions",
              count: demoSubscriptions.length,
            },
          ]}
        />
        <div
          role="group"
          aria-label="View mode"
          className="flex items-center gap-1 rounded-full border border-line bg-white/[0.03] p-1"
        >
          <button
            type="button"
            aria-pressed={view === "grid"}
            aria-label="Grid view"
            title="Grid view"
            onClick={() => setView("grid")}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-full transition-colors duration-200",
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
            title="List view"
            onClick={() => setView("list")}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-full transition-colors duration-200",
              view === "list"
                ? "bg-xtrack-primary/35 text-ink"
                : "text-ink-subtle hover:bg-white/[0.07] hover:text-ink",
            )}
          >
            <List aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>

      <div className="xt-glass xt-glass-subtle mt-4 rounded-2xl p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SearchField
            className="sm:col-span-2 xl:col-span-1"
            label={`Search ${noun}`}
            placeholder={
              isProducts
                ? "Search name, merchant, or category…"
                : "Search name or provider…"
            }
            value={query}
            onChange={setQuery}
          />
          {isProducts ? (
            <>
              <FilterSelect
                label="Warranty status"
                value={warrantyFilter}
                onChange={setWarrantyFilter}
                options={warrantyFilterOptions}
              />
              <FilterSelect
                label="Evidence status"
                value={evidenceFilter}
                onChange={setEvidenceFilter}
                options={evidenceFilterOptions}
              />
              <FilterSelect
                label="Sort by"
                value={sort}
                onChange={setSort}
                options={productSortOptions}
              />
            </>
          ) : (
            <>
              <FilterSelect
                label="Status"
                value={subStatusFilter}
                onChange={setSubStatusFilter}
                options={subscriptionStatusOptions}
              />
              <FilterSelect
                label="Billing cycle"
                value={cycleFilter}
                onChange={setCycleFilter}
                options={cycleOptions}
              />
              <FilterSelect
                label="Sort by"
                value={sort}
                onChange={setSort}
                options={subscriptionSortOptions}
              />
            </>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p
            role="status"
            aria-live="polite"
            className="xt-caption text-ink-subtle"
          >
            Showing{" "}
            <span className="xt-tabular font-semibold text-ink">
              {visibleCount}
            </span>{" "}
            of <span className="xt-tabular">{totalCount}</span> {noun}.
            {isProducts
              ? " Warranty and evidence badges show the confirmed state of each record."
              : " Next renewal dates use the sample date 26 Dec 2026."}
          </p>
          {filtersActive ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
            >
              <X aria-hidden="true" className="size-3.5" />
              Reset filters
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-5">
        {visibleCount === 0 ? (
          <EmptyState
            icon={Search}
            title={
              isProducts
                ? "No products match these filters"
                : "No subscriptions match these filters"
            }
            description={`Nothing in the demo vault matches the current search and filters. Reset the filters to see all ${totalCount} ${noun}.`}
            action={
              <SecondaryButton onClick={resetFilters}>
                Reset filters
              </SecondaryButton>
            }
          />
        ) : isProducts ? (
          view === "grid" ? (
            <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {filteredProducts.map((product) => (
                <li key={product.id} className="min-w-0">
                  <ProductCard
                    product={product}
                    onOpen={() => setSelectedId(product.id)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="xt-glass overflow-hidden rounded-[1.5rem]">
              <div
                aria-hidden="true"
                className={cn(
                  "hidden border-b border-line px-5 py-3 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink-subtle",
                  listGridProducts,
                )}
              >
                <span>Product</span>
                <span>Purchased</span>
                <span>Amount</span>
                <span>Warranty</span>
                <span>Evidence</span>
              </div>
              <ul className="divide-y divide-line">
                {filteredProducts.map((product) => {
                  const Icon = getAssetIcon(product);
                  return (
                    <li key={product.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(product.id)}
                        aria-label={`Open details for ${product.name}`}
                        className={cn(
                          "flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors duration-200 hover:bg-white/[0.04]",
                          listGridProducts,
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
                            <Icon aria-hidden="true" className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-ink">
                              {product.name}
                            </span>
                            <span className="xt-caption block truncate text-ink-muted">
                              {product.merchant}
                            </span>
                          </span>
                        </span>
                        <span className="flex items-center gap-2 text-sm text-ink-muted md:block">
                          <span className="xt-meta text-[0.6rem] text-ink-subtle md:hidden">
                            Purchased
                          </span>
                          {product.purchaseDate ? (
                            <span className="xt-tabular">
                              {formatDate(product.purchaseDate)}
                            </span>
                          ) : (
                            "Not confirmed"
                          )}
                        </span>
                        <span className="flex items-center gap-2 text-sm text-ink-muted md:block">
                          <span className="xt-meta text-[0.6rem] text-ink-subtle md:hidden">
                            Amount
                          </span>
                          <span className="xt-tabular font-medium text-ink">
                            {formatCurrency(product.amount, product.currency)}
                          </span>
                        </span>
                        <span className="flex items-center gap-2 md:block">
                          <span className="xt-meta text-[0.6rem] text-ink-subtle md:hidden">
                            Warranty
                          </span>
                          <WarrantyBadge status={product.warrantyStatus} />
                        </span>
                        <span className="flex items-center gap-2 md:block">
                          <span className="xt-meta text-[0.6rem] text-ink-subtle md:hidden">
                            Evidence
                          </span>
                          <EvidenceBadge status={product.evidenceStatus} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )
        ) : view === "grid" ? (
          <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {filteredSubscriptions.map((subscription) => (
              <li key={subscription.id} className="min-w-0">
                <SubscriptionCard
                  subscription={subscription}
                  onOpen={() => setSelectedId(subscription.id)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="xt-glass overflow-hidden rounded-[1.5rem]">
            <div
              aria-hidden="true"
              className={cn(
                "hidden border-b border-line px-5 py-3 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink-subtle",
                listGridSubscriptions,
              )}
            >
              <span>Subscription</span>
              <span>Billing</span>
              <span>Cycle</span>
              <span>Next renewal</span>
              <span>Status</span>
            </div>
            <ul className="divide-y divide-line">
              {filteredSubscriptions.map((subscription) => {
                const Icon = getAssetIcon(subscription);
                return (
                  <li key={subscription.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(subscription.id)}
                      aria-label={`Open details for ${subscription.name}`}
                      className={cn(
                        "flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors duration-200 hover:bg-white/[0.04]",
                        listGridSubscriptions,
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
                          <Icon aria-hidden="true" className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-ink">
                            {subscription.name}
                          </span>
                          <span className="xt-caption block truncate text-ink-muted">
                            {subscription.provider}
                          </span>
                        </span>
                      </span>
                      <span className="flex items-center gap-2 text-sm md:block">
                        <span className="xt-meta text-[0.6rem] text-ink-subtle md:hidden">
                          Billing
                        </span>
                        <span className="xt-tabular font-medium text-ink">
                          {formatCurrency(
                            subscription.amount,
                            subscription.currency,
                          )}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 text-sm text-ink-muted md:block">
                        <span className="xt-meta text-[0.6rem] text-ink-subtle md:hidden">
                          Cycle
                        </span>
                        {billingCycleMeta[subscription.cycle]}
                      </span>
                      <span className="flex items-center gap-2 text-sm text-ink-muted md:block">
                        <span className="xt-meta text-[0.6rem] text-ink-subtle md:hidden">
                          Next renewal
                        </span>
                        <span className="xt-tabular">
                          {subscription.nextRenewal
                            ? formatDate(subscription.nextRenewal)
                            : subscription.accessEnds
                              ? `Ends ${formatDate(subscription.accessEnds)}`
                              : "None scheduled"}
                        </span>
                        {subscription.nextRenewal ? (
                          <span className="xt-tabular ml-2 text-xs text-ink-subtle md:ml-0 md:block">
                            {daysBetween(DEMO_TODAY, subscription.nextRenewal) >=
                            0
                              ? countdownLabel(
                                  subscription.nextRenewal,
                                  DEMO_TODAY,
                                )
                              : "Passed"}
                          </span>
                        ) : null}
                      </span>
                      <span className="flex items-center gap-2 md:block">
                        <span className="xt-meta text-[0.6rem] text-ink-subtle md:hidden">
                          Status
                        </span>
                        <SubscriptionStatusBadge status={subscription.status} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <p className="xt-caption mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-subtle">
        <StatusBadge tone="neutral" icon={ArrowUpDown}>
          Sample records
        </StatusBadge>
        <span>
          All cards, dates, and amounts on this page come from the demo data
          layer. They are not saved vault records.
        </span>
      </p>

      <AssetDetailSheet
        asset={selectedAsset}
        onClose={() => setSelectedId(null)}
      />
    </>
  );
}
