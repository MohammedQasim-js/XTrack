/**
 * Idempotent synthetic demo seed script for XTrack.
 *
 * Signs in as a dedicated synthetic demo user (strictly under RLS — no
 * service-role key required) and seeds:
 *   1. Synthetic headphone purchase invoice PDF + verified evidence
 *   2. Synthetic 12-month warranty card PDF + verified evidence
 *   3. Confirmed product record (`AeroSound Pro Wireless Headphones`)
 *   4. One reported headphone issue (`cases`)
 *   5. Synthetic subscription renewal notice PDF + active subscription (`Cloud Backup 2TB`)
 *   6. One pending action (`deadlines` + `reminder_events`)
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_URL="https://<project>.supabase.co"
 *   $env:SUPABASE_ANON_KEY="<anon-or-publishable-key>"
 *   $env:DEMO_EMAIL="demo@example.com"
 *   $env:DEMO_PASSWORD="<demo-password>"
 *   node scripts/seed-demo-account.mjs
 *
 * NEVER use real customer receipts or personal credentials.
 */
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, rawVal] = match;
    if (process.env[key] !== undefined) continue;
    process.env[key] = rawVal.replace(/^["']|["']$/g, "");
  }
}

const url =
  process.env.SUPABASE_URL?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const anonKey =
  process.env.SUPABASE_ANON_KEY?.trim() ||
  process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const email = process.env.DEMO_EMAIL?.trim();
const password = process.env.DEMO_PASSWORD?.trim();

if (!url || !anonKey || !email || !password) {
  console.error(
    "Missing env vars. Set SUPABASE_URL, SUPABASE_ANON_KEY, DEMO_EMAIL, and DEMO_PASSWORD.",
  );
  process.exit(1);
}

