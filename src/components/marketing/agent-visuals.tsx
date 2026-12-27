import {
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileCheck2,
  FileSearch,
  FileText,
  Headphones,
  LockKeyhole,
  MessageSquareText,
  ScanLine,
  Search,
  Sparkles,
} from "lucide-react";

import { StatusBadge } from "@/components/ui/status-badge";

function ReportVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[27rem]">
      <div className="flex items-center justify-between gap-3 px-1">
        <span className="xt-meta text-ink-subtle">Today · 09:14</span>
        <span className="inline-flex size-6 items-center justify-center rounded-full border border-line bg-white/[0.06] text-[0.58rem] font-bold text-ink">
          You
        </span>
      </div>

      <div className="ml-auto mt-3 w-fit max-w-[94%] rounded-2xl rounded-br-md border border-line bg-white/[0.08] px-4 py-3.5 backdrop-blur-md sm:max-w-[85%]">
        <p className="text-[0.95rem] leading-relaxed text-ink">
          &ldquo;My headphones stopped working. The left side has no sound.&rdquo;
        </p>
      </div>

      <div className="xt-glass xt-glass-agent mt-4 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-xtrack-primary/40 bg-xtrack-primary/25">
            <Sparkles className="size-4 text-xtrack-orange" />
          </span>
          <div className="min-w-0">
            <p className="xt-meta text-ink-subtle">XTrack agent</p>
            <p className="mt-1.5 text-[0.88rem] leading-relaxed text-ink">
              I can help with that. I&apos;ll find the purchase record and the
              warranty terms first.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <StatusBadge tone="info" dot>
                Searching your vault
              </StatusBadge>
              <StatusBadge tone="neutral" icon={MessageSquareText}>
                No forms needed
              </StatusBadge>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LocateVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[29rem]">
      <div className="xt-glass rounded-[1.75rem] p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20">
              <FileSearch className="size-4 text-xtrack-orange" />
            </span>
            <div className="min-w-0">
              <p className="xt-meta text-ink-subtle">Purchase record</p>
              <p className="text-sm font-semibold text-ink">
                Matched to your message
              </p>
            </div>
          </div>
          <StatusBadge tone="success" icon={CheckCircle2}>
            Found
          </StatusBadge>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-line/70 bg-white/[0.04] p-3.5">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-xtrack-orange/35 bg-xtrack-orange/10">
            <Headphones className="size-4 text-xtrack-orange" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">
              Wireless headphones
            </p>
            <p className="xt-caption mt-0.5 text-ink-muted">
              Northline Electronics · Order 4821
            </p>
          </div>
        </div>

        <dl className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-line/70 bg-xtrack-midnight/35 px-3 py-2.5">
            <dt className="xt-meta text-[0.6rem] text-ink-subtle">
              Purchased
            </dt>
            <dd className="xt-tabular mt-1 text-[0.78rem] font-semibold text-ink">
              12 Jan 2026
            </dd>
          </div>
          <div className="rounded-xl border border-line/70 bg-xtrack-midnight/35 px-3 py-2.5">
            <dt className="xt-meta text-[0.6rem] text-ink-subtle">Price</dt>
            <dd className="xt-tabular mt-1 text-[0.78rem] font-semibold text-ink">
              $249.00
            </dd>
          </div>
          <div className="rounded-xl border border-line/70 bg-xtrack-midnight/35 px-3 py-2.5">
            <dt className="xt-meta text-[0.6rem] text-ink-subtle">Receipt</dt>
            <dd className="mt-1 text-[0.78rem] font-semibold text-ink">
              p.1
            </dd>
          </div>
        </dl>
      </div>

      <div className="xt-glass xt-glass-elevated absolute -right-3 -top-5 hidden items-center gap-2 rounded-full px-3.5 py-2 sm:flex">
        <Search className="size-3.5 text-xtrack-orange" />
        <span className="text-[0.72rem] font-semibold text-ink">
          Order 4821 · exact match
        </span>
      </div>
    </div>
  );
}

function EvidenceVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[29rem]">
      <div className="xt-glass rounded-[1.75rem] p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20">
              <ScanLine className="size-4 text-xtrack-orange" />
            </span>
            <div className="min-w-0">
              <p className="xt-meta text-ink-subtle">Warranty evidence</p>
              <p className="text-sm font-semibold text-ink">
                Pulled from two original documents
              </p>
            </div>
          </div>
          <StatusBadge tone="info">2 sources</StatusBadge>
        </div>

        <div className="mt-4 rounded-2xl border border-xtrack-orange/35 bg-xtrack-orange/[0.08] p-4">
          <p className="xt-meta text-xtrack-orange">
            Warranty wording · receipt.pdf, page 1
          </p>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-ink">
            &ldquo;12-month limited warranty from the date of purchase.&rdquo;
          </p>
        </div>

        <ul className="mt-3 space-y-1.5">
          <li className="flex items-center gap-2.5 rounded-xl border border-line/70 bg-white/[0.03] px-3 py-2.5">
            <FileText className="size-3.5 shrink-0 text-ink-subtle" />
            <span className="text-[0.78rem] font-medium text-ink">
              receipt.pdf
            </span>
            <span className="ml-auto text-[0.68rem] text-ink-subtle">
              Purchase date
            </span>
            <CheckCircle2 className="size-3.5 shrink-0 text-xtrack-orange" />
          </li>
          <li className="flex items-center gap-2.5 rounded-xl border border-line/70 bg-white/[0.03] px-3 py-2.5">
            <FileCheck2 className="size-3.5 shrink-0 text-ink-subtle" />
            <span className="text-[0.78rem] font-medium text-ink">
              warranty-card.pdf
            </span>
            <span className="ml-auto text-[0.68rem] text-ink-subtle">
              Cover length
            </span>
            <CheckCircle2 className="size-3.5 shrink-0 text-xtrack-orange" />
          </li>
        </ul>
      </div>

      <div className="xt-glass absolute -bottom-5 right-3 hidden items-center gap-2 rounded-full px-3.5 py-2 sm:flex">
        <CheckCircle2 className="size-3.5 text-xtrack-orange" />
        <span className="text-[0.72rem] font-semibold text-ink">
          Quote verified on page 1
        </span>
      </div>
    </div>
  );
}

function PeriodVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[29rem]">
      <div className="xt-glass rounded-[1.75rem] p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20">
              <Calculator className="size-4 text-xtrack-orange" />
            </span>
            <div className="min-w-0">
              <p className="xt-meta text-ink-subtle">Warranty period check</p>
              <p className="text-sm font-semibold text-ink">
                Calculated from confirmed dates
              </p>
            </div>
          </div>
          <StatusBadge tone="success" icon={CheckCircle2}>
            Within period
          </StatusBadge>
        </div>

        <dl className="mt-4 space-y-2">
          <div className="flex items-center justify-between gap-4 text-[0.84rem]">
            <dt className="text-ink-muted">Purchased</dt>
            <dd className="xt-tabular font-medium text-ink">12 Jan 2026</dd>
          </div>
          <div className="flex items-center justify-between gap-4 text-[0.84rem]">
            <dt className="text-ink-muted">Cover</dt>
            <dd className="font-medium text-ink">12 months</dd>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-dashed border-line pt-2 text-[0.9rem]">
            <dt className="text-ink-muted">Expires</dt>
            <dd className="xt-tabular font-semibold text-xtrack-orange">
              12 Jan 2027
            </dd>
          </div>
        </dl>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-2 text-[0.66rem] text-ink-subtle">
            <span>12 Jan 2026</span>
            <span>12 Jan 2027</span>
          </div>
          <div className="relative mt-2 h-1.5 rounded-full bg-white/[0.08]">
            <div className="h-full w-[95.6%] rounded-full bg-gradient-to-r from-xtrack-primary to-xtrack-orange" />
            <span className="absolute -top-1 left-[95.6%] size-3.5 -translate-x-1/2 rounded-full border-2 border-xtrack-midnight bg-xtrack-orange" />
          </div>
          <p className="xt-caption mt-2 text-ink-subtle">
            Today is 26 Dec 2026. 17 days remain in the confirmed period.
          </p>
        </div>

        <p className="mt-4 rounded-xl border border-line bg-xtrack-midnight/40 px-3.5 py-3 text-[0.74rem] leading-relaxed text-ink-muted">
          Time validity only. The provider still decides whether the defect is
          covered.
        </p>
      </div>

      <div className="xt-glass xt-glass-elevated absolute -top-5 left-2 hidden items-center gap-2 rounded-full px-3.5 py-2 sm:flex">
        <Clock3 className="size-3.5 text-xtrack-orange" />
        <span className="text-[0.72rem] font-semibold text-ink">
          17 days remaining
        </span>
      </div>
    </div>
  );
}

function DraftVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[30rem]">
      <div className="xt-glass xt-glass-elevated rounded-[1.75rem] p-5">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20">
            <ClipboardCheck className="size-4 text-xtrack-orange" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="xt-meta text-ink-subtle">Claim draft</p>
              <StatusBadge tone="warning" dot>
                Pending your review
              </StatusBadge>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-ink">
              Warranty claim · Wireless headphones
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-line bg-xtrack-midnight/45 p-3.5">
          <p className="xt-meta text-ink-subtle">Draft message</p>
          <p className="mt-2 text-[0.82rem] leading-relaxed text-ink">
            My wireless headphones (order 4821, purchased 12 Jan 2026) lost
            sound in the left channel. I am requesting a repair under the
            12-month limited warranty confirmed in the attached documents.
          </p>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <StatusBadge tone="neutral" icon={FileText}>
            receipt.pdf · p.1
          </StatusBadge>
          <StatusBadge tone="neutral" icon={FileText}>
            warranty-card.pdf · p.1
          </StatusBadge>
        </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
          <span className="xt-button xt-button-secondary min-h-10 flex-1 px-4 text-sm">
            Edit draft
          </span>
          <span className="xt-button xt-button-primary min-h-10 flex-1 px-4 text-sm">
            Approve for export
          </span>
        </div>

        <p className="mt-3 flex items-start gap-2 text-[0.72rem] leading-snug text-ink-muted">
          <LockKeyhole className="mt-px size-3.5 shrink-0 text-xtrack-orange" />
          Draft only. XTrack does not send it anywhere until you approve
          export.
        </p>
      </div>

      <div className="xt-glass absolute -top-5 right-2 hidden items-center gap-2 rounded-full px-3.5 py-2 sm:flex">
        <Sparkles className="size-3.5 text-xtrack-orange" />
        <span className="text-[0.72rem] font-semibold text-ink">
          Prepared from confirmed facts
        </span>
      </div>
    </div>
  );
}

export const agentSteps = [
  {
    index: "01",
    icon: MessageSquareText,
    title: "You report the problem",
    caption: "A plain message is enough. No forms, no order numbers.",
    Visual: ReportVisual,
  },
  {
    index: "02",
    icon: FileSearch,
    title: "XTrack locates the purchase record",
    caption: "It finds the matching item and confirms the purchase details.",
    Visual: LocateVisual,
  },
  {
    index: "03",
    icon: ScanLine,
    title: "XTrack retrieves warranty evidence",
    caption: "The exact wording is pulled from the original documents.",
    Visual: EvidenceVisual,
  },
  {
    index: "04",
    icon: Calculator,
    title: "XTrack checks the confirmed warranty period",
    caption: "Dates are calculated from the terms in writing.",
    Visual: PeriodVisual,
  },
  {
    index: "05",
    icon: ClipboardCheck,
    title: "XTrack prepares a claim draft",
    caption: "A draft is ready for your review. Nothing is sent yet.",
    Visual: DraftVisual,
  },
] as const;
