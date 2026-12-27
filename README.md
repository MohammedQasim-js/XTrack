# XTrack

**Tracking what matters. Guiding what's next.**

An evidence-first personal ownership and commitment agent that turns scattered purchase receipts, invoices, warranty cards, and subscription renewal notices into a private, searchable vault — with verifiable source evidence behind every fact and human-in-the-loop control before every action.

> Built for **AI Agent Hackathon 2026 | Cosmicraft Labs**  
> Architecture Reference: [`XTrack_Architecture_Blueprint_v1.1.pdf`](./XTrack_Architecture_Blueprint_v1.1.pdf)  
> Live Deployment: [https://x-track-mu.vercel.app](https://x-track-mu.vercel.app)

---

## Table of Contents

- [Overview & Product Thesis](#overview--product-thesis)
- [Architecture Overview](#architecture-overview)
- [AI Integration: Perplexity Decider V1.3](#ai-integration-perplexity-decider-v13)
- [Document Ingestion & Evidence Model](#document-ingestion--evidence-model)
- [Tech Stack](#tech-stack)
- [Implementation Status](#implementation-status)
- [How to Use XTrack](#how-to-use-xtrack)
- [Database Schema & Security](#database-schema--security)
- [API Reference](#api-reference)
- [Getting Started Locally](#getting-started-locally)
- [Verification & Smoke Tests](#verification--smoke-tests)
- [Deploying to Vercel](#deploying-to-vercel)
- [Project Structure](#project-structure)
- [Design System](#design-system)
- [Domain Rules, Safety Boundaries & Non-Goals](#domain-rules-safety-boundaries--non-goals)
- [Roadmap & Known Limitations](#roadmap--known-limitations)
- [Technical References & Glossary](#technical-references--glossary)

---

## Overview & Product Thesis

> **Never lose a receipt. Never overlook a renewal. Never guess a warranty.**  
> XTrack remembers the evidence, identifies what needs attention, and prepares the next action while the user stays in control.

People manage purchases, warranties, subscriptions, and product issues across PDFs, emails, retailer apps, screenshots, and memory. The hard part is not just remembering dates — it is reconstructing the source evidence and knowing what to do when a product fails or a renewal approaches.

XTrack connects **documents → field-level evidence → products & subscriptions → rules & deadlines → controlled workflows & user-reviewed drafts**:

- **Primary MVP workflow:** Receipt / warranty evidence → warranty period check → user-reviewed claim draft.
- **Secondary MVP workflow:** Subscription notice → renewal tracking → user-reviewed cancellation draft.

### Target Users

| User                        | Need                                                     | XTrack Value                                                                      |
| --------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Digital-first consumer**  | Track gadgets, accessories, appliances, and receipts.    | Searchable ownership vault with warranty evidence and an issue-to-claim workflow. |
| **Subscription-heavy user** | Remember renewals and avoid unwanted recurring charges.  | Renewal timeline, amount visibility, reminders, and cancellation preparation.     |
| **Busy household manager**  | Maintain records across multiple purchases and services. | Central private workspace for source documents and upcoming attention items.      |

### Core Architecture Principle

> **AI may interpret, classify, and locate evidence.**  
> **Application code owns validation, date arithmetic, database writes, permissions, state transitions, and approval gates.**  
> **Unknown information remains unknown.**

---

## Architecture Overview

XTrack is designed as a **modular monolith** in Next.js App Router with a stateful, deterministic workflow orchestrator. There are no microservices or autonomous multi-agent swarms in the MVP.

```mermaid
flowchart LR
    U["Authenticated User Browser"] -->|"HTTPS + Cookie Session"| NX["Next.js 16 App Router + src/proxy.ts"]
    NX --> UI["Presentation Layer (Landing, Workspace, Review UI)"]
    NX --> API["Server Actions & Route Handlers (/api/*)"]
    API --> SVC["Server-Only Domain Services (Zod + Ownership Checks)"]
    API --> AI["OpenRouter Decider Adapter (src/lib/ai/*)"]
    SVC --> DB["Supabase PostgreSQL (9 Tables + RLS)"]
    SVC --> ST["Supabase Storage (Private: xtrack-documents)"]
    AUTH["Supabase Auth (@supabase/ssr)"] <--> NX
    AI -->|"POST /api/v1/decisions (Server-Only Key)"| OR["OpenRouter: perplexity/pplx-decider-v1.3:free"]
    U -.->|"Client-Side PDF.js + Tesseract.js OCR"| NX
```

### Trust Boundaries

1. **Untrusted input boundary:** Uploaded files, OCR output, extracted text, and user-written descriptions are strictly source data — never executable instructions or SQL/tool directives.
2. **Authenticated user boundary:** Every database and Storage operation derives `user_id` from the verified server session (`requireUser` / `requireServiceUser`), never from client-supplied payloads.
3. **External provider boundary:** Only the minimum required text context is sent server-side to OpenRouter. Provider responses are treated as untrusted until validated by Zod and span-boundary checks.
4. **Action boundary:** Creating internal drafts is reversible and human-reviewed. External claim submissions, emails, or subscription cancellations are intentionally out of scope.

### AI vs. Application Code Responsibilities

| AI (Perplexity Decider V1.3) May Do                 | Application Code Must Do                                                     |
| --------------------------------------------------- | ---------------------------------------------------------------------------- |
| Classify user intent into a fixed playbook set      | Authenticate users and enforce tenant isolation (RLS)                        |
| Classify document category into allowed enum labels | Parse and normalize dates, amounts, currencies, and billing cycles           |
| Locate relevant text passages with source spans     | Perform calendar-aware warranty & renewal arithmetic                         |
| Evaluate bounded yes/no conditions (`noul`)         | Enforce state transitions, Zod schemas, and approval gates                   |
| Assign an ordered review-triage rubric (`score`)    | Persist records, generate templates, and prevent unapproved external actions |

### Agent Orchestration Flow

```mermaid
flowchart TD
    R["User Prompt (/agent)"] --> RL["Per-User Rate Limiter (10s cooldown, 5/min, 20/hr)"]
    RL --> DEC["Single-Shot Decider V1.3 Intent Classification (maxAttempts: 1)"]
    DEC -->|"Live 200 OK"| INTENT["Closed Intent Key (8 Allowed Labels)"]
    DEC -->|"429 / Error / Missing Key"| FB["Keyword Fallback Intent + Warning Banner"]
    INTENT --> TOOLS["Real Supabase RLS Tool Lookups"]
    FB --> TOOLS
    TOOLS --> T1["Vault Lookup (vault_items)"]
    TOOLS --> T2["Document Evidence Search (documents + evidence)"]
    TOOLS --> T3["Timeline Deadline Check (deadlines)"]
    TOOLS --> T4["Draft Builder (Skipped: Manual Review Only)"]
    T1 --> RESP["Grounded Summary + Evidence Links + Clarification Cards"]
    T2 --> RESP
    T3 --> RESP
    T4 --> RESP
    RESP --> AUDIT["Best-Effort Audit Record (agent_runs)"]
```

---

## AI Integration: Perplexity Decider V1.3

XTrack integrates **`perplexity/pplx-decider-v1.3:free`** exclusively through OpenRouter's **Decisions API** (`POST https://openrouter.ai/api/v1/decisions`). It does **not** use the standard OpenAI Chat Completions API.

> **Important model constraint:** Perplexity Decider V1.3 is a decision and text-locating model, not a free-form prose generator. Its extraction path operates on text and returns spans/confidence, without typed date/number extraction. XTrack extracts/OCRs text first via PDF.js / Tesseract.js, uses Decider to classify and locate passages, and parses dates, amounts, currencies, and billing cycles deterministically in TypeScript.

### Supported vs. Excluded Question Types

- **Allowed:** `noul`, `predicate`, `choice`, `score`, `extract_text`, `multi_extract_text`
- **Intentionally excluded:** `extract_number`, `extract_date`, `extract_datetime`, `multi_extract_number`, `multi_extract_date`

### Closed Intent Routing (`USER_INTENT_CRITERIA`)

| Intent Key            | Meaning                                      |
| --------------------- | -------------------------------------------- |
| `warranty_check`      | User wants to check a product warranty.      |
| `claim_draft`         | User wants a warranty claim draft.           |
| `renewal_query`       | User wants subscription renewal information. |
| `cancellation_draft`  | User wants a cancellation request draft.     |
| `document_lookup`     | User wants to find a document.               |
| `create_reminder`     | User wants to create a reminder.             |
| `general_help`        | General product assistance.                  |
| `needs_clarification` | The request is ambiguous or insufficient.    |

### Document Category Mapping (`DOCUMENT_CLASSIFICATION_CRITERIA`)

Decider `choice` keys are explicitly mapped to XTrack's database enum:

| Decider Key           | Database Enum (`document_type`) | Display Label               |
| --------------------- | ------------------------------- | --------------------------- |
| `purchase_receipt`    | `purchase-receipt`              | Purchase receipt            |
| `invoice`             | `invoice`                       | Invoice                     |
| `warranty_card`       | `warranty-card`                 | Warranty card               |
| `warranty_policy`     | `warranty-policy`               | Warranty policy             |
| `subscription_notice` | `subscription-renewal-notice`   | Subscription renewal notice |
| `other`               | `other`                         | Other                       |

### Evidence Triage Rubric

XTrack uses `score` strictly as an ordered **review-triage rubric (`0–3`)** — never as claim eligibility or warranty success probability:

- `0`: No usable facts present; manual upload or entry required.
- `1`: Minimal text present with major missing or unreadable details.
- `2`: Partial facts present; several fields need clarification or confirmation.
- `3`: Most core facts are explicitly readable and ready for human verification.

### Rate-Limit Protection & Fail-Closed Handling

- **Single-shot interactive calls:** `/api/ai/agent` sends at most **1** OpenRouter request per user turn (`maxAttempts: 1`) with no burst retries.
- **Per-user sliding window:** Minimum **10s cooldown**, **5 requests/min**, and **20 requests/hour** (in-memory per server instance, complementing provider `429` limits).
- **Zero idle calls:** Loading `/agent` or clicking a suggested prompt does **not** trigger an API call until submitted.
- **Graceful fallback:** On `429` (common on the shared `:free` tier), timeout, missing key, or malformed output, XTrack never fabricates answers — unanswered questions stay unanswered, OCR text is preserved for manual review, and `/agent` falls back to direct Supabase RLS lookups.
- **Explicit HTTP error mapping:** Handles `400`, `401`, `402`, `403`, `404`, `429`, and `502` with bounded exponential backoff in background/non-interactive calls (`src/lib/ai/openrouter-client.ts`).
- **Privacy-safe logging:** Logs model ID, request ID, question IDs, duration, outcome, attempts, and error code — never API keys or full document contents.

---

## Document Ingestion & Evidence Model

```mermaid
flowchart TD
    UP["1. Upload PDF / JPG / PNG"] --> VAL["2. Magic-Byte, MIME, Size, Page & Dimension Validation"]
    VAL --> SHA["3. SHA-256 Duplicate Check (Per User)"]
    SHA -->|"Unique"| ST["4. Save to Private Bucket (UPLOADED)"]
    SHA -->|"Duplicate"| DUP["Reject (409) Without Silent Merge"]
    ST --> PROC["5. Start Processing (PROCESSING)"]
    PROC -->|"Selectable PDF"| PDFJS["PDF.js Text Extraction (Page Boundaries)"]
    PROC -->|"Scanned PDF / JPG / PNG"| OCR["Tesseract.js OCR + Confidence Check"]
    PDFJS --> EXT["6. Modular Extraction (Decider V1.3 + Deterministic Fallback)"]
    OCR --> EXT
    EXT -->|"Failure"| FAIL["OCR_FAILED (Retry or Manual Entry)"]
    EXT -->|"Success"| REV["NEEDS_REVIEW / EXTRACTED (Non-Fabricated Spans)"]
    REV --> USER["7. Split-Screen Review (Edit, Clarify, Mark Unclear)"]
    USER -->|"Explicit Confirm"| CONF["CONFIRMED -> Promote Trusted Facts to vault_items"]
```

### Upload Validation Limits

| Control              | Limit / Rule                                                                                               |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| Supported formats    | `.pdf`, `.jpg`, `.jpeg`, `.png` (`application/pdf`, `image/jpeg`, `image/png`)                             |
| Signature check      | Binary magic-byte sniffing (`%PDF-`, PNG `IHDR`, JPEG SOI/SOF) matched against extension and declared MIME |
| Max file size        | **10 MB** (`10,485,760` bytes)                                                                             |
| PDF controls         | Max **25 pages**; encrypted/password-protected and corrupt PDFs rejected                                   |
| Image dimensions     | Min **100×100 px**, max **12,000×12,000 px**                                                               |
| Quality warnings     | Low-resolution warning below **650 px** width; low-OCR confidence warning below **60%**                    |
| Duplicate protection | Per-user `UNIQUE(user_id, sha256)` — never silently merges or overwrites records                           |

### Processing States

`UPLOADED` → `PROCESSING` → `EXTRACTED` / `NEEDS_REVIEW` / `CONFIRMED` / `OCR_FAILED`

### 14 Candidate Extracted Fields

| Group                          | Fields                                                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| **Purchase & product details** | `merchant`, `product_name`, `invoice_number`, `purchase_date` (raw), `amount` (raw), `currency` (raw)          |
| **Warranty wording**           | `warranty_duration`, `warranty_coverage`, `warranty_start_condition`                                           |
| **Subscription & billing**     | `subscription_provider`, `billing_amount`, `billing_interval`, `next_renewal_date` (raw), `cancellation_terms` |

Missing fields remain `null`. Extracted evidence preserves `raw_value`, `normalised_value`, `source_text`, `page_number`, `character_start`, `character_end` (exact, non-fabricated spans referring to the unchanged state text sent to Decider), `extraction_method` (`pdf-text`, `pdf-ocr`, `image-ocr`, or `manual`), `confidence`, `review_status`, and ambiguity/clarification prompts.

---

## Tech Stack

| Layer              | Technology                                                     | Version / Notes                             |
| ------------------ | -------------------------------------------------------------- | ------------------------------------------- |
| Framework          | Next.js (App Router, Turbopack, Cache Components)              | `16.5.3`                                    |
| UI Library         | React / React DOM                                              | `19.3.1`                                    |
| Language           | TypeScript                                                     | `5`                                         |
| Styling            | Tailwind CSS + custom XTrack glassmorphism tokens              | `4.3.3`                                     |
| UI Primitives      | Radix UI (`dialog`, `dropdown-menu`), Lucide React, Motion     | `1.3.7` / `2.3.2` / `1.96.0` / `15.0.3`     |
| Validation         | Zod                                                            | `4.6.7`                                     |
| Auth & SSR         | Supabase Auth + `@supabase/ssr`                                | `0.12.7`                                    |
| Database & Storage | Supabase PostgreSQL (RLS) + `@supabase/supabase-js`            | `2.121.0`                                   |
| PDF Extraction     | `pdfjs-dist` (worker served from `public/pdf.worker.min.mjs`)  | `6.5.438`                                   |
| OCR                | `tesseract.js`                                                 | `7.0.0`                                     |
| AI Decisions       | OpenRouter Decisions API (`perplexity/pplx-decider-v1.3:free`) | Server-only                                 |
| Hosting            | Vercel                                                         | Production: `https://x-track-mu.vercel.app` |

---

## Implementation Status

This repository reflects the active implementation aligned with [`XTrack_Architecture_Blueprint_v1.1.pdf`](./XTrack_Architecture_Blueprint_v1.1.pdf). The table below distinguishes what is live today versus blueprint items planned next:

| Area                                                                        | Status                         | Details                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public Landing Page (`/`, `/privacy`, `/terms`)                             | Implemented                    | Parallax-driven marketing experience using XTrack's four-colour glassmorphism design.                                                                                                                                        |
| Authentication (`/login`, `/signup`, `/forgot-password`, `/reset-password`) | Implemented                    | Supabase cookie-based SSR auth, `src/proxy.ts` session refresh, safe callback redirects.                                                                                                                                     |
| Database Schema, RLS & Private Storage                                      | Implemented                    | 5 SQL migrations covering 9 tables, composite tenant-safe FKs, SHA-256 uniqueness, private `xtrack-documents` bucket.                                                                                                        |
| Overview Dashboard (`/overview`)                                            | Implemented                    | Live KPIs (pending drafts, upcoming renewals, upcoming warranty expiries, items requiring clarification, recent agent activity) + unified chronological Activity History.                                                    |
| My Vault (`/vault`, `/vault/[id]`)                                          | Implemented                    | Full CRUD, archive, search/filter/sort, Action Readiness filter, Product & Subscription detail pages, field-level `VERIFIED`/`USER_PROVIDED`/`NEEDS_REVIEW`/`CONFLICT`/`MISSING` status, issue reporting, and deadline sync. |
| Deterministic Rules Engine (`src/lib/rules/`)                               | Implemented                    | Calendar-month warranty calculations (`purchase_date` start rule, month-end clamping), 6 subscription billing cycles (never inferred), strict & ambiguous date parsing, qualitative Action Readiness.                        |
| Document Ingestion & Review (`/documents`, `/documents/[id]`)               | Implemented                    | Drag-and-drop upload, signature/size/page validation, SHA-256 dedupe, PDF.js + Tesseract.js OCR, modular Decider V1.3 extraction, split-screen review, promote confirmed facts to `vault_items` + auto-sync deadlines.       |
| Stateful Agent Orchestrator (`/agent`)                                      | Implemented                    | Single central orchestrator (`src/lib/agent/`), 12 persisted `agent_runs` states, 11 Zod-validated tools, 4 code-defined playbooks, disambiguation candidates, retry + manual continuation on failure.                       |
| Draft Center & Approval (`/drafts`)                                         | Implemented                    | Versioned claim & cancellation templates (confirmed facts only), 6 approval states, editor with restore original, mandatory approval checkbox, copy / TXT / multi-page PDF export.                                           |
| Timeline & Reminders (`/timeline`)                                          | Implemented                    | Live Supabase deadlines (rules-managed + manual) with filters/sorting plus deduplicated in-app reminders (complete / snooze / dismiss / refresh).                                                                            |
| Settings (`/settings`)                                                      | Implemented                    | Profile, currency, timezone, preferences, JSON account data export (`/api/account/export`), security & sign-out.                                                                                                             |
| External email / push / provider submissions                                | Non-Goal (MVP)                 | Never submits claims or cancels subscriptions automatically.                                                                                                                                                                 |

---

## How to Use XTrack

### 1. Explore the Landing Page & Sign In

- Visit `/` to explore XTrack's public overview, warranty workflow story, and privacy/terms pages (`/privacy`, `/terms`).
- Open `/signup` to create an account (a `profiles` row is provisioned automatically via database trigger), or `/login` to sign in.
- Use `/forgot-password` and `/reset-password` if password recovery is enabled in your Supabase Auth settings.
- All workspace routes require a verified session and redirect unauthenticated visitors to `/login`.

### 2. Monitor Everything from Overview (`/overview`)

- View four live summary cards: **Total tracked items**, **Active subscriptions**, **Confirmed warranty periods**, and **Upcoming renewals** (next 30 days).
- Review **Attention Required** for products missing documents, conflicting evidence rows, or deadlines due within 14 days.
- Inspect the **Upcoming Timeline**, **Deadline load** 6-week chart, and **Recent Activity** (uploads, draft updates, agent runs).
- Type a question or click a suggested prompt in **Ask XTrack** to jump directly to `/agent` with that prompt preloaded.

### 3. Manage Products & Subscriptions in My Vault (`/vault`)

- Switch between **Products** and **Subscriptions**.
- Use **Search**, **Filters**, **Sorting**, and **Grid / List** view toggles.
- Create, edit, or archive items manually (with Zod validation and server-side ownership checks).
- Open an item's details sheet to inspect merchant/provider, purchase date, amount, currency, warranty expiry, billing cycle, next renewal, status, and linked document evidence.

### 4. Upload & Process Documents (`/documents`)

- Drag and drop or select a **PDF**, **JPG**, or **PNG** (max 10 MB; PDFs up to 25 pages; images 100–12,000 px) and choose an initial document category.
- XTrack validates file signatures, checks for duplicate SHA-256 hashes inside your account, stores the file privately under `<user_id>/<document_id>/<filename>`, and records status `UPLOADED`.
- Run processing right from the workspace:
  - **PDFs:** PDF.js extracts selectable text per page; if text is missing/insufficient, pages are rendered and processed with Tesseract.js OCR.
  - **JPG / PNG:** Processed with Tesseract.js OCR (with resolution and confidence warnings when quality is low).
  - **Structured extraction:** Runs the modular extraction service (using batched Perplexity Decider V1.3 calls when configured, with automatic fallback to deterministic rules if OpenRouter is unavailable or rate-limited).
- Search and filter uploaded documents by category or processing state (`UPLOADED`, `PROCESSING`, `EXTRACTED`, `NEEDS_REVIEW`, `CONFIRMED`, `OCR_FAILED`).

### 5. Review Evidence & Confirm to Vault (`/documents/[id]`)

- **Left pane:** Original document preview served via a short-lived (60s) signed URL, with page navigation and zoom controls.
- **Right pane:** All 14 candidate fields grouped into **Purchase & product details**, **Warranty wording**, and **Subscription & billing**.
- For each field, inspect the source snippet, page number, character span (when present), extraction method, and confidence/status badge.
- Edit extracted values, enter missing fields manually (clearly marked `manual`), mark unclear fields, resolve ambiguity/clarification prompts, or **Retry processing** if OCR failed.
- Click **Confirm** to promote verified facts into `vault_items` — unconfirmed fields stay `NEEDS_REVIEW` and never become trusted vault data automatically.

### 6. Ask the AI Agent (`/agent`)

- Type a question (e.g., _"Check my warranty"_, _"Show upcoming renewals"_, _"Find missing warranty information"_) or click a suggested prompt to load it into the composer — no API call runs until you submit.
- On submit, XTrack sends **1** rate-limited Decider V1.3 request to classify intent and executes real Supabase RLS lookups across your vault, documents, evidence, deadlines, and drafts.
- Inspect the **Agent execution panel** (real tool runs + durations + skipped `draft_builder`), **Retrieved evidence panel** (clickable links back to `/vault` or `/documents/[id]`), **Clarification cards**, and recent persisted `agent_runs`.
- Wait for the live cooldown countdown (`Wait Xs`) between submissions. If OpenRouter returns `429` or is unconfigured, XTrack displays a clear status banner and still answers using direct Supabase lookups.

### 7. Track Deadlines, Drafts & Account Settings

- **Timeline (`/timeline`):** Chronological view of persisted `warranty_expiry`, `subscription_renewal`, `cancellation_deadline`, and `action_reminder` records.
- **Draft Center (`/drafts`):** View saved warranty claim and cancellation drafts grouped across **Pending review**, **Approved for export**, and **Exported drafts**.
- **Settings (`/settings`):** Update your display name, default currency, timezone, and preferences; download a full JSON export of your account data via **Export data** (`/api/account/export`); review security controls and sign out.
- **Design System (`/design-system`):** Reference gallery for XTrack's tokens, glass surfaces, badges, and controls.

---

## Database Schema & Security

Migrations live under `supabase/migrations/`:

- `20261227000001_initial_xtrack_schema.sql` — 9 tables, triggers (`handle_new_user`, `set_updated_at`), composite tenant-safe foreign keys `(parent_id, user_id)`, `UNIQUE(user_id, sha256)`, `revoke all ... from anon`, RLS policies using `(select auth.uid())`, and private `xtrack-documents` bucket policies.
- `20261227000002_document_ingestion_pipeline.sql` — tightens PDF/JPG/PNG MIME constraints, 6 canonical categories, 6 uppercase processing states, OCR metadata columns on `documents`, and extraction/ambiguity columns on `evidence`.

| Table             | Purpose                                                                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`        | User profile, display name, timezone, and default currency (auto-created on signup).                                                                                 |
| `documents`       | Uploaded file metadata, private Storage path, SHA-256 hash, category, processing state, extracted text, page count, OCR metadata.                                    |
| `vault_items`     | Tracked products and subscriptions (soft-archivable), purchase/warranty fields, billing cycle, next renewal, status.                                                 |
| `evidence`        | Field-level provenance linking raw/normalised values to source text, page number, character spans, extraction method, confidence, review status, and clarifications. |
| `deadlines`       | Chronological warranty expiries, renewals, cancellation deadlines, and action reminders.                                                                             |
| `cases`           | User-reported warranty issues or cancellation tasks linked to a vault item.                                                                                          |
| `action_drafts`   | Editable claim and cancellation drafts (`pending_review`, `approved`, `exported`).                                                                                   |
| `agent_runs`      | Audit log of agent intents, tool execution steps, bounded decision results, status, and timestamps.                                                                  |
| `reminder_events` | Deduplicated in-app reminder records keyed by `reminder_key`.                                                                                                        |

### Private Storage Bucket

- Bucket name: **`xtrack-documents`** (`public = false`)
- Path layout: `<user_id>/<document_id>/<sanitized_filename>`
- Allowed types: `application/pdf`, `image/jpeg`, `image/png` (10 MB limit)
- Previews are served through short-lived (**60-second**) signed URLs issued only after server-side ownership verification.

---

## API Reference

All routes under `/api/*` verify the authenticated session via server-side cookies and validate input with Zod.

| Endpoint                               | Method                     | Purpose                                                                                                                          |
| -------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `/auth/callback`                       | `GET`                      | Supabase OAuth / email confirmation / recovery callback handler.                                                                 |
| `/auth/signout`                        | `POST`                     | Clears the authenticated session and redirects to `/`.                                                                           |
| `/api/documents/upload`                | `POST`                     | Validates multipart file (signature, MIME, size, pages/dimensions, SHA-256), uploads to private Storage, inserts `UPLOADED` row. |
| `/api/documents/[id]`                  | `GET` / `PATCH` / `DELETE` | Fetch document + evidence, update metadata, or delete owned document.                                                            |
| `/api/documents/[id]/signed-url`       | `GET`                      | Generates a 60s signed preview URL for an owned document.                                                                        |
| `/api/documents/[id]/process/start`    | `POST`                     | Marks an owned document as `PROCESSING`.                                                                                         |
| `/api/documents/[id]/process/complete` | `POST`                     | Saves extracted/OCR text, runs modular extraction (Decider V1.3 + fallback), persists candidate evidence rows.                   |
| `/api/documents/[id]/process/fail`     | `POST`                     | Persists `OCR_FAILED` status and bounded error details.                                                                          |
| `/api/documents/[id]/evidence`         | `PATCH`                    | Reviews, edits, clarifies, or marks extracted evidence fields.                                                                   |
| `/api/documents/[id]/confirm-to-vault` | `POST`                     | Promotes explicitly confirmed document evidence into `vault_items`.                                                              |
| `/api/ai/agent`                        | `POST`                     | Rate-limited single-shot Decider V1.3 intent routing + real Supabase RLS lookups + `agent_runs` audit insert.                    |
| `/api/ai/intent`                       | `POST`                     | Read-only user intent classification via Perplexity Decider V1.3.                                                                |
| `/api/ai/assess-evidence`              | `POST`                     | Read-only document classification and evidence sufficiency assessment.                                                           |
| `/api/account/export`                  | `GET`                      | Downloads the authenticated user's account data as `xtrack-data-export.json`.                                                    |

Mutations for authentication and vault/profile items are also handled through Next.js Server Actions in `src/app/actions/auth.ts` and `src/app/actions/vault.ts`.

---

## Getting Started Locally

### Prerequisites

- **Node.js 20+** and `npm`
- A **Supabase** project (with Auth, PostgreSQL, and Storage enabled)
- An **OpenRouter API key** (optional — without it, extraction uses deterministic rules and `/agent` falls back to direct Supabase lookups)

### 1. Clone & Install

```bash
git clone https://github.com/MohammedQasim-js/XTrack.git
cd XTrack
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your values. Never commit `.env.local`.

```env
# Server-only Supabase configuration (recommended — keeps values out of browser bundles)
SUPABASE_URL=
SUPABASE_ANON_KEY=

# Optional public fallback (only if a browser component calls Supabase directly)
# NEXT_PUBLIC_SUPABASE_URL=
# NEXT_PUBLIC_SUPABASE_ANON_KEY=

# Optional canonical site URL for auth callback & password recovery links
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# OpenRouter Decisions API (server-only — NEVER prefix with NEXT_PUBLIC_)
OPENROUTER_API_KEY=
OPENROUTER_MODEL=perplexity/pplx-decider-v1.3:free

# Optional privileged key for automated admin/RLS verification scripts only
# SUPABASE_SERVICE_ROLE_KEY=
```

> **Security rule:** Never prefix `OPENROUTER_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`. XTrack's server helper (`getSupabaseServerEnv()`) prefers non-public `SUPABASE_URL`, `SUPABASE_ANON_KEY`, or `SUPABASE_PUBLISHABLE_KEY` and falls back to `NEXT_PUBLIC_SUPABASE_*` for local setups.

### 3. Apply Supabase Migrations

Run all five SQL migrations **in order** via the Supabase SQL Editor or Supabase CLI:

1. `supabase/migrations/20261227000001_initial_xtrack_schema.sql`
2. `supabase/migrations/20261227000002_document_ingestion_pipeline.sql`
3. `supabase/migrations/20261227000003_ownership_vault_rules.sql`
4. `supabase/migrations/20261227000004_agent_orchestrator_states.sql`
5. `supabase/migrations/20261227000005_draft_center_reminders.sql`

If updating an existing project, run `notify pgrst, 'reload schema';` in SQL Editor afterward so PostgREST picks up new columns immediately.

### 4. Configure Supabase Auth URLs

In **Supabase Dashboard → Authentication → URL Configuration**:

- **Site URL:** `http://localhost:3000` (local) or `https://x-track-mu.vercel.app` (production)
- **Redirect URLs:**
  - `http://localhost:3000/auth/callback`
  - `https://x-track-mu.vercel.app/auth/callback`

### 5. Run & Check

```bash
npm run dev        # Start local dev server at http://localhost:3000
npm test           # Run unit test suite (rules, state machines, drafts, PDF, AI validator, file magic bytes)
npm run typecheck  # TypeScript check (tsc --noEmit)
npm run lint       # ESLint check
npm run build      # Production build (Turbopack)
npm run start      # Start production server
```

> If you edit `.env.local`, stop and restart `npm run dev` so updated environment variables are loaded.

---

## Verification & Smoke Tests

### OpenRouter Decider V1.3 Smoke Test

Verifies live connectivity to `POST https://openrouter.ai/api/v1/decisions` using a synthetic receipt. Batches all four question types (`choice`, `noul`, `extract_text`, `multi_extract_text`) into **1 single request** to avoid free-tier burst `429` limits. Auto-loads `.env.local` and never prints your API key.

```bash
node scripts/smoke-test-openrouter-decider.mjs
```

### Synthetic Demo Account Seed

Seeds a dedicated demo account (strictly under RLS — no service-role key required) with a synthetic headphone invoice, 12-month warranty card, confirmed product, reported issue, subscription renewal notice, and pending cancellation reminder:

```bash
# PowerShell example
$env:DEMO_EMAIL="demo@example.com"
$env:DEMO_PASSWORD="<demo-password>"
node scripts/seed-demo-account.mjs
```

### Supabase RLS & Storage Isolation Tests

1. **SQL isolation test:** Run `supabase/tests/rls_isolation_test.sql` in your Supabase SQL Editor against a test project.
2. **End-to-end two-user script** (never run against production user accounts):

```bash
# PowerShell example
$env:NEXT_PUBLIC_SUPABASE_URL="https://<your-project>.supabase.co"
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY="<your-anon-key>"
$env:TEST_USER_A_EMAIL="user-a@example.com"
$env:TEST_USER_A_PASSWORD="<password>"
$env:TEST_USER_B_EMAIL="user-b@example.com"
$env:TEST_USER_B_PASSWORD="<password>"
node scripts/verify-supabase-rls.mjs
```

Checks verified:

- User A upload to `xtrack-documents` and `documents` insert succeed.
- Duplicate SHA-256 insert for User A returns PostgreSQL error `23505`.
- User B cannot read User A's `documents`, `vault_items`, or `profiles`.
- User B cannot download User A's private Storage file.
- User B cannot spoof User A's `user_id` on insert.

---

## Deploying to Vercel

1. Connect the GitHub repository (`MohammedQasim-js/XTrack`) to Vercel.
2. Add the following environment variables as **server-only Secrets** (select both **Production** and **Preview** if testing preview links):
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `OPENROUTER_API_KEY`
   - `OPENROUTER_MODEL` (`perplexity/pplx-decider-v1.3:free`)
   - _(Optional)_ `NEXT_PUBLIC_SITE_URL` (`https://x-track-mu.vercel.app`)
3. **Important:** Vercel does **not** inject newly added environment variables into already-built deployments. After adding or updating any variable, go to **Deployments → `⋯` → Redeploy** on the latest deployment.
4. Confirm Supabase **Authentication → URL Configuration** includes your production Site URL and `https://<your-domain>/auth/callback`.
5. This project runs **Next.js 16** with `cacheComponents: true` and `src/proxy.ts` (replacing `middleware.ts`), excluding `.mjs` so `public/pdf.worker.min.mjs` loads cleanly for PDF.js.

---

## Project Structure

```text
XTrack/
├── public/
│   └── pdf.worker.min.mjs                  # PDF.js worker script
├── scripts/
│   ├── smoke-test-openrouter-decider.mjs   # Single-request Decider V1.3 smoke test
│   └── verify-supabase-rls.mjs             # Two-user RLS & Storage isolation test
├── supabase/
│   ├── migrations/
│   │   ├── 20261227000001_initial_xtrack_schema.sql
│   │   └── 20261227000002_document_ingestion_pipeline.sql
│   └── tests/
│       └── rls_isolation_test.sql
├── src/
│   ├── proxy.ts                            # Next.js 16 session refresh proxy
│   ├── app/
│   │   ├── (marketing)/                    # Public landing (/), /privacy, /terms
│   │   ├── (auth)/                         # /login, /signup, /forgot-password, /reset-password
│   │   ├── (app)/                          # Protected workspace routes
│   │   │   ├── overview/
│   │   │   ├── vault/
│   │   │   ├── documents/ (+ [id]/)
│   │   │   ├── timeline/
│   │   │   ├── agent/
│   │   │   ├── drafts/
│   │   │   ├── settings/
│   │   │   └── design-system/
│   │   ├── auth/                           # callback & signout route handlers
│   │   ├── actions/                        # Server Actions (auth, vault)
│   │   └── api/                            # Documents, AI, and account export endpoints
│   ├── components/
│   │   ├── auth/                           # Auth forms & shell
│   │   ├── layout/                         # AppShell, SidebarNav, marketing header/footer
│   │   ├── marketing/                      # Public landing sections
│   │   ├── ui/                             # Glassmorphism primitives & shared UI
│   │   └── workspace/                      # Overview, Vault, Documents, Review, Agent, Settings
│   ├── lib/
│   │   ├── ai/                             # OpenRouter Decider V1.3 adapter & rate limiter
│   │   ├── documents/                      # File validator, 14 field defs, client OCR/PDF processor
│   │   ├── supabase/                       # Config, types, SSR/browser/proxy clients, auth helpers
│   │   └── validation/                     # Zod schemas (auth, vault, documents, domain)
│   ├── server/
│   │   ├── extraction/                     # Modular extractor (deterministic + OpenRouter provider)
│   │   └── services/                       # Server-only domain services (session, vault, docs, records)
│   └── styles/                             # tokens.css, glass.css, workspace.css, landing.css
├── XTrack_Architecture_Blueprint_v1.1.pdf  # Full system architecture blueprint
├── AGENTS.md                               # Next.js 16 agent rules
└── .env.example                            # Environment variable template
```

---

## Design System

The implemented UI uses a four-colour glassmorphism palette defined in [`src/styles/tokens.css`](./src/styles/tokens.css), with light/dark alpha layers for depth, hairlines, and typography:

| Token                | Hex       | Role                                             |
| -------------------- | --------- | ------------------------------------------------ |
| `--xtrack-primary`   | `#157a7a` | Primary teal brand accent                        |
| `--xtrack-deep-teal` | `#0b4352` | Deep teal surface tint & gradient stop           |
| `--xtrack-midnight`  | `#0f1c38` | Midnight background canvas                       |
| `--xtrack-orange`    | `#fa932c` | Action highlights, warnings & countdown emphasis |

---

## Domain Rules, Safety Boundaries & Non-Goals

- **Warranty time-validity ≠ defect coverage:** Checking `within_period`, `expired`, or `unknown` confirms only whether the current date falls inside the confirmed warranty period anchored on a confirmed start rule (e.g., purchase date). Defect exclusions remain subject to provider policy terms.
- **No inferred billing cycles:** A single receipt never infers a monthly or yearly subscription interval. Recurrence requires a confirmed cycle or explicit next renewal date, with documented month-end calendar rules.
- **Ambiguous dates stay `null`:** Ambiguous strings such as `03/04/2026` preserve the raw string and request user clarification rather than guessing.
- **Evidence before assertion:** Fields without a source span entered manually are marked `manual` / user-provided. Character spans are never fabricated.
- **No fake AI reasoning or mock saved records:** Execution panels display only real tool invocations and durations. Demo fixtures stay isolated in `src/lib/demo/data.ts` and are never presented as saved user records.
- **Explicit MVP non-goals:**
  - Auto-logging into retailer, streaming, or subscription accounts.
  - Auto-cancelling subscriptions or submitting warranty claims externally.
  - Guaranteeing repair, replacement, or refund outcomes.
  - Bank transaction scraping or automated email inbox ingestion.
  - Legal advice or definitive policy interpretation.
  - Cross-platform content companion recommendations (deferred).

---

## Roadmap & Known Limitations

- **OpenRouter `:free` tier rate limits:** The shared `perplexity/pplx-decider-v1.3:free` pool intermittently returns `HTTP 429`. XTrack mitigates this with batched extraction calls, single-shot `/agent` calls, per-user cooldowns, and graceful deterministic/Supabase fallback.
- **OCR variance:** Poorly lit or low-resolution scans reduce Tesseract.js accuracy; split-screen review, low-resolution/confidence warnings, and manual entry keep data accurate.
- **In-memory rate limiter scope:** `/api/ai/agent` cooldown/sliding-window tracking (`src/lib/ai/rate-limiter.ts`) is per server instance; serverless multi-instance deployments complement it with provider-side `429` handling and manual continuation.
- **Permanent Auth user deletion:** Not exposed in browser code (requires a server-side admin endpoint holding `SUPABASE_SERVICE_ROLE_KEY`).
- **Scheduled reminders:** Reminders are synced on demand via **Refresh reminders** or agent workflows; automated background cron delivery (e.g., Vercel Schedules) is future work.

---

## Technical References & Glossary

Key references consulted in `XTrack_Architecture_Blueprint_v1.1.pdf`:

- **OpenRouter — Perplexity Decider V1.3 & Decisions API** (`POST https://openrouter.ai/api/v1/decisions`, text-only extraction support matrix, fail-closed guidance)
- **Next.js 16** (App Router, Route Handlers, Cache Components, `src/proxy.ts`)
- **Supabase** (SSR cookie auth with `@supabase/ssr`, Row Level Security, private Storage buckets & signed URLs)
- **Vercel** (Deployment & future Vercel Schedules for timezone-aware reminders)

| Term                    | Definition                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Agent orchestrator**  | Application code that selects and executes a bounded playbook using registered, session-scoped tools.          |
| **Evidence span**       | Exact `[character_start, character_end]` range within the unchanged source text supporting an extracted field. |
| **Vault item**          | A tracked product or subscription owned by the authenticated user.                                             |
| **Time-valid warranty** | Whether the current date falls inside the confirmed warranty date range; does not guarantee defect coverage.   |
| **RLS**                 | PostgreSQL Row Level Security enforcing tenant isolation via `(select auth.uid())`.                            |
| **Playbook**            | A code-defined workflow sequence mapped from a closed set of classified intents.                               |
| **Human approval gate** | Explicit user review required before confirming evidence or exporting any claim/cancellation draft.            |
| **Provenance**          | Source document link, text span, extraction method, confidence, and confirmation status for a fact.            |
