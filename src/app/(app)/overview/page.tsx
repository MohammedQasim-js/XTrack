import type { Metadata } from "next";
import {
  Archive,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CircleAlert,
  FileCheck2,
  FilePenLine,
  FileQuestion,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  Upload,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageContainer } from "@/components/ui/page-container";
import { StatusBadge } from "@/components/ui/status-badge";
import { AskXTrack } from "@/components/workspace/overview/ask-xtrack";
import { DeadlineLoadChart } from "@/components/workspace/overview/deadline-load-chart";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import { WorkspacePanel } from "@/components/workspace/panel";
import {
  WorkspaceSkeleton,
  WorkspaceStateGate,
} from "@/components/workspace/preview-state";
import { StatCard } from "@/components/workspace/stat-card";
import {
  countdownLabel,
  daysBetween,
  formatLongDate,
  formatShortDate,
} from "@/lib/format";
import { getAuthenticatedUserDTO } from "@/lib/supabase/auth";
import { listVaultItemsWithEvaluations } from "@/server/services/vault-service";
import { listAgentRuns } from "@/server/services/workspace-records-service";

export const metadata: Metadata = {
  title: "Overview",
};

const DEADLINE_LABELS: Record<string, string> = {
  warranty_expiry: "Warranty expiry",
  subscription_renewal: "Subscription renewal",
  cancellation_deadline: "Cancellation deadline",
  action_reminder: "Action reminder",
};

