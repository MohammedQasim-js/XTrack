-- ============================================================================
-- XTrack RLS Tenant-Isolation Verification (SQL / psql)
-- ============================================================================
-- Runs inside a transaction and always ROLLS BACK so no test rows remain.
-- Usage:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_isolation_test.sql
-- ============================================================================

begin;

-- Create two temporary auth users.
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('11111111-1111-4111-8111-111111111111', 'rls-a@example.test', '{"full_name":"User A"}', 'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'rls-b@example.test', '{"full_name":"User B"}', 'authenticated', 'authenticated');

-- Verify trigger auto-created profiles for both users.
do $$
begin
  if (select count(*) from public.profiles where id in (
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222'
  )) <> 2 then
    raise exception 'Expected auto-created profiles for User A and User B';
  end if;
end $$;

-- Act as User A and seed one record across every user-owned table + storage.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

insert into public.documents (
  id, user_id, storage_path, file_name, mime_type, size_bytes, sha256
) values (
  'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  '11111111-1111-4111-8111-111111111111',
  '11111111-1111-4111-8111-111111111111/aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1/receipt.pdf',
  'receipt.pdf',
  'application/pdf',
  1024,
  repeat('a', 64)
);

insert into public.vault_items (id, user_id, document_id, item_type, name)
values (
  'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'product',
  'User A Headphones'
);

insert into public.evidence (id, user_id, document_id, vault_item_id, field_name, raw_value)
values (
  'ccccccc1-cccc-4ccc-8ccc-ccccccccccc1',
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  'purchase_date',
  '2026-01-12'
);

insert into public.deadlines (id, user_id, vault_item_id, deadline_type, due_at, source_evidence_id)
values (
  'ddddddd1-dddd-4ddd-8ddd-ddddddddddd1',
  '11111111-1111-4111-8111-111111111111',
  'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  'warranty_expiry',
  now() + interval '30 days',
  'ccccccc1-cccc-4ccc-8ccc-ccccccccccc1'
);

insert into public.cases (id, user_id, vault_item_id, case_type, issue_description)
values (
  'eeeeeee1-eeee-4eee-8eee-eeeeeeeeeee1',
  '11111111-1111-4111-8111-111111111111',
  'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  'warranty_claim',
  'Left speaker silent'
);

insert into public.action_drafts (user_id, case_id, vault_item_id, draft_type, subject, draft_content)
values (
  '11111111-1111-4111-8111-111111111111',
  'eeeeeee1-eeee-4eee-8eee-eeeeeeeeeee1',
  'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  'warranty_claim',
  'Claim for Headphones',
  'Draft body'
);

insert into public.agent_runs (user_id, intent)
values ('11111111-1111-4111-8111-111111111111', 'Check warranty');

insert into public.reminder_events (user_id, deadline_id, reminder_key, scheduled_for)
values (
  '11111111-1111-4111-8111-111111111111',
  'ddddddd1-dddd-4ddd-8ddd-ddddddddddd1',
  '30d-before',
  now() + interval '1 day'
);

-- Verify duplicate SHA-256 rejection for same user.
do $$
begin
  insert into public.documents (
    user_id, storage_path, file_name, mime_type, size_bytes, sha256
  ) values (
    '11111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111/aaaaaaa2-aaaa-4aaa-8aaa-aaaaaaaaaaa2/dup.pdf',
    'dup.pdf',
    'application/pdf',
    1024,
    repeat('a', 64)
  );
  raise exception 'Duplicate SHA-256 insert should have failed!';
exception when unique_violation then
  null;
end $$;

-- Now switch to User B and verify ZERO visibility or write access to User A's rows.
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';

do $$
begin
  if (select count(*) from public.profiles) <> 1 then
    raise exception 'User B must only see own profile';
  end if;
  if (select count(*) from public.documents) <> 0 then
    raise exception 'User B saw User A documents';
  end if;
  if (select count(*) from public.vault_items) <> 0 then
    raise exception 'User B saw User A vault_items';
  end if;
  if (select count(*) from public.evidence) <> 0 then
    raise exception 'User B saw User A evidence';
  end if;
  if (select count(*) from public.deadlines) <> 0 then
    raise exception 'User B saw User A deadlines';
  end if;
  if (select count(*) from public.cases) <> 0 then
    raise exception 'User B saw User A cases';
  end if;
  if (select count(*) from public.action_drafts) <> 0 then
    raise exception 'User B saw User A action_drafts';
  end if;
  if (select count(*) from public.agent_runs) <> 0 then
    raise exception 'User B saw User A agent_runs';
  end if;
  if (select count(*) from public.reminder_events) <> 0 then
    raise exception 'User B saw User A reminder_events';
  end if;

  -- Verify User B cannot spoof User A's user_id on insert.
  begin
    insert into public.vault_items (user_id, item_type, name)
    values ('11111111-1111-4111-8111-111111111111', 'product', 'Spoofed');
    raise exception 'User B spoofed User A user_id on insert!';
  exception when insufficient_privilege then
    null;
  end;

  -- Verify User B IS allowed to upload a file with the same SHA-256 (per-user uniqueness).
  insert into public.documents (
    user_id, storage_path, file_name, mime_type, size_bytes, sha256
  ) values (
    '22222222-2222-4222-8222-222222222222',
    '22222222-2222-4222-8222-222222222222/bbbbbbb2-bbbb-4bbb-8bbb-bbbbbbbbbbb2/same.pdf',
    'same.pdf',
    'application/pdf',
    1024,
    repeat('a', 64)
  );
end $$;

rollback;
