-- ============================================================================
-- XTrack Draft Center, Human Approval System & Reminder Management Migration
-- ============================================================================
-- Additive migration preserving all existing tables, RLS, OCR, Vault,
-- OpenRouter, and stateful agent orchestrator integrations.
--
-- Changes:
--   1. public.action_drafts:
--      - Drop old lowercase constraint FIRST, migrate legacy rows, then enforce
--        the 6 canonical approval states:
--        DRAFTED, PENDING_REVIEW, EDITED, APPROVED_FOR_EXPORT, REJECTED, EXPORTED
--      - Add template_version, original_subject, original_content, is_user_edited,
--        missing_fields, supporting_evidence_ids, approved_at, approved_by,
--        exported_at
--   2. public.reminder_events:
--      - Drop old status constraint FIRST, then allow scheduled, snoozed,
--        completed, dismissed, sent, failed
--      - Add reminder_type, title, snoozed_until, completed_at, updated_at
-- ============================================================================

-- 1. action_drafts: drop old constraint first
alter table public.action_drafts
  drop constraint if exists action_drafts_status_check;

-- Migrate legacy lowercase status values cleanly
update public.action_drafts
set status = case lower(status)
  when 'drafted' then 'DRAFTED'
  when 'pending_review' then 'PENDING_REVIEW'
  when 'edited' then 'EDITED'
  when 'approved' then 'APPROVED_FOR_EXPORT'
  when 'approved_for_export' then 'APPROVED_FOR_EXPORT'
  when 'rejected' then 'REJECTED'
  when 'archived' then 'REJECTED'
  when 'exported' then 'EXPORTED'
  else 'PENDING_REVIEW'
end
where status not in (
  'DRAFTED',
  'PENDING_REVIEW',
  'EDITED',
  'APPROVED_FOR_EXPORT',
  'REJECTED',
  'EXPORTED'
);

alter table public.action_drafts
  alter column status set default 'PENDING_REVIEW',
  add constraint action_drafts_status_check check (
    status in (
      'DRAFTED',
      'PENDING_REVIEW',
      'EDITED',
      'APPROVED_FOR_EXPORT',
      'REJECTED',
      'EXPORTED'
    )
  );

alter table public.action_drafts
  add column if not exists template_version text not null default 'v1',
  add column if not exists original_subject text,
  add column if not exists original_content text,
  add column if not exists is_user_edited boolean not null default false,
  add column if not exists missing_fields jsonb not null default '[]'::jsonb check (
    jsonb_typeof(missing_fields) = 'array'
  ),
  add column if not exists supporting_evidence_ids jsonb not null default '[]'::jsonb check (
    jsonb_typeof(supporting_evidence_ids) = 'array'
  ),
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references auth.users(id) on delete set null,
  add column if not exists exported_at timestamptz;

update public.action_drafts
set
  original_subject = coalesce(original_subject, subject),
  original_content = coalesce(original_content, draft_content)
where original_subject is null or original_content is null;

-- 2. reminder_events: drop old constraint first
alter table public.reminder_events
  drop constraint if exists reminder_events_status_check;

alter table public.reminder_events
  add constraint reminder_events_status_check check (
    status in ('scheduled', 'snoozed', 'completed', 'dismissed', 'sent', 'failed')
  );

alter table public.reminder_events
  add column if not exists reminder_type text not null default 'action_required' check (
    reminder_type in (
      'warranty_expiry_approaching',
      'subscription_renewal_approaching',
      'cancellation_action_required',
      'missing_document_information',
      'action_required'
    )
  ),
  add column if not exists title text,
  add column if not exists snoozed_until timestamptz,
  add column if not exists completed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_reminder_events_updated_at on public.reminder_events;
create trigger trg_reminder_events_updated_at
  before update on public.reminder_events
  for each row execute function public.set_updated_at();
