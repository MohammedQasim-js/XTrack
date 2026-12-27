-- ============================================================================
-- XTrack Document Ingestion, Processing Pipeline & Evidence Review Migration
-- ============================================================================
-- Additive migration preserving all existing auth, RLS, tables, and Storage.
-- Updates:
--   - documents: canonical uppercase processing states, 6 document categories,
--     strict PDF/JPG/PNG MIME types, extraction/OCR metadata columns
--   - evidence: extraction_method, ambiguity & clarification metadata columns
--   - storage.buckets: restrict xtrack-documents to PDF, JPG, and PNG
-- ============================================================================

-- 1. Migrate any legacy lowercase processing_status values before tightening CHECK.
update public.documents
set processing_status = case lower(processing_status)
  when 'uploaded' then 'UPLOADED'
  when 'processing' then 'PROCESSING'
  when 'processed' then 'EXTRACTED'
  when 'extracted' then 'EXTRACTED'
  when 'needs-review' then 'NEEDS_REVIEW'
  when 'needs_review' then 'NEEDS_REVIEW'
  when 'confirmed' then 'CONFIRMED'
  when 'failed' then 'OCR_FAILED'
  when 'ocr_failed' then 'OCR_FAILED'
  else 'UPLOADED'
end
where processing_status not in (
  'UPLOADED', 'PROCESSING', 'EXTRACTED', 'NEEDS_REVIEW', 'CONFIRMED', 'OCR_FAILED'
);

-- Migrate legacy category slugs to canonical categories.
update public.documents
set document_type = case document_type
  when 'receipt' then 'purchase-receipt'
  when 'warranty' then 'warranty-card'
  when 'renewal-notice' then 'subscription-renewal-notice'
  when 'cancellation-notice' then 'other'
  else document_type
end
where document_type in ('receipt', 'warranty', 'renewal-notice', 'cancellation-notice');

-- 2. Update CHECK constraints on public.documents.
alter table public.documents
  drop constraint if exists documents_mime_type_check,
  drop constraint if exists documents_document_type_check,
  drop constraint if exists documents_processing_status_check;

alter table public.documents
  alter column processing_status set default 'UPLOADED',
  add constraint documents_mime_type_check check (
    mime_type in ('application/pdf', 'image/jpeg', 'image/png')
  ),
  add constraint documents_document_type_check check (
    document_type in (
      'purchase-receipt',
      'invoice',
      'warranty-card',
      'warranty-policy',
      'subscription-renewal-notice',
      'other'
    )
  ),
  add constraint documents_processing_status_check check (
    processing_status in (
      'UPLOADED',
      'PROCESSING',
      'EXTRACTED',
      'NEEDS_REVIEW',
      'CONFIRMED',
      'OCR_FAILED'
    )
  );

-- 3. Add ingestion / OCR metadata columns to public.documents.
alter table public.documents
  add column if not exists extraction_method text check (
    extraction_method is null
    or extraction_method in ('pdf-text', 'pdf-ocr', 'image-ocr', 'mixed')
  ),
  add column if not exists ocr_confidence numeric(5, 2) check (
    ocr_confidence is null or (ocr_confidence >= 0 and ocr_confidence <= 100)
  ),
  add column if not exists quality_warning text,
  add column if not exists processing_error text,
  add column if not exists processing_metadata jsonb not null default '{}'::jsonb check (
    jsonb_typeof(processing_metadata) = 'object'
  ),
  add column if not exists image_width integer check (
    image_width is null or image_width > 0
  ),
  add column if not exists image_height integer check (
    image_height is null or image_height > 0
  );

-- 4. Add extraction method & clarification metadata columns to public.evidence.
alter table public.evidence
  add column if not exists extraction_method text check (
    extraction_method is null
    or extraction_method in ('pdf-text', 'pdf-ocr', 'image-ocr', 'manual')
  ),
  add column if not exists is_ambiguous boolean not null default false,
  add column if not exists clarification_prompt text,
  add column if not exists clarification_options jsonb check (
    clarification_options is null or jsonb_typeof(clarification_options) = 'array'
  );

-- 5. Align private Storage bucket `xtrack-documents` to PDF, JPG, PNG (10 MB max).
update storage.buckets
set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png']
where id = 'xtrack-documents';
