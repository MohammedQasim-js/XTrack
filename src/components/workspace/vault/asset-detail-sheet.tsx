"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowRight,
  CalendarDays,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  documentTypeIcons,
  getAssetIcon,
} from "@/components/workspace/asset-icons";
import {
  DocumentStatusBadge,
  EvidenceBadge,
  SubscriptionStatusBadge,
  WarrantyBadge,
} from "@/components/workspace/badges";
import { stageAgentPrompt } from "@/lib/agent-prompt";
import {
  billingCycleMeta,
  DEMO_TODAY,
  demoTimelineEvents,
  documentTypeMeta,
  subscriptionStatusMeta,
  getProductDocuments,
  getSubscriptionDocuments,
  type DemoAsset,
} from "@/lib/demo/data";
import {
  countdownLabel,
  daysBetween,
  daysLeftLabel,
  formatCurrency,
  formatDate,
  formatShortDate,
} from "@/lib/format";

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="xt-caption shrink-0 text-ink-subtle">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-ink">
        {children}
      </dd>
    </div>
  );
}

interface AssetDetailSheetProps {
  asset: DemoAsset | null;
  onClose: () => void;
}

/**
 * Right-side details panel for a product or subscription. Shows the sample
 * record, its evidence, and its next timeline dates.
 */
