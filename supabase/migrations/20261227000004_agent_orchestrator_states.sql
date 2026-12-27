-- ============================================================================
-- XTrack Stateful Agent Orchestrator Migration
-- ============================================================================
-- Additive migration preserving all existing tables, RLS, OCR, Vault,
-- and OpenRouter integrations.
--
-- Changes to public.agent_runs:
--   - Migrate legacy lowercase status values to canonical uppercase states
--   - Widen status CHECK to all 12 stateful orchestrator states
--   - Add last_successful_stage, error_code, error_message (bounded summaries,
--     never raw private documents or API keys)
--   - Add updated_at trigger for state transitions
-- ============================================================================

-- 1. Drop old lowercase constraint first so rows can be migrated cleanly.
alter table public.agent_runs
  drop constraint if exists agent_runs_status_check;

-- 2. Migrate legacy lowercase status values to canonical uppercase states.
update public.agent_runs
set status = case lower(status)
  when 'pending' then 'RECEIVED'
  when 'running' then 'CONTEXT_RETRIEVED'
  when 'completed' then 'COMPLETED'
  when 'failed' then 'FAILED'
  when 'cancelled' then 'CANCELLED'
  else upper(status)
end
where status not in (
  'RECEIVED',
  'CLASSIFIED',
  'CONTEXT_RETRIEVED',
  'EVIDENCE_CHECKED',
  'NEEDS_INFORMATION',
  'READY_FOR_DRAFT',
  'PENDING_APPROVAL',
  'APPROVED_FOR_EXPORT',
  'EXPORTED',
  'COMPLETED',
  'FAILED',
  'CANCELLED'
);

-- 3. Add updated CHECK constraint with all 12 orchestrator states.
alter table public.agent_runs
  alter column status set default 'RECEIVED',
  add constraint agent_runs_status_check check (
    status in (
      'RECEIVED',
      'CLASSIFIED',
      'CONTEXT_RETRIEVED',
      'EVIDENCE_CHECKED',
      'NEEDS_INFORMATION',
      'READY_FOR_DRAFT',
      'PENDING_APPROVAL',
      'APPROVED_FOR_EXPORT',
      'EXPORTED',
      'COMPLETED',
      'FAILED',
      'CANCELLED'
    )
  );

-- 3. Add stage/error tracking columns for failure recovery.
alter table public.agent_runs
  add column if not exists last_successful_stage text check (
    last_successful_stage is null
    or last_successful_stage in (
      'RECEIVED',
      'CLASSIFIED',
      'CONTEXT_RETRIEVED',
      'EVIDENCE_CHECKED',
      'NEEDS_INFORMATION',
      'READY_FOR_DRAFT',
      'PENDING_APPROVAL',
      'APPROVED_FOR_EXPORT',
      'EXPORTED',
      'COMPLETED'
    )
  ),
  add column if not exists error_code text,
  add column if not exists error_message text,
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_agent_runs_updated_at on public.agent_runs;
create trigger trg_agent_runs_updated_at
  before update on public.agent_runs
  for each row execute function public.set_updated_at();
