"use client";

import {
  Bell,
  Check,
  CircleAlert,
  Coins,
  Download,
  Globe,
  KeyRound,
  LoaderCircle,
  LogOut,
  Monitor,
  RotateCcw,
  Shield,
  Trash2,
  User,
  UserCog,
} from "lucide-react";
import { useActionState, useState } from "react";

import {
  changePasswordAction,
  signOutAction,
  updateProfileAction,
  type AuthFormState,
} from "@/app/actions/auth";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextField } from "@/components/ui/text-field";
import { FilterSelect, type FilterOption } from "@/components/workspace/controls";
import { WorkspacePanel } from "@/components/workspace/panel";
import type { AuthenticatedUserDTO } from "@/lib/supabase/auth";
import { formatCurrency, formatDate } from "@/lib/format";

const currencyOptions: FilterOption[] = [
  { value: "USD", label: "USD · US Dollar ($)" },
  { value: "EUR", label: "EUR · Euro (€)" },
  { value: "GBP", label: "GBP · British Pound (£)" },
  { value: "CAD", label: "CAD · Canadian Dollar (CA$)" },
  { value: "AUD", label: "AUD · Australian Dollar (A$)" },
  { value: "INR", label: "INR · Indian Rupee (₹)" },
];

const timezoneOptions: FilterOption[] = [
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "Europe/London", label: "Europe/London" },
  { value: "Europe/Berlin", label: "Europe/Berlin" },
  { value: "America/New_York", label: "America/New_York" },
  { value: "America/Chicago", label: "America/Chicago" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata" },
  { value: "Asia/Singapore", label: "Asia/Singapore" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo" },
  { value: "Australia/Sydney", label: "Australia/Sydney" },
];

const SECTION_LINKS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "currency", label: "Currency", icon: Coins },
  { id: "timezone", label: "Timezone", icon: Globe },
  { id: "preferences", label: "Preferences", icon: Bell },
  { id: "security", label: "Security", icon: Shield },
  { id: "account", label: "Account management", icon: UserCog },
] as const;

const INITIAL_AUTH_STATE: AuthFormState = { status: "idle" };

