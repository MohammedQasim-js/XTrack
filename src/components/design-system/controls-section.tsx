"use client";

import {
  Archive,
  FilePenLine,
  FileText,
  Plus,
  ScanLine,
  Search,
  X,
} from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  GlassDropdown,
  type GlassDropdownItem,
} from "@/components/ui/glass-dropdown";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextField } from "@/components/ui/text-field";

import {
  ShowcaseLabel,
  ShowcaseSection,
} from "./showcase-section";

const badgeExamples = [
  { label: "Draft", tone: "neutral" },
  { label: "Human approval", tone: "info" },
  { label: "Verified", tone: "success" },
  { label: "Needs review", tone: "warning" },
  { label: "Missing evidence", tone: "danger" },
] as const;

export function ControlsSection() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [previewEvent, setPreviewEvent] = useState(
    "Preview events from these controls appear here.",
  );

  const menuItems: GlassDropdownItem[] = [
    {
      label: "Find evidence",
      description: "Search linked source passages",
      icon: ScanLine,
      onSelect: () =>
        setPreviewEvent("Menu preview: Find evidence selected."),
    },
    {
      label: "Prepare claim draft",
      description: "Use confirmed facts only",
      icon: FilePenLine,
      onSelect: () =>
        setPreviewEvent("Menu preview: Prepare claim draft selected."),
    },
    {
      label: "Archive item",
      description: "Keep the audit trail intact",
      icon: Archive,
      tone: "danger",
      onSelect: () =>
        setPreviewEvent("Menu preview: Archive item selected."),
    },
  ];

  return (
    <ShowcaseSection
      id="controls"
      eyebrow="Components"
      title="Controls that stay clear on glass"
      description="Buttons, badges, inputs, menus, and dialogs share one focus style, one radius family, and one accessibility rule: every control has a visible label."
    >
      <div className="grid gap-5 lg:grid-cols-2">
        <GlassCard variant="subtle" padding="md">
          <ShowcaseLabel>Buttons</ShowcaseLabel>
          <div className="flex flex-wrap items-center gap-3">
            <PrimaryButton
              icon={<Plus />}
              onClick={() =>
                setPreviewEvent("Button preview: primary action selected.")
              }
            >
              Primary action
            </PrimaryButton>
            <SecondaryButton
              icon={<Search />}
              onClick={() =>
                setPreviewEvent("Button preview: secondary action selected.")
              }
            >
              Secondary action
            </SecondaryButton>
            <PrimaryButton disabled>Disabled</PrimaryButton>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <IconButton
              label="Search examples"
              icon={<Search />}
              onClick={() =>
                setPreviewEvent("Button preview: search icon selected.")
              }
            />
            <IconButton
              label="Close example"
              icon={<X />}
              variant="ghost"
              onClick={() =>
                setPreviewEvent("Button preview: close icon selected.")
              }
            />
            <IconButton
              label="Add example"
              icon={<Plus />}
              variant="primary"
              onClick={() =>
                setPreviewEvent("Button preview: add icon selected.")
              }
            />
          </div>

          <p className="xt-caption mt-4 text-ink-subtle">
            Orange carries the main action. Glass buttons support secondary
            choices. Icon buttons always keep an accessible label.
          </p>
        </GlassCard>

        <GlassCard variant="subtle" padding="md">
          <ShowcaseLabel>Badges</ShowcaseLabel>
          <div className="flex flex-wrap gap-2">
            {badgeExamples.map((badge) => (
              <StatusBadge key={badge.label} tone={badge.tone} dot>
                {badge.label}
              </StatusBadge>
            ))}
          </div>
          <p className="xt-caption mt-4 text-ink-subtle">
            Status always includes text. Tone adds emphasis, but meaning never
            depends on colour alone.
          </p>
        </GlassCard>

        <GlassCard variant="subtle" padding="md">
          <ShowcaseLabel>Input fields</ShowcaseLabel>
          <div className="grid gap-5">
            <TextField
              label="Product name"
              placeholder="e.g. Wireless headphones"
              hint="Use the name printed on the receipt."
              leadingIcon={<FileText />}
            />
            <TextField
              label="Warranty end date"
              placeholder="DD/MM/YYYY"
              defaultValue="03/04/2026"
              error="This date is ambiguous. Choose a day, month, and year."
            />
          </div>
        </GlassCard>

        <GlassCard variant="subtle" padding="md">
          <ShowcaseLabel>Dropdown and confirmation</ShowcaseLabel>
          <div className="flex flex-wrap items-center gap-3">
            <GlassDropdown
              triggerLabel="Document actions"
              triggerIcon={<FileText />}
              label="Menu preview"
              items={menuItems}
            />
            <SecondaryButton onClick={() => setDialogOpen(true)}>
              Open confirmation dialog
            </SecondaryButton>
          </div>
          <p
            aria-live="polite"
            className="xt-caption mt-4 text-ink-muted"
          >
            {previewEvent}
          </p>
          <p className="xt-caption mt-2 text-ink-subtle">
            Both layers use glass, focus handling, and a clear escape path. The
            dialog animates with Motion.
          </p>
        </GlassCard>
      </div>

      <ConfirmDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onConfirm={() => {
          setDialogOpen(false);
          setPreviewEvent("Dialog preview: confirmation accepted.");
        }}
        title="Prepare this claim draft?"
        description="XTrack will use only confirmed facts. You can review and edit the draft before export. Nothing is sent to a provider."
        confirmLabel="Prepare draft"
        cancelLabel="Not now"
      >
        <div className="rounded-2xl border border-line bg-xtrack-midnight/35 px-4 py-3">
          <p className="xt-caption font-medium text-ink">
            Draft preview state
          </p>
          <p className="xt-caption mt-1 text-ink-muted">
            After confirmation, the draft stays in Pending review until you
            approve it for export.
          </p>
        </div>
      </ConfirmDialog>
    </ShowcaseSection>
  );
}
