"use client";

import {
  ArrowRight,
  Eye,
  FileText,
  Search,
  TriangleAlert,
  Upload,
  UploadCloud,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState, type DragEvent } from "react";

import { IconButton, SecondaryButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  documentTypeIcons,
  getAssetIcon,
} from "@/components/workspace/asset-icons";
import {
  DocumentStatusBadge,
  EvidenceBadge,
} from "@/components/workspace/badges";
import {
  FilterSelect,
  SearchField,
  type FilterOption,
} from "@/components/workspace/controls";
import { WorkspacePanel } from "@/components/workspace/panel";
import {
  DEMO_TODAY,
  demoDocuments,
  documentStatusMeta,
  documentTypeMeta,
  getDemoAsset,
  getLinkedAssetName,
  type DemoDocument,
  type DocumentStatus,
  type DocumentType,
} from "@/lib/demo/data";
import { formatDate, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

const typeOptions: FilterOption[] = [
  { value: "all", label: "All document types" },
  ...(Object.keys(documentTypeMeta) as DocumentType[]).map((value) => ({
    value,
    label: documentTypeMeta[value],
  })),
];

const statusOptions: FilterOption[] = [
  { value: "all", label: "All statuses" },
  ...(Object.keys(documentStatusMeta) as DocumentStatus[]).map((value) => ({
    value,
    label: documentStatusMeta[value].label,
  })),
];

interface StagedFile {
  id: string;
  name: string;
  sizeLabel: string;
  error?: string;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function LinkedRecord({ document }: { document: DemoDocument }) {
  const asset = document.linkedAssetId
    ? getDemoAsset(document.linkedAssetId)
    : undefined;
  if (!asset) return <span className="text-ink-subtle">Not linked</span>;
  const Icon = getAssetIcon(asset);
  return (
    <span className="inline-flex items-center gap-2">
      <Icon aria-hidden="true" className="size-4 shrink-0 text-xtrack-orange" />
      <span className="truncate">{asset.name}</span>
    </span>
  );
}

export function DocumentsWorkspace() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string>(demoDocuments[0].id);
  const [dragging, setDragging] = useState(false);
  const [staged, setStaged] = useState<StagedFile[]>([]);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = demoDocuments.filter((document) => {
    const linkedName = getLinkedAssetName(document.linkedAssetId) ?? "";
    const matchesQuery =
      normalizedQuery.length === 0 ||
      [document.name, linkedName, documentTypeMeta[document.type]].some(
        (value) => value.toLowerCase().includes(normalizedQuery),
      );
    const matchesType =
      typeFilter === "all" || document.type === typeFilter;
    const matchesStatus =
      statusFilter === "all" || document.status === statusFilter;
    return matchesQuery && matchesType && matchesStatus;
  });

  const filtersActive =
    normalizedQuery.length > 0 || typeFilter !== "all" || statusFilter !== "all";

  const resetFilters = () => {
    setQuery("");
    setTypeFilter("all");
    setStatusFilter("all");
  };

  const selected =
    demoDocuments.find((document) => document.id === selectedId) ??
    demoDocuments[0];
  const SelectedIcon = documentTypeIcons[selected.type];
  const selectedLinkedName = getLinkedAssetName(selected.linkedAssetId);

  const stageFiles = (files: FileList | File[]) => {
    const entries: StagedFile[] = Array.from(files).map((file, index) => {
      const tooLarge = file.size > MAX_FILE_BYTES;
      return {
        id: `${Date.now()}-${index}-${file.name}`,
        name: file.name,
        sizeLabel: formatBytes(file.size),
        error: tooLarge ? "Larger than 10 MB. Not staged." : undefined,
      };
    });
    if (entries.length === 0) return;
    setStaged((previous) => [...previous, ...entries]);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length > 0) {
      stageFiles(event.dataTransfer.files);
    }
  };

  const removeStaged = (id: string) => {
    setStaged((previous) => previous.filter((file) => file.id !== id));
  };

  const acceptedCount = staged.filter((file) => !file.error).length;
  const failedCount = staged.length - acceptedCount;

  return (
    <>
      <section
        aria-labelledby="upload-title"
        className="xt-glass xt-glass-subtle mt-6 rounded-[1.5rem] p-4 sm:p-5"
      >
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "flex flex-col gap-5 rounded-2xl border border-dashed p-4 transition-colors duration-200 sm:p-5 lg:flex-row lg:items-center lg:justify-between",
            dragging
              ? "border-xtrack-orange/70 bg-xtrack-orange/[0.07]"
              : "border-line-strong bg-white/[0.02]",
          )}
        >
          <div className="flex items-start gap-4">
            <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl border border-xtrack-primary/40 bg-xtrack-primary/20 text-xtrack-orange">
              <UploadCloud aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 id="upload-title" className="xt-heading-3">
                Upload documents
              </h2>
              <p className="xt-caption mt-1 text-ink-muted">
                Drop files here, or choose files to stage. Receipts, warranty
                cards, invoices, renewal notices, and cancellation notices are
                welcome.
              </p>
              <p className="xt-caption mt-1 text-ink-subtle">
                PDF, PNG, JPG, or HEIC · up to 10 MB each
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2">
            <label
              htmlFor="document-upload"
              className="xt-button xt-button-secondary min-h-11 cursor-pointer px-5 text-sm"
            >
              <Upload aria-hidden="true" className="size-4" />
              <span>Choose files</span>
            </label>
            <input
              ref={inputRef}
              id="document-upload"
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.heic,.webp,application/pdf,image/*"
              className="sr-only"
              onChange={(event) => {
                if (event.target.files) stageFiles(event.target.files);
                event.target.value = "";
              }}
            />
            <p className="xt-caption max-w-[16rem] text-ink-subtle">
              Uploads are off in this preview. Staged files stay in this tab and
              nothing is saved.
            </p>
          </div>
        </div>

        {staged.length > 0 ? (
          <div className="mt-4" role="status" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="xt-caption text-ink-muted">
                <span className="font-semibold text-ink">
                  {staged.length} {staged.length === 1 ? "file" : "files"} staged
                </span>{" "}
                · {acceptedCount} ready · {failedCount} rejected. Not uploaded,
                not added to the list below.
              </p>
              <button
                type="button"
                onClick={() => setStaged([])}
                className="rounded-full border border-line bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
              >
                Clear staged files
              </button>
            </div>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {staged.map((file) => (
                <li
                  key={file.id}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border px-3 py-2.5",
                    file.error
                      ? "border-xtrack-orange/40 bg-xtrack-orange/[0.07]"
                      : "border-line bg-white/[0.03]",
                  )}
                >
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-deep-teal/40 text-ink">
                    {file.error ? (
                      <TriangleAlert
                        aria-hidden="true"
                        className="size-4 text-xtrack-orange"
                      />
                    ) : (
                      <FileText aria-hidden="true" className="size-4" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">
                      {file.name}
                    </span>
                    <span className="xt-caption block text-ink-subtle">
                      {file.sizeLabel}
                      {file.error ? ` · ${file.error}` : " · not uploaded"}
                    </span>
                  </span>
                  <StatusBadge
                    tone={file.error ? "danger" : "warning"}
                  >
                    {file.error ? "Rejected" : "Staged"}
                  </StatusBadge>
                  <IconButton
                    label={`Remove ${file.name} from staged files`}
                    icon={<X />}
                    size="sm"
                    variant="ghost"
                    onClick={() => removeStaged(file.id)}
                  />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <WorkspacePanel
          title="Documents"
          description="Sample documents from the demo data layer."
          icon={FileText}
          action={
            <StatusBadge tone="info">
              {filtered.length} of {demoDocuments.length}
            </StatusBadge>
          }
          bodyClassName="px-4 pb-4 sm:px-5 sm:pb-5"
        >
          <div className="space-y-3">
            <SearchField
              label="Search documents"
              placeholder="Search file name, type, or linked item…"
              value={query}
              onChange={setQuery}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <FilterSelect
                label="Document type"
                value={typeFilter}
                onChange={setTypeFilter}
                options={typeOptions}
              />
              <FilterSelect
                label="Processing status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={statusOptions}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p
                role="status"
                aria-live="polite"
                className="xt-caption text-ink-subtle"
              >
                Showing{" "}
                <span className="xt-tabular font-semibold text-ink">
                  {filtered.length}
                </span>{" "}
                of {demoDocuments.length} documents.
              </p>
              {filtersActive ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
                >
                  <X aria-hidden="true" className="size-3.5" />
                  Reset filters
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-4">
            {filtered.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No documents match these filters"
                description="Try a different search, or reset the filters to see every sample document."
                action={
                  <SecondaryButton onClick={resetFilters}>
                    Reset filters
                  </SecondaryButton>
                }
                className="border-0 bg-transparent bg-none shadow-none"
              />
            ) : (
              <ul className="space-y-2">
                {filtered.map((document) => {
                  const Icon = documentTypeIcons[document.type];
                  const isSelected = document.id === selected.id;
                  return (
                    <li key={document.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(document.id)}
                        aria-pressed={isSelected}
                        aria-label={`Preview ${document.name}`}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-2xl border px-3 py-3 text-left transition-colors duration-200",
                          isSelected
                            ? "border-xtrack-primary/60 bg-xtrack-primary/20"
                            : "border-line bg-white/[0.02] hover:bg-white/[0.05]",
                        )}
                      >
                        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-deep-teal/40 text-ink">
                          <Icon aria-hidden="true" className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                            <span className="truncate text-sm font-semibold text-ink">
                              {document.name}
                            </span>
                            <span className="xt-tabular shrink-0 text-xs text-ink-subtle">
                              {formatShortDate(document.addedAt)}
                            </span>
                          </span>
                          <span className="xt-caption mt-0.5 block truncate text-ink-muted">
                            {getLinkedAssetName(document.linkedAssetId) ?? (
                              <span className="text-ink-subtle">Not linked</span>
                            )}
                            {" · "}
                            {document.size}
                          </span>
                          <span className="mt-2 flex flex-wrap items-center gap-2">
                            <StatusBadge tone="neutral">
                              {documentTypeMeta[document.type]}
                            </StatusBadge>
                            <DocumentStatusBadge status={document.status} />
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </WorkspacePanel>

        <div className="min-w-0 xl:sticky xl:top-28 xl:self-start">
          <WorkspacePanel
            title="Document preview"
            description="Placeholder preview. No file is opened here."
            icon={Eye}
            action={<StatusBadge tone="neutral">Placeholder</StatusBadge>}
          >
            <div className="relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-dashed border-line-strong bg-xtrack-deep-teal/20 p-6 text-center">
              <div
                aria-hidden="true"
                className="xt-stage-grid absolute inset-0 opacity-60"
              />
              <span className="relative inline-flex size-14 items-center justify-center rounded-2xl border border-line bg-xtrack-midnight/60 text-xtrack-orange backdrop-blur-md">
                <SelectedIcon aria-hidden="true" className="size-6" />
              </span>
              <div className="relative">
                <p className="text-sm font-semibold text-ink">
                  Preview placeholder
                </p>
                <p className="xt-caption mx-auto mt-1 max-w-xs text-ink-muted">
                  The document image or PDF renders here when file storage is
                  connected. This preview does not open or read files.
                </p>
              </div>
              <span className="xt-meta absolute left-3 top-3 rounded-full border border-line bg-xtrack-midnight/50 px-2.5 py-1 text-[0.6rem] text-ink-subtle backdrop-blur">
                {selected.name.split(".").pop()?.toUpperCase() ?? "FILE"}
              </span>
            </div>

            <div className="mt-5">
              <div className="flex items-start gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
                  <SelectedIcon aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-ink">
                    {selected.name}
                  </h3>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    {documentTypeMeta[selected.type]} · {selected.size}
                  </p>
                </div>
              </div>

              <dl className="mt-4 divide-y divide-line border-y border-line">
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="xt-caption text-ink-subtle">Status</dt>
                  <dd>
                    <DocumentStatusBadge status={selected.status} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="xt-caption text-ink-subtle">Added</dt>
                  <dd className="xt-tabular text-sm font-medium text-ink">
                    {formatDate(selected.addedAt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="xt-caption text-ink-subtle">Linked record</dt>
                  <dd className="min-w-0 max-w-[60%] text-right text-sm font-medium text-ink">
                    <LinkedRecord document={selected} />
                  </dd>
                </div>
                {selectedLinkedName ? (
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="xt-caption text-ink-subtle">Evidence state</dt>
                    <dd>
                      {(() => {
                        const asset = selected.linkedAssetId
                          ? getDemoAsset(selected.linkedAssetId)
                          : undefined;
                        return asset ? (
                          <EvidenceBadge status={asset.evidenceStatus} />
                        ) : (
                          <span className="xt-caption text-ink-subtle">
                            Not linked
                          </span>
                        );
                      })()}
                    </dd>
                  </div>
                ) : null}
              </dl>

              {selected.note ? (
                <p
                  className={cn(
                    "mt-4 rounded-2xl border px-4 py-3 text-sm leading-relaxed",
                    selected.status === "failed"
                      ? "border-xtrack-orange/40 bg-xtrack-orange/[0.07] text-ink"
                      : "border-line bg-white/[0.03] text-ink-muted",
                  )}
                >
                  {selected.note}
                </p>
              ) : null}

              {selectedLinkedName ? (
                <Link
                  href="/vault"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-xtrack-orange"
                >
                  Open {selectedLinkedName} in My Vault
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              ) : null}

              <p className="xt-caption mt-4 text-ink-subtle">
                Sample document · added to the demo layer. The demo date is{" "}
                {formatDate(DEMO_TODAY)}.
              </p>
            </div>
          </WorkspacePanel>
        </div>
      </div>
    </>
  );
}
