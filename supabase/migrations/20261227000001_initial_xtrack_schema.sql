-- ============================================================================
-- XTrack Initial Supabase Schema, RLS Policies, Triggers & Private Storage
-- ============================================================================
-- Tables:
--   1. profiles
--   2. documents
--   3. vault_items
--   4. evidence
--   5. deadlines
--   6. cases
--   7. action_drafts
--   8. agent_runs
--   9. reminder_events
--
-- Storage:
--   Private bucket `xtrack-documents` with path isolation:
--   <user_id>/<document_id>/<original_filename>
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Shared trigger function: keep updated_at current
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  timezone text not null default 'UTC',
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create a profile row whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
  v_timezone text;
  v_currency text;
begin
  v_full_name := coalesce(trim(new.raw_user_meta_data ->> 'full_name'), '');
  v_timezone := coalesce(nullif(trim(new.raw_user_meta_data ->> 'timezone'), ''), 'UTC');
  v_currency := upper(coalesce(nullif(trim(new.raw_user_meta_data ->> 'currency'), ''), 'USD'));
  if v_currency !~ '^[A-Z]{3}$' then
    v_currency := 'USD';
  end if;

  insert into public.profiles (id, full_name, timezone, currency)
  values (new.id, v_full_name, v_timezone, v_currency)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. documents
-- ----------------------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (
    char_length(trim(file_name)) > 0
    and file_name !~ '[/\\]'
    and position('..' in file_name) = 0
  ),
  mime_type text not null check (
    mime_type in (
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/heic',
      'image/webp'
    )
  ),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  sha256 char(64) not null check (sha256 ~ '^[0-9a-f]{64}$'),
  document_type text not null default 'other' check (
    document_type in (
      'receipt',
      'warranty',
      'renewal-notice',
      'invoice',
      'cancellation-notice',
      'other'
    )
  ),
  processing_status text not null default 'uploaded' check (
    processing_status in (
      'uploaded',
      'processing',
      'processed',
      'needs-review',
      'failed'
    )
  ),
  extracted_text text,
  page_count integer check (page_count is null or page_count > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Duplicate-document protection per user
  constraint documents_user_sha256_unique unique (user_id, sha256),
  -- Supports tenant-safe composite foreign keys from child tables
  constraint documents_id_user_id_unique unique (id, user_id),
  -- Guarantees storage path matches user_id/document_id/original_filename
  constraint documents_storage_path_matches_owner check (
    storage_path = (user_id::text || '/' || id::text || '/' || file_name)
  )
);

create index if not exists idx_documents_user_created_at
  on public.documents (user_id, created_at desc);
create index if not exists idx_documents_user_type
  on public.documents (user_id, document_type);
create index if not exists idx_documents_user_status
  on public.documents (user_id, processing_status);

