"use client";

import {
  Bell,
  Check,
  Coins,
  Globe,
  Info,
  KeyRound,
  Monitor,
  RotateCcw,
  Shield,
  Trash2,
  User,
  UserCog,
} from "lucide-react";
import { useState } from "react";

import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextField } from "@/components/ui/text-field";
import {
  FilterSelect,
  Toggle,
  type FilterOption,
} from "@/components/workspace/controls";
import { WorkspacePanel } from "@/components/workspace/panel";
import {
  DEMO_TODAY,
  demoPreferences,
  demoUser,
} from "@/lib/demo/data";
import { formatCurrency, formatLongDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const currencyOptions: FilterOption[] = [
  { value: "USD", label: "USD · US Dollar ($)" },
  { value: "EUR", label: "EUR · Euro (€)" },
  { value: "GBP", label: "GBP · British Pound (£)" },
  { value: "CAD", label: "CAD · Canadian Dollar (CA$)" },
  { value: "AUD", label: "AUD · Australian Dollar (A$)" },
  { value: "INR", label: "INR · Indian Rupee (₹)" },
];

const timezoneOptions: FilterOption[] = [
  { value: "Europe/London", label: "Europe/London (UTC+0)" },
  { value: "Europe/Berlin", label: "Europe/Berlin (UTC+1)" },
  { value: "America/New_York", label: "America/New_York (UTC-5)" },
  { value: "America/Chicago", label: "America/Chicago (UTC-6)" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (UTC-8)" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (UTC+5:30)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (UTC+8)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (UTC+9)" },
  { value: "Australia/Sydney", label: "Australia/Sydney (UTC+11)" },
];

const warrantyLeadOptions: FilterOption[] = [
  { value: "7", label: "7 days before" },
  { value: "14", label: "14 days before" },
  { value: "30", label: "30 days before" },
  { value: "60", label: "60 days before" },
];

const renewalLeadOptions: FilterOption[] = [
  { value: "3", label: "3 days before" },
  { value: "7", label: "7 days before" },
  { value: "14", label: "14 days before" },
  { value: "30", label: "30 days before" },
];

interface SettingsState {
  displayName: string;
  currency: string;
  timezone: string;
  warrantyLead: string;
  renewalLead: string;
  weeklyDigest: boolean;
  draftReminders: boolean;
}

const INITIAL_SETTINGS: SettingsState = {
  displayName: demoUser.name,
  currency: demoUser.currency,
  timezone: demoUser.timezone,
  warrantyLead: "30",
  renewalLead: "14",
  weeklyDigest: true,
  draftReminders: true,
};

const SECTION_LINKS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "currency", label: "Currency", icon: Coins },
  { id: "timezone", label: "Timezone", icon: Globe },
  { id: "preferences", label: "Preferences", icon: Bell },
  { id: "security", label: "Security", icon: Shield },
  { id: "account", label: "Account management", icon: UserCog },
] as const;

