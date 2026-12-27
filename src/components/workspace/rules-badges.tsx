import { StatusBadge } from "@/components/ui/status-badge";
import type {
  ActionReadinessResult,
  CanonicalEvidenceStatus,
  SubscriptionRenewalStatus,
  WarrantyPeriodStatus,
} from "@/lib/rules";
import type { StatusTone } from "@/types";

const EVIDENCE_STATUS_META: Record<
  CanonicalEvidenceStatus,
  { label: string; tone: StatusTone }
> = {
  VERIFIED: { label: "VERIFIED", tone: "success" },
  USER_PROVIDED: { label: "USER_PROVIDED", tone: "info" },
  NEEDS_REVIEW: { label: "NEEDS_REVIEW", tone: "warning" },
  CONFLICT: { label: "CONFLICT", tone: "danger" },
  MISSING: { label: "MISSING", tone: "neutral" },
};

export function CanonicalEvidenceBadge({
  status,
  className,
}: {
  status: CanonicalEvidenceStatus;
  className?: string;
}) {
  const meta = EVIDENCE_STATUS_META[status];
  return (
    <StatusBadge tone={meta.tone} className={className}>
      {meta.label}
    </StatusBadge>
  );
}

export function ActionReadinessBadge({
  readiness,
  className,
}: {
  readiness: ActionReadinessResult;
  className?: string;
}) {
  return (
    <StatusBadge tone={readiness.tone} dot className={className}>
      {readiness.label}
    </StatusBadge>
  );
}

const WARRANTY_META: Record<
  WarrantyPeriodStatus,
  { label: string; tone: StatusTone }
> = {
  within_period: { label: "Within period", tone: "success" },
  expired: { label: "Period expired", tone: "neutral" },
  unknown: { label: "Period unknown", tone: "warning" },
};

export function WarrantyPeriodBadge({
  status,
  className,
}: {
  status: WarrantyPeriodStatus;
  className?: string;
}) {
  const meta = WARRANTY_META[status];
  return (
    <StatusBadge tone={meta.tone} dot className={className}>
      {meta.label}
    </StatusBadge>
  );
}

const SUB_RENEWAL_META: Record<
  SubscriptionRenewalStatus,
  { label: string; tone: StatusTone }
> = {
  upcoming: { label: "Upcoming", tone: "success" },
  due_soon: { label: "Due soon", tone: "warning" },
  expired: { label: "Past renewal", tone: "danger" },
  canceled: { label: "Canceled", tone: "neutral" },
  unknown: { label: "Renewal unknown", tone: "warning" },
};

export function SubscriptionRenewalBadge({
  status,
  className,
}: {
  status: SubscriptionRenewalStatus;
  className?: string;
}) {
  const meta = SUB_RENEWAL_META[status];
  return (
    <StatusBadge tone={meta.tone} dot className={className}>
      {meta.label}
    </StatusBadge>
  );
}