drop trigger if exists trg_documents_updated_at on public.documents;
create trigger trg_documents_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. vault_items
-- ----------------------------------------------------------------------------
create table if not exists public.vault_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid,
  item_type text not null check (item_type in ('product', 'subscription')),
  name text not null check (char_length(trim(name)) > 0),
  merchant text,
  category text,
  amount numeric(12, 2) check (amount is null or amount >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  purchase_date date,
  warranty_duration_months integer check (
    warranty_duration_months is null or warranty_duration_months >= 0
  ),
  warranty_start_rule text check (
    warranty_start_rule is null
    or warranty_start_rule in (
      'purchase_date',
      'delivery_date',
      'registration_date',
      'custom'
    )
  ),
  warranty_expiry_date date,
  billing_cycle text check (
    billing_cycle is null
    or billing_cycle in ('weekly', 'monthly', 'quarterly', 'yearly')
  ),
  next_renewal_date date,
  status text not null default 'active' check (
    status in (
      'active',
      'expiring',
      'expired',
      'unconfirmed',
      'canceled',
      'archived'
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vault_items_id_user_id_unique unique (id, user_id),
  constraint vault_items_document_fk
    foreign key (document_id, user_id)
    references public.documents (id, user_id)
    on delete set null (document_id)
);

create index if not exists idx_vault_items_user_type
  on public.vault_items (user_id, item_type);
create index if not exists idx_vault_items_user_status
  on public.vault_items (user_id, status);
create index if not exists idx_vault_items_user_created_at
  on public.vault_items (user_id, created_at desc);
create index if not exists idx_vault_items_user_warranty_expiry
  on public.vault_items (user_id, warranty_expiry_date)
  where warranty_expiry_date is not null;
create index if not exists idx_vault_items_user_next_renewal
  on public.vault_items (user_id, next_renewal_date)
  where next_renewal_date is not null;
create index if not exists idx_vault_items_document_id
  on public.vault_items (document_id)
  where document_id is not null;

drop trigger if exists trg_vault_items_updated_at on public.vault_items;
create trigger trg_vault_items_updated_at
  before update on public.vault_items
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. evidence
-- ----------------------------------------------------------------------------
create table if not exists public.evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null,
  vault_item_id uuid,
  field_name text not null check (char_length(trim(field_name)) > 0),
  raw_value text,
  normalised_value text,
  source_text text,
  page_number integer check (page_number is null or page_number > 0),
  character_start integer check (character_start is null or character_start >= 0),
  character_end integer check (character_end is null or character_end >= 0),
  confidence numeric(4, 3) check (
    confidence is null or (confidence >= 0 and confidence <= 1)
  ),
  review_status text not null default 'pending' check (
    review_status in ('pending', 'confirmed', 'rejected', 'conflicting')
  ),
  extraction_model text,
  confirmed_by uuid references auth.users(id) on delete set null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evidence_id_user_id_unique unique (id, user_id),
  constraint evidence_char_range_valid check (
    character_start is null
    or character_end is null
    or character_end >= character_start
  ),
  constraint evidence_document_fk
    foreign key (document_id, user_id)
    references public.documents (id, user_id)
    on delete cascade,
  constraint evidence_vault_item_fk
    foreign key (vault_item_id, user_id)
    references public.vault_items (id, user_id)
    on delete set null (vault_item_id)
);

create index if not exists idx_evidence_user_document
  on public.evidence (user_id, document_id);
create index if not exists idx_evidence_user_vault_item
  on public.evidence (user_id, vault_item_id)
  where vault_item_id is not null;
create index if not exists idx_evidence_user_review_status
  on public.evidence (user_id, review_status);

drop trigger if exists trg_evidence_updated_at on public.evidence;
create trigger trg_evidence_updated_at
  before update on public.evidence
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. deadlines
-- ----------------------------------------------------------------------------
create table if not exists public.deadlines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vault_item_id uuid not null,
  deadline_type text not null check (
    deadline_type in (
      'warranty_expiry',
      'subscription_renewal',
      'cancellation_deadline',
      'action_reminder'
    )
  ),
  due_at timestamptz not null,
  status text not null default 'upcoming' check (
    status in ('upcoming', 'completed', 'dismissed', 'missed')
  ),
  source_evidence_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deadlines_id_user_id_unique unique (id, user_id),
  constraint deadlines_vault_item_fk
    foreign key (vault_item_id, user_id)
    references public.vault_items (id, user_id)
    on delete cascade,
  constraint deadlines_source_evidence_fk
    foreign key (source_evidence_id, user_id)
    references public.evidence (id, user_id)
    on delete set null (source_evidence_id)
);

create index if not exists idx_deadlines_user_due_at
  on public.deadlines (user_id, due_at asc);
create index if not exists idx_deadlines_user_status
  on public.deadlines (user_id, status);
create index if not exists idx_deadlines_vault_item
  on public.deadlines (vault_item_id);