export function SettingsWorkspace() {
  const [saved, setSaved] = useState<SettingsState>(INITIAL_SETTINGS);
  const [draft, setDraft] = useState<SettingsState>(INITIAL_SETTINGS);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const isDirty =
    draft.displayName !== saved.displayName ||
    draft.currency !== saved.currency ||
    draft.timezone !== saved.timezone ||
    draft.warrantyLead !== saved.warrantyLead ||
    draft.renewalLead !== saved.renewalLead ||
    draft.weeklyDigest !== saved.weeklyDigest ||
    draft.draftReminders !== saved.draftReminders;

  const update = <K extends keyof SettingsState>(
    key: K,
    value: SettingsState[K],
  ) => {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setStatusMessage(null);
  };

  const applyPreview = () => {
    setSaved(draft);
    setStatusMessage(
      "Applied locally in this browser tab only. Nothing was saved to a server.",
    );
  };

  const discardChanges = () => {
    setDraft(saved);
    setStatusMessage(null);
  };

  const clearLocalPreviewData = () => {
    try {
      window.localStorage.removeItem("xtrack.sidebar.collapsed");
      window.sessionStorage.removeItem("xtrack.preview-view");
      window.sessionStorage.removeItem("xtrack.agent.pending-prompt");
    } catch {
      // storage may be blocked in private browsing
    }
    setSaved(INITIAL_SETTINGS);
    setDraft(INITIAL_SETTINGS);
    setClearDialogOpen(false);
    setStatusMessage(
      "Cleared local preview preferences and reset settings to demo defaults.",
    );
  };

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
      {/* Section jump navigation */}
      <nav
        aria-label="Settings sections"
        className="lg:sticky lg:top-28 lg:self-start"
      >
        <div className="xt-glass xt-glass-subtle rounded-[1.5rem] p-2.5">
          <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {SECTION_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id} className="shrink-0">
                  <a
                    href={`#${item.id}`}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-muted transition-colors hover:bg-white/[0.06] hover:text-ink"
                  >
                    <Icon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-xtrack-orange"
                    />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Settings panels */}
      <div className="min-w-0 space-y-5">
        {/* Local-only notice */}
        <div className="xt-glass xt-glass-subtle flex items-start gap-3 rounded-2xl px-4 py-3.5">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
          />
          <p className="xt-caption text-ink-muted">
            <span className="font-semibold text-ink">
              Preview-only settings.
            </span>{" "}
            Editing these fields updates state inside this browser tab only.
            Profile persistence, authentication, and exports require connecting
            the backend service.
          </p>
        </div>

        {/* Profile */}
        <section id="profile" className="scroll-mt-28">
          <WorkspacePanel
            title="Profile"
            description="Sample workspace identity shown in the sidebar."
            icon={User}
            action={<StatusBadge tone="neutral">Demo profile</StatusBadge>}
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <span className="inline-flex size-16 shrink-0 items-center justify-center rounded-2xl border border-xtrack-orange/50 bg-gradient-to-br from-xtrack-primary/70 to-xtrack-deep-teal font-display text-xl font-bold text-white">
                {demoUser.initials}
              </span>
              <div className="min-w-0">
                <p className="text-base font-semibold text-ink">
                  {draft.displayName.trim() || demoUser.name}
                </p>
                <p className="xt-caption text-ink-muted">{demoUser.email}</p>
                <p className="xt-caption mt-1 text-ink-subtle">
                  {demoUser.plan} · Sample start date {demoUser.memberSince}
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <TextField
                label="Display name"
                value={draft.displayName}
                onChange={(event) => update("displayName", event.target.value)}
                hint="Preview only — does not update the sidebar or any account."
              />
              <TextField
                label="Email address"
                value={demoUser.email}
                readOnly
                disabled
                hint="Email changes require connected authentication."
              />
            </div>
          </WorkspacePanel>
        </section>

        {/* Currency & Timezone */}
        <div className="grid gap-5 xl:grid-cols-2">
          <section id="currency" className="scroll-mt-28">
            <WorkspacePanel
              title="Currency"
              description="Default formatting currency for new records."
              icon={Coins}
              className="h-full"
            >
              <FilterSelect
                label="Preferred currency"
                value={draft.currency}
                onChange={(value) => update("currency", value)}
                options={currencyOptions}
              />
              <div className="mt-4 rounded-2xl border border-line bg-white/[0.03] p-4">
                <p className="xt-meta text-[0.6rem] text-ink-subtle">
                  Format preview
                </p>
                <p className="xt-tabular mt-1.5 font-display text-xl font-bold text-ink">
                  {formatCurrency(249, draft.currency)}
                </p>
                <p className="xt-caption mt-1 text-ink-muted">
                  Changing this preview setting does not convert amounts inside
                  the demo vault.
                </p>
              </div>
            </WorkspacePanel>
          </section>

          <section id="timezone" className="scroll-mt-28">
            <WorkspacePanel
              title="Timezone"
              description="Used to anchor reminder cutoffs and digest delivery."
              icon={Globe}
              className="h-full"
            >
              <FilterSelect
                label="Preferred timezone"
                value={draft.timezone}
                onChange={(value) => update("timezone", value)}
                options={timezoneOptions}
              />
              <div className="mt-4 rounded-2xl border border-line bg-white/[0.03] p-4">
                <p className="xt-meta text-[0.6rem] text-ink-subtle">
                  Reference calendar date
                </p>
                <p className="xt-tabular mt-1.5 text-sm font-semibold text-ink">
                  {formatLongDate(DEMO_TODAY)}
                </p>
                <p className="xt-caption mt-1 text-ink-muted">
                  Demo timeline dates are formatted in UTC so countdowns stay
                  consistent across browsers.
                </p>
              </div>
            </WorkspacePanel>
          </section>
        </div>

        {/* Preferences */}
        <section id="preferences" className="scroll-mt-28">
          <WorkspacePanel
            title="Preferences"
            description="Reminder lead times and human-in-the-loop defaults."
            icon={Bell}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FilterSelect
                label={demoPreferences[0].label}
                value={draft.warrantyLead}
                onChange={(value) => update("warrantyLead", value)}
                options={warrantyLeadOptions}
              />
              <FilterSelect
                label={demoPreferences[1].label}
                value={draft.renewalLead}
                onChange={(value) => update("renewalLead", value)}
                options={renewalLeadOptions}
              />
            </div>

            <div className="mt-6 divide-y divide-line border-t border-line">
              <div className="flex items-start justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">
                    {demoPreferences[2].label}
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    {demoPreferences[2].description} Schedule: Monday, 08:00.
                  </p>
                </div>
                <Toggle
                  label={demoPreferences[2].label}
                  checked={draft.weeklyDigest}
                  onChange={(checked) => update("weeklyDigest", checked)}
                />
              </div>

              <div className="flex items-start justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">
                    {demoPreferences[3].label}
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    {demoPreferences[3].description}
                  </p>
                </div>
                <Toggle
                  label={demoPreferences[3].label}
                  checked={draft.draftReminders}
                  onChange={(checked) => update("draftReminders", checked)}
                />
              </div>

              <div className="flex items-start justify-between gap-4 pt-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">
                    Manual confirmation before export
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    Always on by design. XTrack prepares drafts and never sends
                    claims or cancellations on your behalf.
                  </p>
                </div>
                <StatusBadge tone="success" dot>
                  Always on
                </StatusBadge>
              </div>
            </div>
          </WorkspacePanel>
        </section>

        {/* Save bar for local preview edits */}
        <div
          className={cn(
            "xt-glass flex flex-col gap-3 rounded-2xl px-4 py-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between",
            isDirty && "border-xtrack-orange/45 bg-xtrack-orange/[0.06]",
          )}
        >
          <p
            role="status"
            aria-live="polite"
            className="xt-caption text-ink-muted"
          >
            {statusMessage ? (
              <span className="inline-flex items-center gap-2 text-ink">
                <Check
                  aria-hidden="true"
                  className="size-4 shrink-0 text-xtrack-orange"
                />
                {statusMessage}
              </span>
            ) : isDirty ? (
              <span className="font-medium text-xtrack-orange">
                Unsaved preview changes in this tab.
              </span>
            ) : (
              "No unsaved preview changes."
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton
              size="sm"
              disabled={!isDirty}
              onClick={discardChanges}
            >
              Discard
            </SecondaryButton>
            <PrimaryButton
              size="sm"
              disabled={!isDirty}
              onClick={applyPreview}
            >
              Apply in preview
            </PrimaryButton>
          </div>
        </div>

        {/* Security */}
        <section id="security" className="scroll-mt-28">
          <WorkspacePanel
            title="Security"
            description="Authentication and session controls."
            icon={Shield}
            action={<StatusBadge tone="neutral">Auth not connected</StatusBadge>}
          >
            <ul className="divide-y divide-line">
              <li className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">Password</p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    Managed through Supabase Auth once connected.
                  </p>
                </div>
                <SecondaryButton size="sm" icon={<KeyRound />} disabled>
                  Change password
                </SecondaryButton>
              </li>

              <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">
                    Two-factor authentication
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    Add an authenticator app once sign-in is live.
                  </p>
                </div>
                <StatusBadge tone="neutral">Not configured</StatusBadge>
              </li>

              <li className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-ink-subtle">
                    <Monitor aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">
                      Active session
                    </p>
                    <p className="xt-caption mt-0.5 text-ink-muted">
                      Current browser tab · Interface preview (no account token)
                    </p>
                  </div>
                </div>
                <StatusBadge tone="info" dot>
                  This tab
                </StatusBadge>
              </li>
            </ul>
          </WorkspacePanel>
        </section>

        {/* Account management */}
        <section id="account" className="scroll-mt-28">
          <WorkspacePanel
            title="Account management"
            description="Data export, local preview reset, and account deletion."
            icon={UserCog}
          >
            <ul className="divide-y divide-line">
              <li className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">
                    Export workspace data
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    Download your records and linked documents once storage is
                    connected.
                  </p>
                </div>
                <SecondaryButton size="sm" disabled>
                  Request export
                </SecondaryButton>
              </li>

              <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">
                    Clear local preview state
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    Resets the collapsed sidebar state, preview mode, staged
                    agent prompt, and edits on this page.
                  </p>
                </div>
                <SecondaryButton
                  size="sm"
                  icon={<RotateCcw />}
                  onClick={() => setClearDialogOpen(true)}
                >
                  Clear preview state
                </SecondaryButton>
              </li>

              <li className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-xtrack-orange">
                    Delete account
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    Unavailable while running on demo data. No real account
                    exists to delete.
                  </p>
                </div>
                <SecondaryButton
                  size="sm"
                  icon={<Trash2 />}
                  onClick={() => setDeleteDialogOpen(true)}
                  className="border-xtrack-orange/40 text-xtrack-orange hover:border-xtrack-orange/65 hover:bg-xtrack-orange/10"
                >
                  Delete account
                </SecondaryButton>
              </li>
            </ul>
          </WorkspacePanel>
        </section>
      </div>

      <ConfirmDialog
        open={clearDialogOpen}
        onOpenChange={setClearDialogOpen}
        onConfirm={clearLocalPreviewData}
        title="Clear local preview state?"
        description="This clears sidebar collapse state, preview mode, any staged AI Agent prompt, and unsaved edits in this browser tab. Sample demo records are unaffected."
        confirmLabel="Clear local state"
        cancelLabel="Cancel"
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={() => setDeleteDialogOpen(false)}
        title="Account deletion unavailable in preview"
        description="No user account or database record exists in this interface preview. Connect Supabase Auth and backend storage to enable account deletion."
        confirmLabel="Understood"
        cancelLabel="Close"
        tone="danger"
      />
    </div>
  );
}
