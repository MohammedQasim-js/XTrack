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
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { StatusBadge } from "@/components/ui/status-badge";
import { AskXTrack } from "@/components/workspace/overview/ask-xtrack";
import { DeadlineLoadChart } from "@/components/workspace/overview/deadline-load-chart";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import { WorkspacePanel } from "@/components/workspace/panel";
import { WorkspaceStateGate } from "@/components/workspace/preview-state";
import { StatCard } from "@/components/workspace/stat-card";
import {
  attentionKindMeta,
  DEMO_TODAY,
  demoActivity,
  demoAttentionItems,
  demoProducts,
  demoSubscriptions,
  demoTimelineEvents,
  timelineKindMeta,
  type ActivityKind,
  type AttentionKind,
} from "@/lib/demo/data";
import {
  countdownLabel,
  daysBetween,
  formatLongDate,
  formatShortDate,
} from "@/lib/format";

export const metadata: Metadata = {
  title: "Overview",
};

const attentionIcons: Record<AttentionKind, LucideIcon> = {
  "missing-document": FileQuestion,
  conflict: Scale,
  deadline: CalendarClock,
};

const activityIcons: Record<ActivityKind, LucideIcon> = {
  upload: UploadCloud,
  document: FileCheck2,
  confirmation: UserCheck,
  agent: Sparkles,
  draft: FilePenLine,
};

export default function OverviewPage() {
  const activeSubscriptions = demoSubscriptions.filter(
    (subscription) => subscription.status === "active",
  ).length;
  const confirmedWarranties = demoProducts.filter(
    (product) => product.warrantyStatus !== "unconfirmed",
  ).length;
  const unconfirmedWarranties = demoProducts.length - confirmedWarranties;
  const upcomingRenewals = demoSubscriptions.filter((subscription) => {
    if (!subscription.nextRenewal) return false;
    const days = daysBetween(DEMO_TODAY, subscription.nextRenewal);
    return days >= 0 && days <= 30;
  }).length;

  const upcomingEvents = demoTimelineEvents
    .filter((event) => daysBetween(DEMO_TODAY, event.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow={`Overview · ${formatLongDate(DEMO_TODAY)}`}
          title="Welcome back"
          description="Here's what needs your attention."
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

        <div className="mt-7 grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard
            label="Total tracked items"
            value={String(demoProducts.length + demoSubscriptions.length)}
            hint={`${demoProducts.length} products · ${demoSubscriptions.length} subscriptions`}
            icon={Archive}
            href="/vault"
          />
          <StatCard
            label="Active subscriptions"
            value={String(activeSubscriptions)}
            hint={`of ${demoSubscriptions.length} tracked subscriptions`}
            icon={RefreshCw}
            href="/vault"
          />
          <StatCard
            label="Confirmed warranty periods"
            value={String(confirmedWarranties)}
            hint={`${unconfirmedWarranties} products need confirmation`}
            icon={ShieldCheck}
            href="/vault"
          />
          <StatCard
            label="Upcoming renewals"
            value={String(upcomingRenewals)}
            hint="In the next 30 days"
            icon={CalendarClock}
            href="/timeline"
          />
        </div>

        <div className="mt-5">
          <AskXTrack />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-5">
            <WorkspacePanel
              title="Attention Required"
              description="Missing documents, conflicting facts, and approaching deadlines."
              icon={CircleAlert}
              action={
                <StatusBadge tone="warning">
                  {demoAttentionItems.length} items
                </StatusBadge>
              }
              bodyClassName="px-2 pb-2 sm:px-3 sm:pb-3"
            >
              <ul className="divide-y divide-line">
                {demoAttentionItems.map((item) => {
                  const Icon = attentionIcons[item.kind];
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
                            <StatusBadge
                              tone={attentionKindMeta[item.kind].tone}
                            >
                              {attentionKindMeta[item.kind].label}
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
              <ul className="divide-y divide-line">
                {upcomingEvents.map((event) => {
                  const [day, month] = formatShortDate(event.date).split(" ");
                  return (
                    <li key={event.id}>
                      <Link
                        href={event.href}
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
                            {event.title}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-xs text-ink-subtle">
                              {timelineKindMeta[event.kind].label}
                            </span>
                            <span aria-hidden="true" className="text-ink-subtle">
                              ·
                            </span>
                            <span className="xt-tabular text-xs font-medium text-ink-muted">
                              {countdownLabel(event.date, DEMO_TODAY)}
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
            </WorkspacePanel>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <WorkspacePanel
              title="Deadline load"
              description="Every event type, grouped by week from today."
              icon={CalendarDays}
              action={
                <StatusBadge tone="info">Next 6 weeks</StatusBadge>
              }
            >
              <DeadlineLoadChart
                events={demoTimelineEvents}
                today={DEMO_TODAY}
              />
            </WorkspacePanel>

            <WorkspacePanel
              title="Recent Activity"
              description="Uploads, confirmations, and agent workflows."
              icon={Sparkles}
              bodyClassName="px-2 pb-2 sm:px-3 sm:pb-3"
            >
              <ul className="divide-y divide-line">
                {demoActivity.map((item) => {
                  const Icon = activityIcons[item.kind];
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
                            <span className="text-sm font-semibold text-ink">
                              {item.title}
                            </span>
                            <time
                              dateTime={`${item.date}T${item.time}:00`}
                              className="xt-tabular shrink-0 text-xs text-ink-subtle"
                            >
                              {formatShortDate(item.date)} · {item.time}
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
            </WorkspacePanel>
          </div>
        </div>
      </PageContainer>
    </WorkspaceStateGate>
  );
}
