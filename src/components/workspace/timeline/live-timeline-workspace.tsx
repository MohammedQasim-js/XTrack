"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  Archive,
  Ban,
  Bell,
  CalendarDays,
  Check,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";

import {
  syncRemindersAction,
  updateReminderAction,
} from "@/app/actions/drafts";
import {
  createVaultDeadlineAction,
  deleteDeadlineAction,
  updateDeadlineStatusAction,
} from "@/app/actions/vault";
import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextField } from "@/components/ui/text-field";
import {
  FilterSelect,
  SearchField,
  type FilterOption,
} from "@/components/workspace/controls";
import {
  differenceInCalendarDays,
  formatDateForDisplay,
  isoDateToUtcTimestamp,
} from "@/lib/rules";
import type {
  DeadlineRow,
  DeadlineStatusValue,
  DeadlineTypeValue,
  ReminderEventRow,
  VaultItemRow,
} from "@/lib/supabase/database.types";
import type { StatusTone } from "@/types";

const TYPE_META: Record<
  DeadlineTypeValue,
  { label: string; tone: StatusTone; icon: LucideIcon }
> = {
  warranty_expiry: {
    label: "Warranty expiry",
    tone: "info",
    icon: ShieldCheck,
  },
  subscription_renewal: {
    label: "Subscription renewal",
    tone: "success",
    icon: RefreshCw,
  },
  cancellation_deadline: {
    label: "Cancellation deadline",
    tone: "warning",
    icon: Ban,
  },
  action_reminder: {
    label: "Action reminder",
    tone: "warning",
    icon: Bell,
  },
};

const STATUS_TONE: Record<DeadlineStatusValue, StatusTone> = {
  upcoming: "info",
  completed: "success",
  dismissed: "neutral",
  missed: "danger",
};

