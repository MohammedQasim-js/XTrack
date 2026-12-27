import {
  CalendarClock,
  Cloud,
  FileCheck2,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { GlassCard } from "@/components/ui/glass-card";
import { StatusBadge } from "@/components/ui/status-badge";

const barcodeBars = [
  2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 4, 1, 3, 1, 2,
];

const weekDays = ["S", "M", "T", "W", "T", "F", "S"] as const;

// 1 January 2027 is a Friday, so five blank cells come first.
const calendarCells: (number | null)[] = [
  ...Array.from({ length: 5 }, () => null),
  ...Array.from({ length: 31 }, (_, index) => index + 1),
];

function CardHeader({
  icon: Icon,
  label,
  shortLabel,
  badge,
}: {
  icon: LucideIcon;
  label: string;
  shortLabel: string;
  badge: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5 sm:px-4 sm:py-3">
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="hidden size-8 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/25 sm:inline-flex lg:hidden xl:inline-flex">
          <Icon className="size-4 text-xtrack-orange" />
        </span>
        <span className="truncate text-[0.62rem] font-bold uppercase tracking-[0.12em] text-ink-subtle">
          <span className="xl:hidden">{shortLabel}</span>
          <span className="hidden xl:inline">{label}</span>
        </span>
      </span>
      {badge}
    </div>
  );
}

export function ReceiptCard() {
  return (
    <GlassCard padding="none" className="overflow-hidden">
      <CardHeader
        icon={ReceiptText}
        label="Purchase receipt"
        shortLabel="Receipt"
        badge={<StatusBadge tone="info">Linked</StatusBadge>}
      />

      <div className="px-4 py-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.86rem] font-semibold text-ink">receipt.pdf</p>
            <p className="mt-0.5 text-[0.72rem] text-ink-muted">
              Wireless headphones
            </p>
          </div>
          <p className="xt-tabular shrink-0 font-display text-lg font-bold text-ink">
            $249.00
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-dashed border-line pt-3 text-[0.72rem] text-ink-muted">
          <span>Northline Electronics</span>
          <span className="xt-tabular shrink-0">12 Jan 2026</span>
        </div>

        <div
          aria-hidden="true"
          className="mt-3 flex h-5 items-end gap-[2px] opacity-70"
        >
          {barcodeBars.map((bar, index) => (
            <span
              key={index}
              style={{ width: `${bar * 2}px` }}
              className="h-full shrink-0 rounded-[1px] bg-white/35"
            />
          ))}
        </div>
      </div>
    </GlassCard>
  );
}

export function WarrantyCard() {
  return (
    <GlassCard padding="none" className="overflow-hidden">
      <CardHeader
        icon={ShieldCheck}
        label="Warranty card"
        shortLabel="Warranty"
        badge={
          <StatusBadge tone="warning" dot>
            17 days
          </StatusBadge>
        }
      />

      <div className="px-4 py-3.5">
        <p className="text-[0.86rem] font-semibold text-ink">
          12-month limited cover
        </p>

        <div className="mt-3 flex items-center justify-between gap-2 text-[0.72rem] text-ink-muted">
          <span>Coverage used</span>
          <span className="xt-tabular font-semibold text-ink">11 of 12 mo</span>
        </div>
        <div
          aria-hidden="true"
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.08]"
        >
          <div className="h-full w-[95%] rounded-full bg-gradient-to-r from-xtrack-primary via-xtrack-primary to-xtrack-orange" />
        </div>

        <p className="xt-tabular mt-3 text-[0.72rem] font-semibold text-ink">
          Ends 12 Jan 2027
        </p>

        <p className="mt-3 flex items-start gap-2 border-t border-line pt-3 text-[0.72rem] leading-snug text-ink-muted">
          <FileCheck2
            aria-hidden="true"
            className="mt-px size-3.5 shrink-0 text-xtrack-orange"
          />
          Confirmed from the warranty wording on receipt.pdf, page 1.
        </p>
      </div>
    </GlassCard>
  );
}

export function RenewalCard() {
  return (
    <GlassCard padding="none" className="overflow-hidden">
      <CardHeader
        icon={Cloud}
        label="Renewal notice"
        shortLabel="Renewal"
        badge={
          <StatusBadge tone="warning" dot>
            6 days
          </StatusBadge>
        }
      />

      <div className="px-4 py-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.86rem] font-semibold text-ink">
              Cloud backup · 2 TB
            </p>
            <p className="xt-tabular mt-0.5 text-[0.72rem] text-ink-muted">
              Renews 01 Jan 2027
            </p>
          </div>
          <p className="xt-tabular shrink-0 font-display text-lg font-bold text-ink">
            $8.99
            <span className="ml-1 text-[0.68rem] font-medium text-ink-subtle">
              /mo
            </span>
          </p>
        </div>

        <p className="mt-3 flex items-start gap-2 border-t border-line pt-3 text-[0.72rem] leading-snug text-ink-muted">
          <RefreshCw
            aria-hidden="true"
            className="mt-px size-3.5 shrink-0 text-xtrack-orange"
          />
          Found in your inbox and linked to this subscription.
        </p>
      </div>
    </GlassCard>
  );
}

export function DeadlineCard() {
  return (
    <GlassCard padding="none" className="overflow-hidden">
      <CardHeader
        icon={CalendarClock}
        label="Deadline"
        shortLabel="Deadline"
        badge={<StatusBadge tone="neutral">2 dates</StatusBadge>}
      />

      <div className="px-4 py-3">
        <p className="text-[0.86rem] font-semibold text-ink">January 2027</p>

        <div className="mt-2.5 grid grid-cols-7 gap-y-0.5 text-center">
          {weekDays.map((day, index) => (
            <span
              key={`${day}-${index}`}
              className="xt-meta pb-1 text-[0.58rem] text-ink-subtle"
            >
              {day}
            </span>
          ))}
          {calendarCells.map((day, index) => (
            <span
              key={index}
              className={
                day === 1
                  ? "xt-tabular mx-auto flex size-5 items-center justify-center rounded-full bg-xtrack-orange text-[0.62rem] font-bold text-xtrack-midnight"
                  : day === 12
                    ? "xt-tabular mx-auto flex size-5 items-center justify-center rounded-full bg-xtrack-primary text-[0.62rem] font-bold text-white"
                    : "xt-tabular mx-auto flex size-5 items-center justify-center text-[0.62rem] text-ink-muted"
              }
            >
              {day ?? ""}
            </span>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2.5 text-[0.68rem] text-ink-muted">
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-xtrack-orange"
            />
            1 Jan · Renewal
          </span>
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-xtrack-primary"
            />
            12 Jan · Warranty ends
          </span>
        </div>
      </div>
    </GlassCard>
  );
}