export function LiveSettingsWorkspace({ user }: { user: AuthenticatedUserDTO }) {
  const [fullName, setFullName] = useState(user.fullName);
  const [currency, setCurrency] = useState(user.currency);
  const [timezone, setTimezone] = useState(user.timezone);

  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileAction,
    INITIAL_AUTH_STATE,
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    changePasswordAction,
    INITIAL_AUTH_STATE,
  );

  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [localMessage, setLocalMessage] = useState<string | null>(null);

  const clearLocalUiState = () => {
    try {
      window.localStorage.removeItem("xtrack.sidebar.collapsed");
      window.sessionStorage.removeItem("xtrack.preview-view");
      window.sessionStorage.removeItem("xtrack.agent.pending-prompt");
    } catch {
      // storage may be blocked
    }
    setClearDialogOpen(false);
    setLocalMessage("Cleared browser-tab UI preferences.");
  };

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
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

      <div className="min-w-0 space-y-5">
        <form action={profileAction} className="space-y-5">
          <section id="profile" className="scroll-mt-28">
            <WorkspacePanel
              title="Profile"
              description="Synced with your Supabase profiles record."
              icon={User}
              action={
                <StatusBadge tone="success" dot>
                  Supabase profile
                </StatusBadge>
              }
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <span className="inline-flex size-16 shrink-0 items-center justify-center rounded-2xl border border-xtrack-orange/50 bg-gradient-to-br from-xtrack-primary/70 to-xtrack-deep-teal font-display text-xl font-bold text-white">
                  {user.initials}
                </span>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-ink">
                    {fullName.trim() || user.fullName}
                  </p>
                  <p className="xt-caption text-ink-muted">{user.email}</p>
                  <p className="xt-caption mt-1 text-ink-subtle">
                    Account created {formatDate(user.createdAt.slice(0, 10))}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Full name"
                  name="fullName"
                  required
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  error={profileState.fieldErrors?.fullName?.[0]}
                />
                <TextField
                  label="Email address"
                  value={user.email}
                  readOnly
                  disabled
                  hint="Managed by Supabase Auth."
                />
              </div>
            </WorkspacePanel>
          </section>

          <div className="grid gap-5 xl:grid-cols-2">
            <section id="currency" className="scroll-mt-28">
              <WorkspacePanel
                title="Currency"
                description="Saved to your profile for new vault items."
                icon={Coins}
                className="h-full"
              >
                <input type="hidden" name="currency" value={currency} />
                <FilterSelect
                  label="Preferred currency"
                  value={currency}
                  onChange={setCurrency}
                  options={currencyOptions}
                />
                <div className="mt-4 rounded-2xl border border-line bg-white/[0.03] p-4">
                  <p className="xt-meta text-[0.6rem] text-ink-subtle">
                    Format preview
                  </p>
                  <p className="xt-tabular mt-1.5 font-display text-xl font-bold text-ink">
                    {formatCurrency(249, currency)}
                  </p>
                </div>
              </WorkspacePanel>
            </section>

            <section id="timezone" className="scroll-mt-28">
              <WorkspacePanel
                title="Timezone"
                description="Saved to your profile for reminder scheduling."
                icon={Globe}
                className="h-full"
              >
                <input type="hidden" name="timezone" value={timezone} />
                <FilterSelect
                  label="Preferred timezone"
                  value={timezone}
                  onChange={setTimezone}
                  options={timezoneOptions}
                />
                <p className="xt-caption mt-4 text-ink-muted">
                  Current selection: <span className="text-ink">{timezone}</span>
                </p>
              </WorkspacePanel>
            </section>
          </div>

          <div className="xt-glass flex flex-col gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div role="status" aria-live="polite" className="xt-caption">
              {profileState.message ? (
                <span className="inline-flex items-center gap-2 text-ink">
                  {profileState.status === "success" ? (
                    <Check
                      aria-hidden="true"
                      className="size-4 shrink-0 text-xtrack-orange"
                    />
                  ) : (
                    <CircleAlert
                      aria-hidden="true"
                      className="size-4 shrink-0 text-xtrack-orange"
                    />
                  )}
                  {profileState.message}
                </span>
              ) : (
                <span className="text-ink-muted">
                  Save profile, currency, and timezone to Supabase.
                </span>
              )}
            </div>
            <PrimaryButton
              type="submit"
              size="sm"
              disabled={profilePending}
              icon={
                profilePending ? (
                  <LoaderCircle className="animate-spin" />
                ) : undefined
              }
            >
              {profilePending ? "Saving…" : "Save profile"}
            </PrimaryButton>
          </div>
        </form>

        <section id="preferences" className="scroll-mt-28">
          <WorkspacePanel
            title="Preferences"
            description="Human-in-the-loop safeguards and reminder configuration."
            icon={Bell}
          >
            <div className="divide-y divide-line">
              <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0">
                <div>
                  <p className="text-sm font-medium text-ink">
                    Manual confirmation before export
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    Always enabled. XTrack never sends warranty claims or
                    cancellations without your explicit action.
                  </p>
                </div>
                <StatusBadge tone="success" dot>
                  Always on
                </StatusBadge>
              </div>
              <div className="flex items-start justify-between gap-4 pt-3.5">
                <div>
                  <p className="text-sm font-medium text-ink">
                    Email reminder delivery
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    `reminder_events` is provisioned in PostgreSQL. Notification
                    delivery workers are not connected yet.
                  </p>
                </div>
                <StatusBadge tone="neutral">Not connected</StatusBadge>
              </div>
            </div>
          </WorkspacePanel>
        </section>

        <section id="security" className="scroll-mt-28">
          <WorkspacePanel
            title="Security"
            description="Password updates and active session controls."
            icon={Shield}
            action={
              <StatusBadge tone="success" dot>
                Authenticated
              </StatusBadge>
            }
          >
            <form action={passwordAction} className="space-y-4">
              {passwordState.message ? (
                <div
                  role={passwordState.status === "success" ? "status" : "alert"}
                  className="flex items-start gap-2 rounded-2xl border border-xtrack-orange/40 bg-xtrack-orange/10 px-4 py-3 text-sm text-ink"
                >
                  {passwordState.status === "success" ? (
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                    />
                  ) : (
                    <CircleAlert
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                    />
                  )}
                  <span>{passwordState.message}</span>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="New password"
                  name="password"
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  required
                  placeholder="At least 8 characters"
                  error={passwordState.fieldErrors?.password?.[0]}
                />
                <TextField
                  label="Confirm new password"
                  name="confirmPassword"
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  required
                  placeholder="Re-enter new password"
                  error={passwordState.fieldErrors?.confirmPassword?.[0]}
                />
              </div>
              <SecondaryButton
                type="submit"
                size="sm"
                icon={
                  passwordPending ? (
                    <LoaderCircle className="animate-spin" />
                  ) : (
                    <KeyRound />
                  )
                }
                disabled={passwordPending}
              >
                {passwordPending ? "Updating…" : "Update password"}
              </SecondaryButton>
            </form>

            <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-ink-subtle">
                  <Monitor aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-medium text-ink">Active session</p>
                  <p className="xt-caption text-ink-muted">
                    Verified Supabase Auth cookie session ({user.email})
                  </p>
                </div>
              </div>
              <form action={signOutAction}>
                <SecondaryButton type="submit" size="sm" icon={<LogOut />}>
                  Sign out
                </SecondaryButton>
              </form>
            </div>
          </WorkspacePanel>
        </section>

        <section id="account" className="scroll-mt-28">
          <WorkspacePanel
            title="Account management"
            description="Export your tenant-isolated records or manage local preferences."
            icon={UserCog}
          >
            {localMessage ? (
              <p
                role="status"
                className="mb-4 rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-xs text-ink-muted"
              >
                {localMessage}
              </p>
            ) : null}

            <ul className="divide-y divide-line">
              <li className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-ink">
                    Export account data
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    Downloads a JSON snapshot of all records scoped to your user
                    ID under RLS.
                  </p>
                </div>
                <SecondaryButton
                  size="sm"
                  href="/api/account/export"
                  icon={<Download />}
                >
                  Download JSON
                </SecondaryButton>
              </li>

              <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-ink">
                    Clear local UI preferences
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    Clears sidebar collapse state, view mode, and any staged AI
                    Agent prompt stored in this browser.
                  </p>
                </div>
                <SecondaryButton
                  size="sm"
                  icon={<RotateCcw />}
                  onClick={() => setClearDialogOpen(true)}
                >
                  Clear local state
                </SecondaryButton>
              </li>

              <li className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-xtrack-orange">
                    Delete account
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    Permanent Auth user deletion requires a server-side admin
                    endpoint (service role key). Not exposed in browser code.
                  </p>
                </div>
                <SecondaryButton
                  size="sm"
                  icon={<Trash2 />}
                  onClick={() => setDeleteDialogOpen(true)}
                  className="border-xtrack-orange/40 text-xtrack-orange"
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
        onConfirm={clearLocalUiState}
        title="Clear local UI preferences?"
        description="This clears sidebar collapse state, view mode, and any staged prompt in this browser. Your Supabase records are unaffected."
        confirmLabel="Clear local state"
        cancelLabel="Cancel"
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={() => setDeleteDialogOpen(false)}
        title="Account deletion requires admin endpoint"
        description="For security, XTrack never exposes the Supabase service-role key in browser code. Connect a dedicated server-side deletion endpoint or remove the user from your Supabase Auth dashboard."
        confirmLabel="Understood"
        cancelLabel="Close"
        tone="danger"
      />
    </div>
  );
}