export function AssetDetailSheet({ asset, onClose }: AssetDetailSheetProps) {
  const router = useRouter();

  return (
    <Dialog.Root
      open={asset !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="xt-glass-overlay fixed inset-0 z-50" />
        <Dialog.Content className="xt-sheet fixed inset-y-0 right-0 z-50 flex w-full max-w-[30rem] flex-col overflow-hidden">
          {asset ? <SheetBody asset={asset} onClose={onClose} router={router} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SheetBody({
  asset,
  onClose,
  router,
}: {
  asset: DemoAsset;
  onClose: () => void;
  router: ReturnType<typeof useRouter>;
}) {
  const Icon = getAssetIcon(asset);
  const isProduct = asset.kind === "product";
  const documents = isProduct
    ? getProductDocuments(asset)
    : getSubscriptionDocuments(asset);
  const relatedEvents = demoTimelineEvents
    .filter(
      (event) =>
        event.assetId === asset.id && daysBetween(DEMO_TODAY, event.date) >= 0,
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);

  const subtitle = isProduct
    ? `${asset.merchant} · ${asset.category}`
    : asset.provider;

  const prompt = isProduct
    ? `Check my warranty for ${asset.name}.`
    : `Check the renewal for ${asset.name}.`;

  const askAgent = () => {
    stageAgentPrompt(prompt);
    onClose();
    router.push("/agent");
  };

  return (
    <>
      <div className="border-b border-line px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3 pr-10">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
            <Icon aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="xt-meta text-ink-subtle">
              {isProduct ? "Product record" : "Subscription record"}
            </p>
            <Dialog.Title className="xt-heading-3 mt-1.5">
              {asset.name}
            </Dialog.Title>
            <Dialog.Description className="xt-caption mt-1 text-ink-muted">
              {subtitle}
            </Dialog.Description>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {isProduct ? (
            <>
              <WarrantyBadge status={asset.warrantyStatus} />
              <EvidenceBadge status={asset.evidenceStatus} />
            </>
          ) : (
            <>
              <SubscriptionStatusBadge status={asset.status} />
              <EvidenceBadge status={asset.evidenceStatus} />
            </>
          )}
        </div>
        <IconButton
          className="absolute right-4 top-4"
          label="Close details"
          icon={<X />}
          size="sm"
          variant="ghost"
          onClick={onClose}
        />
      </div>

      <div className="xt-scroll min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
        <section aria-label="Record details">
          <h3 className="xt-meta mb-2 text-ink-subtle">Details</h3>
          <dl className="divide-y divide-line border-y border-line">
            {isProduct ? (
              <>
                <DetailRow label="Merchant">{asset.merchant}</DetailRow>
                <DetailRow label="Category">{asset.category}</DetailRow>
                <DetailRow label="Purchase date">
                  {asset.purchaseDate
                    ? formatDate(asset.purchaseDate)
                    : "Not confirmed"}
                </DetailRow>
                <DetailRow label="Amount">
                  <span className="xt-tabular">
                    {formatCurrency(asset.amount, asset.currency)}
                  </span>
                </DetailRow>
                <DetailRow label="Warranty">
                  {asset.warrantyEnd ? (
                    <span>
                      {formatDate(asset.warrantyEnd)}
                      {daysLeftLabel(asset.warrantyEnd, DEMO_TODAY) ? (
                        <span className="xt-tabular block text-xs font-normal text-ink-subtle">
                          {daysLeftLabel(asset.warrantyEnd, DEMO_TODAY)}
                        </span>
                      ) : null}
                    </span>
                  ) : (
                    "Not confirmed"
                  )}
                </DetailRow>
              </>
            ) : (
              <>
                <DetailRow label="Provider">{asset.provider}</DetailRow>
                <DetailRow label="Billing amount">
                  <span className="xt-tabular">
                    {formatCurrency(asset.amount, asset.currency)}
                    <span className="font-normal text-ink-subtle">
                      {asset.cycle === "monthly" ? " / month" : " / year"}
                    </span>
                  </span>
                </DetailRow>
                <DetailRow label="Billing cycle">
                  {billingCycleMeta[asset.cycle]}
                </DetailRow>
                <DetailRow label="Next renewal">
                  {asset.nextRenewal ? (
                    <span>
                      {formatDate(asset.nextRenewal)}
                      <span className="xt-tabular block text-xs font-normal text-ink-subtle">
                        {countdownLabel(asset.nextRenewal, DEMO_TODAY)}
                      </span>
                    </span>
                  ) : asset.accessEnds ? (
                    <span>
                      No renewal
                      <span className="block text-xs font-normal text-ink-subtle">
                        Access ends {formatDate(asset.accessEnds)}
                      </span>
                    </span>
                  ) : (
                    "None scheduled"
                  )}
                </DetailRow>
                <DetailRow label="Cancellation deadline">
                  {asset.cancellationDeadline ? (
                    <span>
                      {formatDate(asset.cancellationDeadline)}
                      <span className="xt-tabular block text-xs font-normal text-ink-subtle">
                        {daysLeftLabel(asset.cancellationDeadline, DEMO_TODAY)}
                      </span>
                    </span>
                  ) : (
                    "Not applicable"
                  )}
                </DetailRow>
              </>
            )}
          </dl>
        </section>

        {asset.note ? (
          <p className="rounded-2xl border border-xtrack-orange/30 bg-xtrack-orange/[0.07] px-4 py-3 text-sm leading-relaxed text-ink-muted">
            {asset.note}
          </p>
        ) : null}

        <section>
          <h3 className="xt-meta mb-2 text-ink-subtle">
            {isProduct ? "Warranty" : "Billing evidence"}
          </h3>
          <div className="rounded-2xl border border-line bg-white/[0.03] p-4">
            <p className="text-sm font-medium text-ink">
              {isProduct ? asset.warrantyNote : asset.evidenceNote}
            </p>
            <p className="xt-caption mt-1 text-ink-muted">
              {isProduct
                ? asset.evidenceNote
                : `Billing status: ${subscriptionStatusMeta[asset.status].label}. Billing dates come from the linked notice.`}
            </p>
          </div>
        </section>

        <section>
          <h3 className="xt-meta mb-2 text-ink-subtle">
            Evidence documents ({documents.length})
          </h3>
          {documents.length > 0 ? (
            <ul className="space-y-2">
              {documents.map((document) => {
                const DocIcon = documentTypeIcons[document.type];
                return (
                  <li
                    key={document.id}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-white/[0.03] px-3 py-2.5"
                  >
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-deep-teal/40 text-ink">
                      <DocIcon aria-hidden="true" className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">
                        {document.name}
                      </span>
                      <span className="xt-caption block text-ink-subtle">
                        {documentTypeMeta[document.type]} · {document.size}
                      </span>
                    </span>
                    <DocumentStatusBadge status={document.status} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-line px-4 py-4 text-sm text-ink-muted">
              No source document is linked to this record yet.
            </p>
          )}
          <Link
            href="/documents"
            onClick={onClose}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-xtrack-orange"
          >
            Open Documents
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </section>

        {relatedEvents.length > 0 ? (
          <section>
            <h3 className="xt-meta mb-2 text-ink-subtle">
              Related dates
            </h3>
            <ul className="space-y-2">
              {relatedEvents.map((event) => (
                <li
                  key={event.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-white/[0.03] px-3 py-3"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">
                      {event.title}
                    </span>
                    <span className="xt-tabular xt-caption mt-0.5 block text-ink-subtle">
                      {formatShortDate(event.date)}
                    </span>
                  </span>
                  <span className="xt-tabular shrink-0 text-xs font-medium text-ink-muted">
                    {countdownLabel(event.date, DEMO_TODAY)}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              href="/timeline"
              onClick={onClose}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-xtrack-orange"
            >
              <CalendarDays aria-hidden="true" className="size-3.5" />
              Open the timeline
            </Link>
          </section>
        ) : null}

        <p className="xt-caption text-ink-subtle">
          Demo record from the sample data layer. No file on this screen is a
          saved user upload.
        </p>
      </div>

      <div className="border-t border-line px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <PrimaryButton
            onClick={askAgent}
            icon={<Sparkles />}
            className="flex-1"
          >
            Ask XTrack about this item
          </PrimaryButton>
          <SecondaryButton href="/timeline" onClick={onClose}>
            Timeline
          </SecondaryButton>
        </div>
        <p className="xt-caption mt-2.5 text-ink-subtle">
          Opens the AI Agent with a ready-to-send prompt. Nothing is sent
          automatically.
        </p>
      </div>
    </>
  );
}
