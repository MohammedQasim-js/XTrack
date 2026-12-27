import { StatusBadge } from "@/components/ui/status-badge";
import {
  billingCycleMeta,
  documentStatusMeta,
  draftStatusMeta,
  evidenceMeta,
  subscriptionStatusMeta,
  timelineKindMeta,
  warrantyMeta,
  type BillingCycle,
  type DocumentStatus,
  type DraftStatus,
  type EvidenceStatus,
  type SubscriptionStatus,
  type TimelineKind,
  type WarrantyStatus,
} from "@/lib/demo/data";

export function WarrantyBadge({ status }: { status: WarrantyStatus }) {
  const meta = warrantyMeta[status];
  return (
    <StatusBadge tone={meta.tone} dot>
      {meta.label}
    </StatusBadge>
  );
}

export function EvidenceBadge({ status }: { status: EvidenceStatus }) {
  const meta = evidenceMeta[status];
  return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>;
}

export function SubscriptionStatusBadge({
  status,
}: {
  status: SubscriptionStatus;
}) {
  const meta = subscriptionStatusMeta[status];
  return (
    <StatusBadge tone={meta.tone} dot>
      {meta.label}
    </StatusBadge>
  );
}

export function BillingCycleBadge({ cycle }: { cycle: BillingCycle }) {
  return <StatusBadge tone="neutral">{billingCycleMeta[cycle]}</StatusBadge>;
}

export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
  const meta = documentStatusMeta[status];
  return (
    <StatusBadge tone={meta.tone} dot>
      {meta.label}
    </StatusBadge>
  );
}

export function DraftStatusBadge({ status }: { status: DraftStatus }) {
  const meta = draftStatusMeta[status];
  return (
    <StatusBadge tone={meta.tone} dot>
      {meta.label}
    </StatusBadge>
  );
}

export function TimelineKindBadge({ kind }: { kind: TimelineKind }) {
  const meta = timelineKindMeta[kind];
  return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>;
}