drop trigger if exists trg_deadlines_updated_at on public.deadlines;
create trigger trg_deadlines_updated_at
  before update on public.deadlines
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. cases
-- ----------------------------------------------------------------------------
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vault_item_id uuid not null,
  case_type text not null check (
    case_type in ('warranty_claim', 'cancellation', 'refund', 'dispute', 'other')
  ),
  issue_description text not null check (char_length(trim(issue_description)) > 0),
  status text not null default 'open' check (
    status in ('open', 'in_review', 'resolved', 'closed')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cases_id_user_id_unique unique (id, user_id),
  constraint cases_vault_item_fk
    foreign key (vault_item_id, user_id)
    references public.vault_items (id, user_id)
    on delete cascade
);

create index if not exists idx_cases_user_status
  on public.cases (user_id, status);
create index if not exists idx_cases_vault_item
  on public.cases (vault_item_id);

drop trigger if exists trg_cases_updated_at on public.cases;
create trigger trg_cases_updated_at
  before update on public.cases
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. action_drafts
-- ----------------------------------------------------------------------------
create table if not exists public.action_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  case_id uuid,
  vault_item_id uuid not null,
  draft_type text not null check (draft_type in ('warranty_claim', 'cancellation')),
  subject text not null check (char_length(trim(subject)) > 0),
  draft_content text not null,
  status text not null default 'pending_review' check (
    status in ('pending_review', 'approved', 'exported', 'archived')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint action_drafts_case_fk
    foreign key (case_id, user_id)
    references public.cases (id, user_id)
    on delete set null (case_id),
  constraint action_drafts_vault_item_fk
    foreign key (vault_item_id, user_id)
    references public.vault_items (id, user_id)
    on delete cascade
);

create index if not exists idx_action_drafts_user_status
  on public.action_drafts (user_id, status);
create index if not exists idx_action_drafts_user_type
  on public.action_drafts (user_id, draft_type);
create index if not exists idx_action_drafts_vault_item
  on public.action_drafts (vault_item_id);
create index if not exists idx_action_drafts_case_id
  on public.action_drafts (case_id)
  where case_id is not null;

drop trigger if exists trg_action_drafts_updated_at on public.action_drafts;
create trigger trg_action_drafts_updated_at
  before update on public.action_drafts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. agent_runs
-- ----------------------------------------------------------------------------
create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  intent text not null check (char_length(trim(intent)) > 0),
  execution_steps jsonb not null default '[]'::jsonb check (
    jsonb_typeof(execution_steps) = 'array'
  ),
  decision_results jsonb not null default '{}'::jsonb check (
    jsonb_typeof(decision_results) = 'object'
  ),
  status text not null default 'pending' check (
    status in ('pending', 'running', 'completed', 'failed', 'cancelled')
  ),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint agent_runs_completed_after_start check (
    completed_at is null or completed_at >= started_at
  )
);

create index if not exists idx_agent_runs_user_started_at
  on public.agent_runs (user_id, started_at desc);
create index if not exists idx_agent_runs_user_status
  on public.agent_runs (user_id, status);

-- ----------------------------------------------------------------------------
-- 9. reminder_events
-- ----------------------------------------------------------------------------
create table if not exists public.reminder_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  deadline_id uuid not null,
  reminder_key text not null check (char_length(trim(reminder_key)) > 0),
  scheduled_for timestamptz not null,
  status text not null default 'scheduled' check (
    status in ('scheduled', 'sent', 'dismissed', 'failed')
  ),
  created_at timestamptz not null default now(),
  constraint reminder_events_idempotency unique (user_id, deadline_id, reminder_key),
  constraint reminder_events_deadline_fk
    foreign key (deadline_id, user_id)
    references public.deadlines (id, user_id)
    on delete cascade
);

create index if not exists idx_reminder_events_user_scheduled
  on public.reminder_events (user_id, scheduled_for asc);
create index if not exists idx_reminder_events_user_status
  on public.reminder_events (user_id, status);

-- ----------------------------------------------------------------------------
-- Grants: block anonymous access completely; require authenticated role + RLS
-- ----------------------------------------------------------------------------
revoke all on table
  public.profiles,
  public.documents,
  public.vault_items,
  public.evidence,
  public.deadlines,
  public.cases,
  public.action_drafts,
  public.agent_runs,
  public.reminder_events