export function LiveTimelineWorkspace({
  initialDeadlines,
  initialReminders,
  vaultItems,
  timezone,
  asOfDate,
}: {
  initialDeadlines: DeadlineRow[];
  initialReminders: ReminderEventRow[];
  vaultItems: VaultItemRow[];
  timezone: string;
  asOfDate: string;
}) {
  const router = useRouter();
  const [deadlines, setDeadlines] = useState<DeadlineRow[]>(initialDeadlines);
  const [reminders, setReminders] =
    useState<ReminderEventRow[]>(initialReminders);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [timeframeFilter, setTimeframeFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [addOpen, setAddOpen] = useState(false);
  const [newItemId, setNewItemId] = useState(vaultItems[0]?.id ?? "");
  const [newType, setNewType] = useState<DeadlineTypeValue>("action_reminder");
  const [newDueDate, setNewDueDate] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const vaultById = useMemo(
    () => new Map(vaultItems.map((i) => [i.id, i])),
    [vaultItems],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = deadlines.filter((dl) => {
      const dueIso = dl.due_at.slice(0, 10);
      const diffDays = differenceInCalendarDays(asOfDate, dueIso);
      if (typeFilter !== "all" && dl.deadline_type !== typeFilter) return false;
      if (statusFilter !== "all" && dl.status !== statusFilter) return false;
      if (timeframeFilter === "upcoming" && diffDays < 0) return false;
      if (timeframeFilter === "next-30" && (diffDays < 0 || diffDays > 30)) {
        return false;
      }
      if (timeframeFilter === "past" && diffDays >= 0) return false;
      if (!q) return true;
      const itemName = vaultById.get(dl.vault_item_id)?.name ?? "";
      return [dl.title ?? "", itemName, dl.deadline_type].some((v) =>
        v.toLowerCase().includes(q),
      );
    });

    return [...list].sort((a, b) =>
      sortOrder === "asc"
        ? a.due_at.localeCompare(b.due_at)
        : b.due_at.localeCompare(a.due_at),
    );
  }, [
    asOfDate,
    deadlines,
    query,
    sortOrder,
    statusFilter,
    timeframeFilter,
    typeFilter,
    vaultById,
  ]);

  const handleStatusChange = (id: string, status: DeadlineStatusValue) => {
    startTransition(async () => {
      const result = await updateDeadlineStatusAction({ id, status });
      if (result.ok && result.data) {
        const updated = result.data;
        setDeadlines((prev) =>
          prev.map((row) => (row.id === updated.id ? updated : row)),
        );
        router.refresh();
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const result = await deleteDeadlineAction(id);
      if (result.ok) {
        setDeadlines((prev) => prev.filter((row) => row.id !== id));
        router.refresh();
      }
    });
  };

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!newItemId) {
      setFormError("Select a vault item.");
      return;
    }
    if (!newDueDate) {
      setFormError("Choose a due date.");
      return;
    }
    startTransition(async () => {
      let dueAt: string;
      try {
        dueAt = isoDateToUtcTimestamp(newDueDate);
      } catch {
        setFormError("Enter a valid YYYY-MM-DD date.");
        return;
      }
      const itemName = vaultById.get(newItemId)?.name ?? "Item";
      const result = await createVaultDeadlineAction({
        vaultItemId: newItemId,
        deadlineType: newType,
        dueAt,
        status: "upcoming",
        origin: "manual",
        title: newTitle.trim() || `${itemName} · ${TYPE_META[newType].label}`,
      });
      if (!result.ok || !result.data) {
        setFormError(result.error ?? "Unable to create deadline.");
        return;
      }
      const created = result.data;
      setDeadlines((prev) =>
        [...prev, created].sort((a, b) => a.due_at.localeCompare(b.due_at)),
      );
      setNewDueDate("");
      setNewTitle("");
      setAddOpen(false);
      router.refresh();
    });
  };

  const deadlineById = useMemo(
    () => new Map(deadlines.map((d) => [d.id, d])),
    [deadlines],
  );

  const handleSyncReminders = () => {
    setReminderNotice(null);
    startTransition(async () => {
      const res = await syncRemindersAction();
      if (res.ok && res.data) {
        setReminders(res.data.reminders);
        setReminderNotice(
          res.data.createdCount > 0
            ? `Added ${res.data.createdCount} new in-app reminder(s) (duplicates prevented via reminder_key).`
            : "All reminders are up to date — 0 duplicates created.",
        );
        router.refresh();
      } else {
        setReminderNotice(res.error ?? "Unable to refresh reminders.");
      }
    });
  };

  const handleReminderAction = (
    id: string,
    action: "complete" | "dismiss" | "snooze",
  ) => {
    startTransition(async () => {
      const res = await updateReminderAction({ id, action });
      if (res.ok && res.data) {
        const updated = res.data;
        setReminders((prev) =>
          prev.map((r) => (r.id === updated.id ? updated : r)),
        );
        router.refresh();
      }
    });
  };

  const itemOptions: FilterOption[] = vaultItems
    .filter((i) => i.status !== "archived")
    .map((i) => ({ value: i.id, label: `${i.name} (${i.item_type})` }));

  return (
    <>
      {/* In-app reminders management */}
      <section className="xt-glass mt-6 rounded-[1.5rem] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="xt-heading-3 text-ink">In-app reminders</h2>
            <p className="xt-caption mt-0.5 text-ink-muted">
              Deduplicated via unique <code>reminder_key</code> per deadline.
              Complete, dismiss, or snooze reminders right here.
            </p>
          </div>
          <SecondaryButton
            size="sm"
            disabled={isPending}
            icon={<RefreshCw />}
            onClick={handleSyncReminders}
          >
            Refresh reminders
          </SecondaryButton>
        </div>

        {reminderNotice ? (
          <p className="mt-3 rounded-xl border border-xtrack-primary/40 bg-xtrack-primary/12 px-3 py-2 text-xs text-ink">
            {reminderNotice}
          </p>
        ) : null}

        {reminders.length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">
            No reminders generated yet. Click <strong>Refresh reminders</strong>{" "}
            to check approaching warranties, renewals, cancellation windows, and
            missing documents.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {reminders.map((rem) => {
              const dl = deadlineById.get(rem.deadline_id);
              const assetId = dl?.vault_item_id;
              return (
                <li
                  key={rem.id}
                  className="rounded-2xl border border-line bg-white/[0.03] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge tone="info">
                      {rem.reminder_type.replace(/_/g, " ")}
                    </StatusBadge>
                    <StatusBadge
                      tone={
                        rem.status === "completed"
                          ? "success"
                          : rem.status === "snoozed"
                            ? "warning"
                            : rem.status === "dismissed"
                              ? "neutral"
                              : "info"
                      }
                    >
                      {rem.status}
                    </StatusBadge>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-ink">
                    {rem.title ?? rem.reminder_key}
                  </p>
                  <p className="xt-tabular mt-0.5 text-ink-subtle">
                    Scheduled{" "}
                    {formatDateForDisplay(rem.scheduled_for.slice(0, 10), timezone)}
                    {rem.snoozed_until
                      ? ` · Snoozed until ${formatDateForDisplay(rem.snoozed_until.slice(0, 10), timezone)}`
                      : ""}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {rem.status !== "completed" ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleReminderAction(rem.id, "complete")}
                        className="rounded-full border border-xtrack-primary/50 bg-xtrack-primary/15 px-2.5 py-1 font-semibold text-ink hover:bg-xtrack-primary/30"
                      >
                        Complete
                      </button>
                    ) : null}
                    {rem.status !== "dismissed" && rem.status !== "completed" ? (
                      <>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleReminderAction(rem.id, "snooze")}
                          className="rounded-full border border-line bg-white/[0.05] px-2.5 py-1 text-ink-muted hover:bg-white/[0.1]"
                        >
                          Snooze 3d
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleReminderAction(rem.id, "dismiss")}
                          className="rounded-full border border-line bg-white/[0.05] px-2.5 py-1 text-ink-muted hover:bg-white/[0.1]"
                        >
                          Dismiss
                        </button>
                      </>
                    ) : null}
                    {assetId ? (
                      <Link
                        href={`/vault/${assetId}`}
                        className="rounded-full border border-xtrack-orange/40 px-2.5 py-1 font-semibold text-xtrack-orange hover:bg-xtrack-orange/10"
                      >
                        View asset
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="xt-glass xt-glass-subtle mt-6 rounded-2xl p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <SearchField
              label="Search timeline"
              placeholder="Item or reminder…"
              value={query}
              onChange={setQuery}
            />
            <FilterSelect
              label="Type"
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: "all", label: "All types" },
                { value: "warranty_expiry", label: "Warranty expiry" },
                { value: "subscription_renewal", label: "Subscription renewal" },
                {
                  value: "cancellation_deadline",
                  label: "Cancellation deadline",
                },
                { value: "action_reminder", label: "Action reminder" },
              ]}
            />
            <FilterSelect
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "All statuses" },
                { value: "upcoming", label: "Upcoming" },
                { value: "missed", label: "Missed / past due" },
                { value: "completed", label: "Completed" },
                { value: "dismissed", label: "Dismissed" },
              ]}
            />
            <FilterSelect
              label="Timeframe"
              value={timeframeFilter}
              onChange={setTimeframeFilter}
              options={[
                { value: "all", label: "All dates" },
                { value: "upcoming", label: "Upcoming only" },
                { value: "next-30", label: "Next 30 days" },
                { value: "past", label: "Past dates" },
              ]}
            />
            <FilterSelect
              label="Sort"
              value={sortOrder}
              onChange={(val) => setSortOrder(val as "asc" | "desc")}
              options={[
                { value: "asc", label: "Soonest first" },
                { value: "desc", label: "Latest first" },
              ]}
            />
          </div>
          {itemOptions.length > 0 ? (
            <PrimaryButton
              size="sm"
              icon={<Plus />}
              onClick={() => setAddOpen(true)}
            >
              Add deadline
            </PrimaryButton>
          ) : null}
        </div>
      </div>

      <div className="mt-5">
        {filtered.length === 0 ? (
          <EmptyState
            icon={deadlines.length === 0 ? CalendarDays : Search}
            title={
              deadlines.length === 0
                ? "No deadlines tracked yet"
                : "No deadlines match these filters"
            }
            description={
              deadlines.length === 0
                ? "Confirm warranty dates or subscription renewals in My Vault to sync deadlines automatically, or add a manual cancellation/action reminder."
                : "Clear your filters to inspect all stored deadlines."
            }
            action={
              deadlines.length === 0 ? (
                <SecondaryButton href="/vault" icon={<Archive />}>
                  Open My Vault
                </SecondaryButton>
              ) : (
                <SecondaryButton
                  onClick={() => {
                    setQuery("");
                    setTypeFilter("all");
                    setStatusFilter("all");
                    setTimeframeFilter("all");
                  }}
                >
                  Reset filters
                </SecondaryButton>
              )
            }
          />
        ) : (
          <ul className="space-y-3">
            {filtered.map((dl) => {
              const item = vaultById.get(dl.vault_item_id);
              const meta = TYPE_META[dl.deadline_type] ?? TYPE_META.action_reminder;
              const Icon = meta.icon;
              const dueIso = dl.due_at.slice(0, 10);
              const diffDays = differenceInCalendarDays(asOfDate, dueIso);
              const relative =
                diffDays === 0
                  ? "Today"
                  : diffDays === 1
                    ? "Tomorrow"
                    : diffDays > 1
                      ? `In ${diffDays} days`
                      : diffDays === -1
                        ? "1 day ago"
                        : `${Math.abs(diffDays)} days ago`;

              return (
                <li
                  key={dl.id}
                  className="xt-glass xt-glass-subtle flex flex-col gap-4 rounded-[1.5rem] p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                        <StatusBadge tone={STATUS_TONE[dl.status]}>
                          {dl.status}
                        </StatusBadge>
                        <StatusBadge tone="neutral">
                          {dl.origin === "rules_engine"
                            ? "Rules engine"
                            : "Manual"}
                        </StatusBadge>
                      </div>
                      <p className="mt-2 truncate text-sm font-semibold text-ink">
                        <Link
                          href={`/vault/${dl.vault_item_id}`}
                          className="hover:underline"
                        >
                          {dl.title ?? item?.name ?? "Tracked item"}
                        </Link>
                      </p>
                      {item ? (
                        <p className="xt-caption text-ink-muted">
                          {item.name}
                          {item.merchant ? ` · ${item.merchant}` : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3 sm:flex-col sm:items-end">
                    <div className="sm:text-right">
                      <span className="xt-tabular block text-sm font-semibold text-xtrack-orange">
                        {formatDateForDisplay(dueIso, timezone)}
                      </span>
                      <span className="xt-caption text-ink-subtle">
                        {relative}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {dl.status === "upcoming" || dl.status === "missed" ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleStatusChange(dl.id, "completed")}
                          className="inline-flex items-center gap-1 rounded-full border border-xtrack-primary/50 bg-xtrack-primary/15 px-2.5 py-1 text-xs font-semibold text-ink hover:bg-xtrack-primary/30 disabled:opacity-60"
                        >
                          <Check aria-hidden="true" className="size-3.5" />
                          Done
                        </button>
                      ) : null}
                      {dl.status !== "dismissed" && dl.status !== "completed" ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleStatusChange(dl.id, "dismissed")}
                          className="rounded-full border border-line bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-ink-muted hover:bg-white/[0.08]"
                        >
                          Dismiss
                        </button>
                      ) : null}
                      {dl.origin === "manual" ? (
                        <button
                          type="button"
                          disabled={isPending}
                          aria-label="Delete manual deadline"
                          onClick={() => handleDelete(dl.id)}
                          className="inline-flex size-7 items-center justify-center rounded-full border border-line text-ink-subtle hover:border-xtrack-orange/40 hover:text-xtrack-orange"
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Dialog.Root open={addOpen} onOpenChange={setAddOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="xt-glass-overlay fixed inset-0 z-50" />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <Dialog.Content className="xt-glass xt-glass-modal relative w-full max-w-md p-6">
              <Dialog.Title className="xt-heading-3 pr-8">
                Add deadline
              </Dialog.Title>
              <Dialog.Description className="xt-caption mt-1 text-ink-muted">
                Saved directly to Supabase (`deadlines`).
              </Dialog.Description>
              <IconButton
                className="absolute right-4 top-4"
                label="Close dialog"
                icon={<X />}
                size="sm"
                variant="ghost"
                onClick={() => setAddOpen(false)}
              />
              <form onSubmit={handleCreate} className="mt-4 space-y-4">
                {formError ? (
                  <p className="rounded-2xl border border-xtrack-orange/45 bg-xtrack-orange/12 px-3 py-2 text-xs text-ink">
                    {formError}
                  </p>
                ) : null}
                <FilterSelect
                  label="Vault item"
                  value={newItemId}
                  onChange={setNewItemId}
                  options={itemOptions}
                />
                <FilterSelect
                  label="Type"
                  value={newType}
                  onChange={(val) => setNewType(val as DeadlineTypeValue)}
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
                  required
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                />
                <TextField
                  label="Label (optional)"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Cancel before notice window closes"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <SecondaryButton
                    type="button"
                    onClick={() => setAddOpen(false)}
                  >
                    Cancel
                  </SecondaryButton>
                  <PrimaryButton type="submit" disabled={isPending}>
                    Save deadline
                  </PrimaryButton>
                </div>
              </form>
            </Dialog.Content>
          </div>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
