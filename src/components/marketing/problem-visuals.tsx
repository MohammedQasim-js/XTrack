import {
  BellRing,
  Cloud,
  FileQuestion,
  FileText,
  Folder,
  FolderOpen,
  Headphones,
  ReceiptText,
  Search,
  ShieldCheck,
} from "lucide-react";

import { ParallaxLayer } from "@/components/marketing/story";
import { StatusBadge } from "@/components/ui/status-badge";

const documents = [
  { name: "Budget notes.pdf", meta: "2.4 MB" },
  { name: "Travel plans.docx", meta: "840 KB" },
  { name: "Screenshots", meta: "23 items" },
  { name: "Scans 2025", meta: "12 files" },
] as const;

const folders = [
  "Home",
  "Travel",
  "Electronics",
  "Receipts",
  "Scans",
  "Misc",
] as const;

const notifications = [
  { title: "Package delivered", meta: "Yesterday" },
  { title: "Weekly digest", meta: "Mon" },
  { title: "New sign-in", meta: "Sun" },
  { title: "Photos backed up", meta: "Sat" },
  { title: "Saved search alert", meta: "Fri" },
] as const;

const evidenceGaps = [
  "Receipt — no match in Downloads",
  "Purchase date — not confirmed",
  "Warranty terms — no document",
] as const;

/** A receipt buried under everyday documents. */
export function BuriedReceiptVisual() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-[19rem] w-full max-w-[30rem] sm:h-[20rem]"
    >
      <ParallaxLayer
        from={-26}
        to={26}
        className="absolute inset-x-2 top-0 z-10 sm:inset-x-6"
      >
        <div className="xt-glass rounded-[1.75rem] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-8 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20">
                <FolderOpen className="size-4 text-xtrack-orange" />
              </span>
              <div>
                <p className="xt-meta text-ink-subtle">Downloads</p>
                <p className="text-sm font-semibold text-ink">Documents</p>
              </div>
            </div>
            <span className="xt-meta rounded-full border border-line px-2.5 py-1 text-ink-subtle">
              47 files
            </span>
          </div>

          <ul className="mt-3.5 space-y-1.5">
            {documents.map((doc) => (
              <li
                key={doc.name}
                className="flex items-center justify-between gap-3 rounded-xl border border-line/70 bg-white/[0.03] px-3 py-2"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <FileText className="size-3.5 shrink-0 text-ink-subtle" />
                  <span className="truncate text-[0.78rem] font-medium text-ink-muted">
                    {doc.name}
                  </span>
                </span>
                <span className="xt-tabular shrink-0 text-[0.68rem] text-ink-subtle">
                  {doc.meta}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </ParallaxLayer>

      {/* The receipt peeks out from under the stack at a slower speed. */}
      <ParallaxLayer
        from={40}
        to={-44}
        className="absolute bottom-0 right-3 z-0 w-[13rem] sm:right-6"
      >
        <div className="xt-glass rotate-[4deg] rounded-2xl border-xtrack-orange/35 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <ReceiptText className="size-4 text-xtrack-orange" />
              <span className="text-[0.78rem] font-semibold text-ink">
                receipt.pdf
              </span>
            </span>
            <span className="xt-tabular text-[0.66rem] text-ink-subtle">
              12 Jan 2026
            </span>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-dashed border-line pt-2.5">
            <span className="text-[0.74rem] text-ink-muted">
              Wireless headphones
            </span>
            <span className="xt-tabular text-[0.78rem] font-semibold text-ink">
              $249.00
            </span>
          </div>
        </div>
      </ParallaxLayer>

      <ParallaxLayer
        from={56}
        to={-56}
        className="absolute bottom-2 left-0 z-20"
      >
        <div className="xt-glass flex items-center gap-2 rounded-full px-3.5 py-2">
          <span className="size-1.5 rounded-full bg-xtrack-orange" />
          <span className="text-[0.72rem] font-semibold text-ink">
            Buried in 47 files
          </span>
        </div>
      </ParallaxLayer>
    </div>
  );
}

/** A warranty card tucked into the wrong folder. */
export function HiddenWarrantyVisual() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-[19rem] w-full max-w-[30rem] sm:h-[20rem]"
    >
      <ParallaxLayer
        from={-24}
        to={24}
        className="absolute inset-x-2 top-0 z-0 sm:inset-x-6"
      >
        <div className="xt-glass rounded-[1.75rem] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-8 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20">
                <Folder className="size-4 text-xtrack-orange" />
              </span>
              <p className="text-sm font-semibold text-ink">Folders</p>
            </div>
            <span className="xt-meta text-ink-subtle">6 places</span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {folders.map((folder) => (
              <div
                key={folder}
                className="flex flex-col gap-1.5 rounded-xl border border-line/70 bg-white/[0.03] px-3 py-2.5"
              >
                <Folder className="size-3.5 text-ink-subtle" />
                <span className="text-[0.72rem] font-medium text-ink-muted">
                  {folder}
                </span>
              </div>
            ))}
          </div>
        </div>
      </ParallaxLayer>

      <ParallaxLayer
        from={34}
        to={-38}
        className="absolute inset-x-0 bottom-0 z-10"
      >
        <div className="relative mx-auto h-[12rem] w-full max-w-[26rem]">
          {/* Folder sleeve: the card is half inside it. */}
          <div className="absolute inset-x-10 bottom-0 h-[5rem] rounded-2xl border border-line bg-xtrack-deep-teal/60 backdrop-blur-xl sm:inset-x-20">
            <span className="absolute -top-3 left-5 rounded-t-lg border border-b-0 border-line bg-xtrack-deep-teal/80 px-3 py-1 text-[0.62rem] font-semibold text-ink-muted">
              Misc
            </span>
            <span className="xt-meta absolute bottom-3 left-5 text-ink-subtle">
              Folder · 9 items
            </span>
          </div>

          <div className="xt-glass absolute bottom-[3.25rem] left-1/2 w-[13rem] -translate-x-1/2 -rotate-[4deg] rounded-2xl border-xtrack-orange/35 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-xtrack-orange" />
                <span className="text-[0.78rem] font-semibold text-ink">
                  Warranty card
                </span>
              </span>
              <span className="xt-meta text-ink-subtle">PDF</span>
            </div>
            <p className="mt-2 text-[0.74rem] leading-snug text-ink-muted">
              12-month limited warranty from the date of purchase.
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-2 text-[0.68rem] text-ink-subtle">
              <span>Wireless headphones</span>
              <span>p.1</span>
            </div>
          </div>
        </div>
      </ParallaxLayer>
    </div>
  );
}