async function OverviewContent() {
  const user = await getAuthenticatedUserDTO("/overview");
  const [vaultBundle, agentRuns] = await Promise.all([
    listVaultItemsWithEvaluations(),
    listAgentRuns(),
  ]);

  const {
    items: vaultItems,
    evaluations,
    documents,
    evidence,
    deadlines,
    drafts,
    asOfDate: todayIso,
    timezone,
  } = vaultBundle;

  const activeItems = vaultItems.filter((item) => item.status !== "archived");
  const products = activeItems.filter((item) => item.item_type === "product");
  const subscriptions = activeItems.filter(
    (item) => item.item_type === "subscription",
  );
  const activeSubscriptions = subscriptions.filter(
    (item) => item.status === "active" || item.status === "expiring",
  ).length;

  // Deterministic warranty counts (ONLY confirmed within_period, never guessing).
  const warrantiesWithinPeriod = products.filter(
    (item) => evaluations[item.id]?.warranty?.status === "within_period",
  ).length;
  const warrantiesUnknown = products.filter(
    (item) => evaluations[item.id]?.warranty?.status === "unknown",
  ).length;
  const warrantiesExpired = products.filter(
    (item) => evaluations[item.id]?.warranty?.status === "expired",
  ).length;

  // Upcoming renewals strictly from deterministic subscription evaluations.
  const upcomingRenewals = subscriptions.filter((item) => {
    const sub = evaluations[item.id]?.subscription;
    if (!sub || !sub.nextRenewalDate || sub.status === "canceled") return false;
    const days = daysBetween(todayIso, sub.nextRenewalDate);
    return days >= 0 && days <= 30;
  }).length;

  const vaultById = new Map(vaultItems.map((item) => [item.id, item]));

  // Dynamic "Items needing attention" count from evaluations + approaching deadlines.
  const itemsNeedingAttentionIds = new Set<string>();
  for (const item of activeItems) {
    const ev = evaluations[item.id];
    if (ev && ev.readiness.label !== "VERIFIED") {
      itemsNeedingAttentionIds.add(item.id);
    }
  }

  // Build real attention feed from live rules evaluations, conflicts & deadlines.
  const attentionItems: Array<{
    id: string;
    kind: "missing-document" | "conflict" | "deadline";
    label: string;
    tone: "warning" | "info" | "danger";
    title: string;
    description: string;
    cta: string;
    href: string;
  }> = [];

  for (const row of evidence) {
    if (row.review_status === "conflicting") {
      const linked = row.vault_item_id
        ? vaultById.get(row.vault_item_id)
        : undefined;
      if (linked) itemsNeedingAttentionIds.add(linked.id);
      attentionItems.push({
        id: `conflict-${row.id}`,
        kind: "conflict",
        label: "CONFLICT",
        tone: "danger",
        title: `${linked?.name ?? "Item"} · ${row.field_name} conflict`,
        description:
          row.source_text ??
          "Extracted values disagree. Review the source document before acting.",
        cta: "Open item detail",
        href: linked ? `/vault/${linked.id}` : "/vault",
      });
    }
  }

  for (const item of activeItems) {
    const ev = evaluations[item.id];
    if (!ev || ev.readiness.label === "VERIFIED") continue;
    attentionItems.push({
      id: `readiness-${item.id}`,
      kind: "missing-document",
      label: ev.readiness.label,
      tone:
        ev.readiness.label === "ACTION REQUIRED"
          ? "warning"
          : ev.readiness.label === "NEEDS REVIEW"
            ? "warning"
            : "info",
      title: item.name,
      description:
        ev.readiness.reasons[0] ??
        "Review and confirm missing or unverified fields.",
      cta: "Open detail",
      href: `/vault/${item.id}`,
    });
  }

  const upcomingDeadlines = deadlines
    .filter((deadline) => {
      if (deadline.status !== "upcoming") return false;
      const dateIso = deadline.due_at.slice(0, 10);
      return daysBetween(todayIso, dateIso) >= 0;
    })
    .sort((a, b) => a.due_at.localeCompare(b.due_at));

  for (const deadline of upcomingDeadlines) {
    const dateIso = deadline.due_at.slice(0, 10);
    const days = daysBetween(todayIso, dateIso);
    if (days <= 14) {
      const linked = vaultById.get(deadline.vault_item_id);
      itemsNeedingAttentionIds.add(deadline.vault_item_id);
      attentionItems.push({
        id: `deadline-${deadline.id}`,
        kind: "deadline",
        label: "Approaching deadline",
        tone: "info",
        title: `${linked?.name ?? "Tracked item"} · ${DEADLINE_LABELS[deadline.deadline_type] ?? "Deadline"}`,
        description: `Due ${formatShortDate(dateIso)} (${countdownLabel(dateIso, todayIso)}).`,
        cta: "Open Timeline",
        href: "/timeline",
      });
    }
  }

  const chartEvents = [
    ...upcomingDeadlines.map((d) => ({ date: d.due_at.slice(0, 10) })),
    ...subscriptions
      .filter((s) => {
        const sub = evaluations[s.id]?.subscription;
        return sub && sub.nextRenewalDate && sub.status !== "canceled";
      })
      .map((s) => ({ date: evaluations[s.id].subscription!.nextRenewalDate! })),
  ];

  // Merge real recent activity rows across documents, drafts, and agent runs.
  const activity = [
    ...documents.slice(0, 4).map((doc) => ({
      id: `doc-${doc.id}`,
      kind: "upload" as const,
      timestamp: doc.created_at,
      title: `Document uploaded: ${doc.file_name}`,
      description: `Status: ${doc.processing_status}. Stored privately in xtrack-documents.`,
      href: `/documents/${doc.id}`,
    })),
    ...drafts.slice(0, 3).map((draft) => ({
      id: `draft-${draft.id}`,
      kind: "draft" as const,
      timestamp: draft.updated_at,
      title: `Draft updated: ${draft.subject}`,
      description: `Status: ${draft.status.replace("_", " ")}.`,
      href: "/drafts",
    })),
    ...agentRuns.slice(0, 3).map((run) => ({
      id: `run-${run.id}`,
      kind: "agent" as const,
      timestamp: run.completed_at ?? run.started_at,
      title: `Agent run: ${run.intent}`,
      description: `Status: ${run.status}.`,
      href: "/agent",
    })),
  ]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 6);

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow={`Overview · ${formatLongDate(todayIso)} · ${timezone}`}
          title="Welcome back"
          description={`Here's what needs your attention, ${user.fullName}.`}
          actions={
            <>
              <SecondaryButton href="/documents" icon={<Upload />}>
                Add a document
              </SecondaryButton>
              <PrimaryButton href="/agent" icon={<Sparkles />}>
                Open AI Agent
              </PrimaryButton>
            </>
          }
        />

        <div className="mt-7 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          <StatCard
            label="Total tracked products"
            value={String(products.length)}
            hint={`${activeItems.length} total non-archived items`}
            icon={Archive}
            href="/vault"
          />
          <StatCard
            label="Active subscriptions"
            value={String(activeSubscriptions)}
            hint={`of ${subscriptions.length} tracked subscriptions`}
            icon={RefreshCw}
            href="/vault"
          />
          <StatCard
            label="Upcoming renewals"
            value={String(upcomingRenewals)}
            hint="Confirmed next 30 days"
            icon={CalendarClock}
            href="/timeline"
          />
          <StatCard
            label="Warranties within period"
            value={String(warrantiesWithinPeriod)}
            hint={`${warrantiesUnknown} unknown · ${warrantiesExpired} expired`}
            icon={ShieldCheck}
            href="/vault"
          />
          <StatCard
            label="Items needing attention"
            value={String(itemsNeedingAttentionIds.size)}
            hint="Missing, unconfirmed or due soon"
            icon={CircleAlert}
            href="/vault"
          />
        </div>

        <div className="mt-5">
          <AskXTrack />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-5">
            <WorkspacePanel
              title="Attention Required"
              description="Missing evidence, unconfirmed values, conflicts, and approaching deadlines."
              icon={CircleAlert}
              action={
                <StatusBadge
                  tone={attentionItems.length > 0 ? "warning" : "success"}
                >
                  {attentionItems.length}{" "}
                  {attentionItems.length === 1 ? "item" : "items"}
                </StatusBadge>
              }
              bodyClassName="px-2 pb-2 sm:px-3 sm:pb-3"
            >
              {attentionItems.length === 0 ? (
                <div className="px-3 py-4">
                  <EmptyState
                    icon={ShieldCheck}
                    title="Nothing needs your attention"
                    description="Add products, subscriptions, or documents to start tracking warranties and deadlines."
                    action={
                      <SecondaryButton href="/vault" size="sm">
                        Open My Vault
                      </SecondaryButton>
                    }
                    className="border-0 bg-transparent bg-none py-6 shadow-none"
                  />
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {attentionItems.slice(0, 6).map((item) => {
                    const Icon =
                      item.kind === "missing-document"
                        ? FileQuestion
                        : item.kind === "conflict"
                          ? Scale
                          : CalendarClock;
                    return (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          className="group flex items-start gap-3 rounded-2xl px-3 py-3.5 transition-colors duration-200 hover:bg-white/[0.04]"
                        >
                          <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-xtrack-orange/35 bg-xtrack-orange/10 text-xtrack-orange">
                            <Icon aria-hidden="true" className="size-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <StatusBadge tone={item.tone}>
                                {item.label}
                              </StatusBadge>
                            </span>
                            <span className="mt-2 block text-sm font-semibold text-ink">
                              {item.title}
                            </span>
                            <span className="xt-caption mt-1 block text-ink-muted">
                              {item.description}
                            </span>
                            <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-xtrack-orange">
                              {item.cta}
                              <ArrowRight
                                aria-hidden="true"
                                className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                              />
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </WorkspacePanel>

            <WorkspacePanel
              title="Upcoming Timeline"
              description="Next renewal and warranty dates, in order."
              icon={CalendarDays}
              action={
                <Link
                  href="/timeline"
                  className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold text-xtrack-orange transition-colors hover:bg-xtrack-orange/10"
                >
                  Full timeline
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              }
              bodyClassName="px-2 pb-2 sm:px-3 sm:pb-3"
            >
              {upcomingDeadlines.length === 0 ? (
                <div className="px-3 py-4">
                  <EmptyState
                    icon={CalendarDays}
                    title="No upcoming deadlines yet"
                    description="Upcoming warranty expiries, renewals, and reminders will appear here once confirmed."
                    className="border-0 bg-transparent bg-none py-6 shadow-none"
                  />
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {upcomingDeadlines.slice(0, 5).map((deadline) => {
                    const dateIso = deadline.due_at.slice(0, 10);
                    const [day, month] = formatShortDate(dateIso).split(" ");
                    const linked = vaultById.get(deadline.vault_item_id);
                    return (
                      <li key={deadline.id}>
                        <Link
                          href="/timeline"
                          className="group flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors duration-200 hover:bg-white/[0.04]"
                        >
                          <span className="flex w-12 shrink-0 flex-col items-center rounded-xl border border-line bg-white/[0.04] py-1.5">
                            <span className="xt-tabular font-display text-lg font-bold leading-none text-ink">
                              {day}
                            </span>
                            <span className="xt-meta mt-1 text-[0.6rem] text-ink-subtle">
                              {month}
                            </span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-ink">
                              {deadline.title ??
                                `${linked?.name ?? "Tracked item"} · ${DEADLINE_LABELS[deadline.deadline_type] ?? "Deadline"}`}
                            </span>
                            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="xt-tabular text-xs font-medium text-ink-muted">
                                {countdownLabel(dateIso, todayIso)}
                              </span>
                            </span>
                          </span>
                          <ArrowRight
                            aria-hidden="true"
                            className="size-4 shrink-0 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink"
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </WorkspacePanel>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <WorkspacePanel
              title="Deadline load"
              description="Tracked deadlines and active renewals grouped by week."
              icon={CalendarDays}
              action={<StatusBadge tone="info">Next 6 weeks</StatusBadge>}
            >
              <DeadlineLoadChart events={chartEvents} today={todayIso} />
            </WorkspacePanel>

            <WorkspacePanel
              title="Recent Activity"
              description="Document uploads, drafts, and completed agent workflows."
              icon={Sparkles}
              bodyClassName="px-2 pb-2 sm:px-3 sm:pb-3"
            >
              {activity.length === 0 ? (
                <div className="px-3 py-4">
                  <EmptyState
                    icon={FileCheck2}
                    title="No activity recorded yet"
                    description="Upload a receipt or add an item to My Vault to start your audit trail."
                    action={
                      <SecondaryButton href="/documents" size="sm">
                        Upload a document
                      </SecondaryButton>
                    }
                    className="border-0 bg-transparent bg-none py-6 shadow-none"
                  />
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {activity.map((item) => {
                    const Icon =
                      item.kind === "upload"
                        ? UploadCloud
                        : item.kind === "draft"
                          ? FilePenLine
                          : Sparkles;
                    const dateIso = item.timestamp.slice(0, 10);
                    return (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          className="group flex items-start gap-3 rounded-2xl px-3 py-3.5 transition-colors duration-200 hover:bg-white/[0.04]"
                        >
                          <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20 text-ink">
                            <Icon
                              aria-hidden="true"
                              className="size-4 text-xtrack-orange"
                            />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                              <span className="truncate text-sm font-semibold text-ink">
                                {item.title}
                              </span>
                              <time
                                dateTime={item.timestamp}
                                className="xt-tabular shrink-0 text-xs text-ink-subtle"
                              >
                                {formatShortDate(dateIso)}
                              </time>
                            </span>
                            <span className="xt-caption mt-1 block text-ink-muted">
                              {item.description}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </WorkspacePanel>
          </div>
        </div>
      </PageContainer>
    </WorkspaceStateGate>
  );
}

export default function OverviewPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <OverviewContent />
    </Suspense>
  );
}
