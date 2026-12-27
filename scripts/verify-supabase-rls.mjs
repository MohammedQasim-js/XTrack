/**
 * Live Supabase RLS & Storage Tenant-Isolation Verification Script.
 *
 * Requires a configured Supabase project with the initial migration applied
 * and two existing test users. Never run against production user accounts.
 *
 * Usage:
 *   NEXT_PUBLIC_SUPABASE_URL=... \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=... \
 *   TEST_USER_A_EMAIL=... TEST_USER_A_PASSWORD=... \
 *   TEST_USER_B_EMAIL=... TEST_USER_B_PASSWORD=... \
 *   node scripts/verify-supabase-rls.mjs
 */
import { createHash, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const userAEmail = process.env.TEST_USER_A_EMAIL;
const userAPassword = process.env.TEST_USER_A_PASSWORD;
const userBEmail = process.env.TEST_USER_B_EMAIL;
const userBPassword = process.env.TEST_USER_B_PASSWORD;

if (!url || !anonKey || !userAEmail || !userAPassword || !userBEmail || !userBPassword) {
  console.error("Missing required env vars for RLS verification.");
  process.exit(1);
}

async function signIn(email, password) {
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw error ?? new Error(`Failed sign-in for ${email}`);
  return { client, user: data.user };
}

const a = await signIn(userAEmail, userAPassword);
const b = await signIn(userBEmail, userBPassword);

const docId = randomUUID();
const fileName = "rls-check.pdf";
const path = `${a.user.id}/${docId}/${fileName}`;
const bytes = Buffer.from(`%PDF-1.4\n%RLS test ${docId}\n`);
const sha256 = createHash("sha256").update(bytes).digest("hex");

try {
  // 1. User A uploads to private bucket and inserts metadata.
  const uploadRes = await a.client.storage
    .from("xtrack-documents")
    .upload(path, bytes, { contentType: "application/pdf" });
  assert.ifError(uploadRes.error);

  const docInsert = await a.client
    .from("documents")
    .insert({
      id: docId,
      user_id: a.user.id,
      storage_path: path,
      file_name: fileName,
      mime_type: "application/pdf",
      size_bytes: bytes.byteLength,
      sha256,
    })
    .select()
    .single();
  assert.ifError(docInsert.error);

  // 2. Duplicate SHA-256 rejected for User A.
  const dupInsert = await a.client.from("documents").insert({
    user_id: a.user.id,
    storage_path: `${a.user.id}/${randomUUID()}/dup.pdf`,
    file_name: "dup.pdf",
    mime_type: "application/pdf",
    size_bytes: bytes.byteLength,
    sha256,
  });
  assert.equal(dupInsert.error?.code, "23505", "Expected duplicate SHA-256 unique violation");

  // 3. User A creates a vault item.
  const vaultInsert = await a.client
    .from("vault_items")
    .insert({
      user_id: a.user.id,
      document_id: docId,
      item_type: "product",
      name: "RLS Test Item",
    })
    .select()
    .single();
  assert.ifError(vaultInsert.error);

  // 4. User B cannot read User A's document, vault item, or profile.
  const bDocs = await b.client.from("documents").select("id").eq("id", docId);
  assert.equal(bDocs.data?.length ?? 0, 0, "User B must not read User A document");

  const bItems = await b.client
    .from("vault_items")
    .select("id")
    .eq("id", vaultInsert.data.id);
  assert.equal(bItems.data?.length ?? 0, 0, "User B must not read User A vault item");

  const bProfile = await b.client.from("profiles").select("id").eq("id", a.user.id);
  assert.equal(bProfile.data?.length ?? 0, 0, "User B must not read User A profile");

  // 5. User B cannot sign or download User A's private Storage object.
  const bDownload = await b.client.storage.from("xtrack-documents").download(path);
  assert.ok(bDownload.error, "User B must not download User A storage object");

  // 6. User B cannot spoof User A's user_id on insert.
  const bSpoof = await b.client.from("vault_items").insert({
    user_id: a.user.id,
    item_type: "product",
    name: "Spoof attempt",
  });
  assert.ok(bSpoof.error, "User B must not spoof User A user_id");

  console.log("PASS: RLS tenant isolation, duplicate SHA-256, and private Storage checks passed.");
} finally {
  await a.client.from("vault_items").delete().eq("document_id", docId);
  await a.client.from("documents").delete().eq("id", docId);
  await a.client.storage.from("xtrack-documents").remove([path]);
}