/** A renewal notice lost in a stream of alerts. */
export function BuriedRenewalVisual() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-[19rem] w-full max-w-[30rem] sm:h-[20rem]"
    >
      <ParallaxLayer
        from={-24}
        to={24}
        className="absolute inset-x-2 top-0 z-0 sm:inset-x-6"
      >
        <div className="xt-glass rounded-[1.75rem] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-8 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20">
                <BellRing className="size-4 text-xtrack-orange" />
              </span>
              <p className="text-sm font-semibold text-ink">Notifications</p>
            </div>
            <StatusBadge tone="warning" dot>
              47 new
            </StatusBadge>
          </div>

          <ul className="mt-3.5 space-y-1.5">
            {notifications.map((item) => (
              <li
                key={item.title}
                className="flex items-center justify-between gap-3 rounded-xl border border-line/70 bg-white/[0.03] px-3 py-2"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="size-1.5 shrink-0 rounded-full bg-ink-subtle/60" />
                  <span className="truncate text-[0.78rem] font-medium text-ink-muted">
                    {item.title}
                  </span>
                </span>
                <span className="shrink-0 text-[0.68rem] text-ink-subtle">
                  {item.meta}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </ParallaxLayer>

      {/* The one notice that matters rises out of the pile. */}
      <ParallaxLayer
        from={46}
        to={-46}
        className="absolute bottom-1 right-1 z-20 w-[16rem] sm:right-3"
      >
        <div className="xt-glass xt-glass-elevated rotate-[2deg] rounded-2xl border-xtrack-orange/35 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span className="inline-flex size-7 items-center justify-center rounded-lg border border-line bg-xtrack-primary/25">
                <Cloud className="size-3.5 text-xtrack-orange" />
              </span>
              <span className="xt-meta text-ink-subtle">Renewal</span>
            </span>
            <StatusBadge tone="warning" dot>
              6 days
            </StatusBadge>
          </div>
          <p className="mt-2.5 text-[0.8rem] font-semibold text-ink">
            Cloud backup renews 01 Jan 2027
          </p>
          <p className="xt-tabular mt-1 text-[0.7rem] text-ink-muted">
            $8.99 / month · 2 TB plan
          </p>
        </div>
      </ParallaxLayer>
    </div>
  );
}

/** A broken product with no easy way to find the proof of purchase. */
export function MissingEvidenceVisual() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-[35rem] w-full max-w-[30rem] sm:h-[22rem]"
    >
      <ParallaxLayer
        from={-26}
        to={26}
        className="absolute left-0 top-0 z-10 w-[13.5rem] sm:left-2"
      >
        <div className="xt-glass rounded-[1.75rem] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex size-9 items-center justify-center rounded-xl border border-xtrack-orange/40 bg-xtrack-orange/10">
              <Headphones className="size-4 text-xtrack-orange" />
            </span>
            <StatusBadge tone="warning" dot>
              Left channel silent
            </StatusBadge>
          </div>
          <p className="mt-3 text-sm font-semibold text-ink">
            Wireless headphones
          </p>
          <p className="xt-caption mt-1 text-ink-muted">
            Stopped working on 20 Dec 2026.
          </p>
          <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
            <span className="size-1.5 shrink-0 rounded-full bg-xtrack-orange" />
            <span className="text-[0.72rem] font-semibold text-ink">
              No purchase evidence found
            </span>
          </div>
        </div>
      </ParallaxLayer>

      <ParallaxLayer
        from={44}
        to={-44}
        className="absolute bottom-0 right-0 z-20 w-[16rem] sm:right-2"
      >
        <div className="xt-glass xt-glass-elevated rotate-[-1.5deg] rounded-[1.5rem] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-[0.8rem] font-semibold text-ink">
              <Search className="size-3.5 text-xtrack-orange" />
              Find purchase evidence
            </span>
            <span className="xt-meta text-ink-subtle">Searching…</span>
          </div>

          <ul className="mt-3 space-y-1.5">
            {evidenceGaps.map((gap) => (
              <li
                key={gap}
                className="flex items-center gap-2.5 rounded-xl border border-line/70 bg-white/[0.03] px-3 py-2 text-[0.74rem] text-ink-muted"
              >
                <FileQuestion className="size-3.5 shrink-0 text-ink-subtle" />
                {gap}
              </li>
            ))}
          </ul>

          <p className="mt-3 flex items-start gap-2 border-t border-line pt-2.5 text-[0.7rem] leading-snug text-ink-muted">
            <FileQuestion className="mt-px size-3.5 shrink-0 text-xtrack-orange" />
            Without evidence, XTrack will not guess a date or a warranty term.
          </p>
        </div>
      </ParallaxLayer>
    </div>
  );
}