from anon;

grant select, insert, update, delete on table
  public.profiles,
  public.documents,
  public.vault_items,
  public.evidence,
  public.deadlines,
  public.cases,
  public.action_drafts,
  public.agent_runs,
  public.reminder_events
to authenticated;

-- ----------------------------------------------------------------------------
-- Row Level Security (enabled on every user-owned table)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.documents enable row level security;
alter table public.vault_items enable row level security;
alter table public.evidence enable row level security;
alter table public.deadlines enable row level security;
alter table public.cases enable row level security;
alter table public.action_drafts enable row level security;
alter table public.agent_runs enable row level security;
alter table public.reminder_events enable row level security;

-- profiles (owner column is id)
create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "profiles_delete_own"
  on public.profiles for delete to authenticated
  using ((select auth.uid()) = id);

-- documents
create policy "documents_select_own"
  on public.documents for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "documents_insert_own"
  on public.documents for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "documents_update_own"
  on public.documents for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "documents_delete_own"
  on public.documents for delete to authenticated
  using ((select auth.uid()) = user_id);

-- vault_items
create policy "vault_items_select_own"
  on public.vault_items for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "vault_items_insert_own"
  on public.vault_items for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "vault_items_update_own"
  on public.vault_items for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "vault_items_delete_own"
  on public.vault_items for delete to authenticated
  using ((select auth.uid()) = user_id);

-- evidence
create policy "evidence_select_own"
  on public.evidence for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "evidence_insert_own"
  on public.evidence for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (confirmed_by is null or confirmed_by = (select auth.uid()))
  );

create policy "evidence_update_own"
  on public.evidence for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (confirmed_by is null or confirmed_by = (select auth.uid()))
  );

create policy "evidence_delete_own"
  on public.evidence for delete to authenticated
  using ((select auth.uid()) = user_id);

-- deadlines
create policy "deadlines_select_own"
  on public.deadlines for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "deadlines_insert_own"
  on public.deadlines for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "deadlines_update_own"
  on public.deadlines for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "deadlines_delete_own"
  on public.deadlines for delete to authenticated
  using ((select auth.uid()) = user_id);

-- cases
create policy "cases_select_own"
  on public.cases for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "cases_insert_own"
  on public.cases for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "cases_update_own"
  on public.cases for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "cases_delete_own"
  on public.cases for delete to authenticated
  using ((select auth.uid()) = user_id);

-- action_drafts
create policy "action_drafts_select_own"
  on public.action_drafts for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "action_drafts_insert_own"
  on public.action_drafts for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "action_drafts_update_own"
  on public.action_drafts for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "action_drafts_delete_own"
  on public.action_drafts for delete to authenticated
  using ((select auth.uid()) = user_id);

-- agent_runs
create policy "agent_runs_select_own"
  on public.agent_runs for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "agent_runs_insert_own"
  on public.agent_runs for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "agent_runs_update_own"
  on public.agent_runs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "agent_runs_delete_own"
  on public.agent_runs for delete to authenticated
  using ((select auth.uid()) = user_id);

-- reminder_events
create policy "reminder_events_select_own"
  on public.reminder_events for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "reminder_events_insert_own"
  on public.reminder_events for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "reminder_events_update_own"
  on public.reminder_events for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "reminder_events_delete_own"
  on public.reminder_events for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- Storage: private bucket `xtrack-documents`
-- Path convention: <user_id>/<document_id>/<original_filename>
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'xtrack-documents',
  'xtrack-documents',
  false,
  10485760,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/heic',
    'image/webp'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "xtrack_documents_select_own"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'xtrack-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
  );

create policy "xtrack_documents_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'xtrack-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
    and position('..' in name) = 0
  );

create policy "xtrack_documents_update_own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'xtrack-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
  )
  with check (
    bucket_id = 'xtrack-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
    and position('..' in name) = 0
  );

create policy "xtrack_documents_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'xtrack-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
  );
