-- ============================================================================
-- XTrack Ownership Vault & Deterministic Business-Rules Engine Migration
-- ============================================================================
-- Additive migration preserving all existing auth, RLS, OCR, documents,
-- and OpenRouter integrations.
--
-- Changes:
--   - vault_items:
--       * Widen billing_cycle CHECK to include 'half_yearly' and 'custom'
--       * Add last_billing_date, cancellation_terms, warranty_coverage_summary,
--         notes, and field_provenance (explicit USER_PROVIDED tracking)
--   - deadlines:
--       * Add origin ('manual' | 'rules_engine') and optional title so the
--         rules engine can sync upcoming expiries/renewals idempotently
--         without overwriting user-created or dismissed reminders.
-- ============================================================================

-- 1. Widen billing_cycle CHECK on public.vault_items.
alter table public.vault_items
  drop constraint if exists vault_items_billing_cycle_check;

alter table public.vault_items
  add constraint vault_items_billing_cycle_check check (
    billing_cycle is null
    or billing_cycle in (
      'weekly',
      'monthly',
      'quarterly',
      'half_yearly',
      'yearly',
      'custom'
    )
  );

-- 2. Add product/subscription detail and provenance columns to public.vault_items.
alter table public.vault_items
  add column if not exists last_billing_date date,
  add column if not exists cancellation_terms text,
  add column if not exists warranty_coverage_summary text,
  add column if not exists notes text,
  add column if not exists field_provenance jsonb not null default '{}'::jsonb check (
    jsonb_typeof(field_provenance) = 'object'
  );

-- 3. Add origin & title columns to public.deadlines for idempotent rules sync.
alter table public.deadlines
  add column if not exists origin text not null default 'manual' check (
    origin in ('manual', 'rules_engine')
  ),
  add column if not exists title text;

create index if not exists idx_deadlines_rules_sync
  on public.deadlines (user_id, vault_item_id, deadline_type)
  where origin = 'rules_engine';