function makeSimplePdf(title, lines) {
  const esc = (s) =>
    s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const streamLines = ["BT", "/F1 11 Tf", "50 750 Td", "15 TL", `(${esc(title)}) Tj`];
  for (const line of lines) streamLines.push(`T* (${esc(line)}) Tj`);
  streamLines.push("ET");
  const stream = streamLines.join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [4 0 R] /Count 1 >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objs.length; i += 1) {
    offsets.push(Buffer.byteLength(out, "utf8"));
    out += `${i + 1} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(out, "utf8");
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(out, "utf8");
}

function isoPlusDays(days) {
  const dt = new Date();
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

const supabase = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
  email,
  password,
});
if (authError || !authData.user) {
  console.error("Failed to sign in demo user:", authError?.message ?? "Unknown error");
  process.exit(1);
}
const userId = authData.user.id;
console.log("Signed in demo user:", userId);

async function ensureDocument({ fileName, documentType, title, textLines }) {
  const bytes = makeSimplePdf(title, textLines);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const { data: existing } = await supabase
    .from("documents")
    .select("*")
    .eq("user_id", userId)
    .eq("sha256", sha256)
    .maybeSingle();
  if (existing) {
    console.log(`Reusing existing document: ${fileName}`);
    return { doc: existing, extractedText: textLines.join("\n") };
  }

  const docId = randomUUID();
  const storagePath = `${userId}/${docId}/${fileName}`;
  const up = await supabase.storage
    .from("xtrack-documents")
    .upload(storagePath, bytes, { contentType: "application/pdf" });
  if (up.error) throw up.error;

  const extractedText = textLines.join("\n");
  const { data: doc, error } = await supabase
    .from("documents")
    .insert({
      id: docId,
      user_id: userId,
      storage_path: storagePath,
      file_name: fileName,
      mime_type: "application/pdf",
      size_bytes: bytes.byteLength,
      sha256,
      document_type: documentType,
      processing_status: "CONFIRMED",
      extracted_text: extractedText,
      page_count: 1,
      extraction_method: "pdf-text",
    })
    .select("*")
    .single();
  if (error) throw error;
  console.log(`Uploaded synthetic document: ${fileName}`);
  return { doc, extractedText };
}

const purchaseDate = "2026-06-15";
const warrantyExpiry = "2027-06-15";
const renewalDate = isoPlusDays(10);

// 1. Headphone invoice
const invoiceText = [
  "Northline Electronics — Tax Invoice (Synthetic Demo)",
  "Invoice Number: INV-DEMO-2026-0412",
  "Product: AeroSound Pro Wireless Headphones",
  `Purchase Date: ${purchaseDate}`,
  "Amount Paid: $249.00 USD",
];
const invoice = await ensureDocument({
  fileName: "northline-headphones-invoice.pdf",
  documentType: "invoice",
  title: "Northline Electronics Invoice",
  textLines: invoiceText,
});

// 2. Warranty card (12 months from purchase date)
const warrantyText = [
  "Northline Electronics — Limited Warranty Card (Synthetic Demo)",
  "Product: AeroSound Pro Wireless Headphones",
  "Warranty Duration: 12 months limited warranty",
  "Warranty Start Rule: Coverage begins from date of purchase",
  "Coverage: Manufacturing defects in materials and workmanship.",
];
const warrantyCard = await ensureDocument({
  fileName: "northline-warranty-card.pdf",
  documentType: "warranty-card",
  title: "Limited Warranty Card",
  textLines: warrantyText,
});

// 3. Subscription renewal notice
const renewalText = [
  "Acme Cloud Storage — Renewal Notice (Synthetic Demo)",
  "Plan: Cloud Backup 2TB",
  "Billing Cycle: Monthly",
  "Billing Amount: $9.99 USD",
  `Next Renewal Date: ${renewalDate}`,
  "Cancellation Terms: Cancel at least 3 days before renewal date.",
];
const renewalDoc = await ensureDocument({
  fileName: "cloud-backup-renewal-notice.pdf",
  documentType: "subscription-renewal-notice",
  title: "Subscription Renewal Notice",
  textLines: renewalText,
});

// 4. Product record
let { data: product } = await supabase
  .from("vault_items")
  .select("*")
  .eq("user_id", userId)
  .eq("name", "AeroSound Pro Wireless Headphones")
  .maybeSingle();

if (!product) {
  const { data, error } = await supabase
    .from("vault_items")
    .insert({
      user_id: userId,
      document_id: invoice.doc.id,
      item_type: "product",
      name: "AeroSound Pro Wireless Headphones",
      merchant: "Northline Electronics",
      category: "Audio",
      amount: 249.0,
      currency: "USD",
      purchase_date: purchaseDate,
      warranty_duration_months: 12,
      warranty_start_rule: "purchase_date",
      warranty_expiry_date: warrantyExpiry,
      warranty_coverage_summary:
        "12-month limited warranty covering manufacturing defects from purchase date.",
      status: "active",
      field_provenance: {
        name: "USER_PROVIDED",
        merchant: "USER_PROVIDED",
        purchase_date: "USER_PROVIDED",
        warranty_duration_months: "USER_PROVIDED",
        warranty_start_rule: "USER_PROVIDED",
      },
    })
    .select("*")
    .single();
  if (error) throw error;
  product = data;
  console.log("Created synthetic product: AeroSound Pro Wireless Headphones");
}

// Evidence rows (only insert when none exist for document)
async function ensureEvidence(docId, vaultItemId, rows) {
  const { data: existing } = await supabase
    .from("evidence")
    .select("id")
    .eq("user_id", userId)
    .eq("document_id", docId)
    .limit(1);
  if (existing && existing.length > 0) return;

  const { error } = await supabase.from("evidence").insert(
    rows.map((r) => ({
      user_id: userId,
      document_id: docId,
      vault_item_id: vaultItemId,
      field_name: r.field_name,
      raw_value: r.raw_value,
      normalised_value: r.normalised_value,
      source_text: r.source_text,
      page_number: 1,
      extraction_method: "pdf-text",
      review_status: "confirmed",
      confirmed_by: userId,
      confirmed_at: new Date().toISOString(),
    })),
  );
  if (error) throw error;
}

await ensureEvidence(invoice.doc.id, product.id, [
  {
    field_name: "merchant",
    raw_value: "Northline Electronics",
    normalised_value: "Northline Electronics",
    source_text: invoiceText[0],
  },
  {
    field_name: "product_name",
    raw_value: "AeroSound Pro Wireless Headphones",
    normalised_value: "AeroSound Pro Wireless Headphones",
    source_text: invoiceText[2],
  },
  {
    field_name: "purchase_date",
    raw_value: purchaseDate,
    normalised_value: purchaseDate,
    source_text: invoiceText[3],
  },
  {
    field_name: "amount",
    raw_value: "$249.00",
    normalised_value: "249.00",
    source_text: invoiceText[4],
  },
]);

await ensureEvidence(warrantyCard.doc.id, product.id, [
  {
    field_name: "warranty_duration",
    raw_value: "12 months limited warranty",
    normalised_value: "12 months",
    source_text: warrantyText[2],
  },
  {
    field_name: "warranty_start_condition",
    raw_value: "from date of purchase",
    normalised_value: "purchase_date",
    source_text: warrantyText[3],
  },
  {
    field_name: "warranty_coverage",
    raw_value: "Manufacturing defects in materials and workmanship.",
    normalised_value: "Manufacturing defects in materials and workmanship.",
    source_text: warrantyText[4],
  },
]);

// 5. Reported headphone issue case
const { data: existingCases } = await supabase
  .from("cases")
  .select("id")
  .eq("user_id", userId)
  .eq("vault_item_id", product.id)
  .limit(1);

if (!existingCases || existingCases.length === 0) {
  const { error } = await supabase.from("cases").insert({
    user_id: userId,
    vault_item_id: product.id,
    case_type: "warranty_claim",
    issue_description:
      "The left ear cup has stopped producing audio during normal use.",
    status: "open",
  });
  if (error) throw error;
  console.log("Created synthetic reported headphone issue.");
}

// 6. Subscription record
let { data: sub } = await supabase
  .from("vault_items")
  .select("*")
  .eq("user_id", userId)
  .eq("name", "Cloud Backup 2TB")
  .maybeSingle();

if (!sub) {
  const { data, error } = await supabase
    .from("vault_items")
    .insert({
      user_id: userId,
      document_id: renewalDoc.doc.id,
      item_type: "subscription",
      name: "Cloud Backup 2TB",
      merchant: "Acme Cloud Storage",
      category: "Cloud",
      amount: 9.99,
      currency: "USD",
      billing_cycle: "monthly",
      next_renewal_date: renewalDate,
      cancellation_terms: "Cancel at least 3 days before renewal date.",
      status: "active",
      field_provenance: {
        billing_cycle: "USER_PROVIDED",
        next_renewal_date: "USER_PROVIDED",
        cancellation_terms: "USER_PROVIDED",
      },
    })
    .select("*")
    .single();
  if (error) throw error;
  sub = data;
  console.log("Created synthetic subscription: Cloud Backup 2TB");
}

await ensureEvidence(renewalDoc.doc.id, sub.id, [
  {
    field_name: "subscription_provider",
    raw_value: "Acme Cloud Storage",
    normalised_value: "Acme Cloud Storage",
    source_text: renewalText[0],
  },
  {
    field_name: "billing_interval",
    raw_value: "Monthly",
    normalised_value: "monthly",
    source_text: renewalText[2],
  },
  {
    field_name: "next_renewal_date",
    raw_value: renewalDate,
    normalised_value: renewalDate,
    source_text: renewalText[4],
  },
]);

// 7. Pending action deadline + idempotent reminder
const cancelDueIso = isoPlusDays(7);
const { data: existingDl } = await supabase
  .from("deadlines")
  .select("id")
  .eq("user_id", userId)
  .eq("vault_item_id", sub.id)
  .eq("deadline_type", "cancellation_deadline")
  .limit(1);

let deadlineId = existingDl?.[0]?.id;
if (!deadlineId) {
  const { data: dl, error } = await supabase
    .from("deadlines")
    .insert({
      user_id: userId,
      vault_item_id: sub.id,
      deadline_type: "cancellation_deadline",
      due_at: `${cancelDueIso}T00:00:00.000Z`,
      status: "upcoming",
      origin: "manual",
      title: "Decide whether to cancel Cloud Backup 2TB before renewal",
    })
    .select("id")
    .single();
  if (error) throw error;
  deadlineId = dl.id;
  console.log("Created pending cancellation decision deadline.");
}

const reminderKey = `demo-cancel-${sub.id}-${cancelDueIso}`;
await supabase.from("reminder_events").upsert(
  {
    user_id: userId,
    deadline_id: deadlineId,
    reminder_key: reminderKey,
    reminder_type: "cancellation_action_required",
    title: "Review Cloud Backup 2TB before next billing date",
    scheduled_for: `${cancelDueIso}T00:00:00.000Z`,
    status: "scheduled",
  },
  { onConflict: "user_id,deadline_id,reminder_key", ignoreDuplicates: true },
);

console.log("PASS: Synthetic demo account seeded cleanly.");
