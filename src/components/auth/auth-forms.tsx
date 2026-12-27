"use client";

import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  Lock,
  Mail,
  User,
} from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";

import {
  forgotPasswordAction,
  resetPasswordAction,
  signInAction,
  signUpAction,
  type AuthFormState,
} from "@/app/actions/auth";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

const INITIAL_STATE: AuthFormState = { status: "idle" };

function FormAlert({ state }: { state: AuthFormState }) {
  if (!state.message) return null;
  const isSuccess = state.status === "success";
  return (
    <div
      role={isSuccess ? "status" : "alert"}
      className={
        isSuccess
          ? "flex items-start gap-2.5 rounded-2xl border border-xtrack-primary/55 bg-xtrack-primary/18 px-4 py-3 text-sm text-ink"
          : "flex items-start gap-2.5 rounded-2xl border border-xtrack-orange/45 bg-xtrack-orange/12 px-4 py-3 text-sm text-ink"
      }
    >
      {isSuccess ? (
        <CheckCircle2
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
        />
      ) : (
        <CircleAlert
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
        />
      )}
      <span>{state.message}</span>
    </div>
  );
}

function NoticeBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mb-5 flex items-start gap-2.5 rounded-2xl border border-xtrack-orange/45 bg-xtrack-orange/12 px-4 py-3 text-sm text-ink"
    >
      <CircleAlert
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
      />
      <span>{message}</span>
    </div>
  );
}

export function LoginForm({
  nextPath,
  reason,
  configured,
}: {
  nextPath: string;
  reason?: string;
  configured: boolean;
}) {
  const [state, action, pending] = useActionState(signInAction, INITIAL_STATE);

  const reasonBanner =
    !configured || reason === "unconfigured"
      ? "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment before signing in."
      : reason === "session-expired"
        ? "Your session expired. Sign in again to continue to your workspace."
        : reason === "auth-link-invalid"
          ? "That verification or recovery link is invalid or has expired. Request a new one."
          : null;

  return (
    <form action={action} className="space-y-4">
      {reasonBanner ? <NoticeBanner message={reasonBanner} /> : null}
      <FormAlert state={state} />

      <input type="hidden" name="next" value={nextPath} />

      <TextField
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="you@example.com"
        leadingIcon={<Mail />}
        error={state.fieldErrors?.email?.[0]}
        disabled={pending || !configured}
      />

      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        placeholder="Enter your password"
        leadingIcon={<Lock />}
        error={state.fieldErrors?.password?.[0]}
        disabled={pending || !configured}
      />

      <div className="flex justify-end">
        <Link
          href="/forgot-password"
          className="xt-caption font-medium text-xtrack-orange hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <PrimaryButton
        type="submit"
        fullWidth
        disabled={pending || !configured}
        icon={
          pending ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <ArrowRight />
          )
        }
        iconPosition="right"
      >
        {pending ? "Signing in…" : "Sign in"}
      </PrimaryButton>
    </form>
  );
}

export function SignupForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(signUpAction, INITIAL_STATE);

  return (
    <form action={action} className="space-y-4">
      {!configured ? (
        <NoticeBanner message="Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment before creating an account." />
      ) : null}
      <FormAlert state={state} />

      <TextField
        label="Full name"
        name="fullName"
        type="text"
        autoComplete="name"
        required
        placeholder="Alex Rivera"
        leadingIcon={<User />}
        error={state.fieldErrors?.fullName?.[0]}
        disabled={pending || !configured}
      />

      <TextField
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="you@example.com"
        leadingIcon={<Mail />}
        error={state.fieldErrors?.email?.[0]}
        disabled={pending || !configured}
      />

      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        placeholder="At least 8 characters"
        leadingIcon={<Lock />}
        error={state.fieldErrors?.password?.[0]}
        disabled={pending || !configured}
      />

      <TextField
        label="Confirm password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        placeholder="Re-enter your password"
        leadingIcon={<Lock />}
        error={state.fieldErrors?.confirmPassword?.[0]}
        disabled={pending || !configured}
      />

      <PrimaryButton
        type="submit"
        fullWidth
        disabled={pending || !configured}
        icon={
          pending ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <ArrowRight />
          )
        }
        iconPosition="right"
      >
        {pending ? "Creating account…" : "Create account"}
      </PrimaryButton>
    </form>
  );
}

export function ForgotPasswordForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(
    forgotPasswordAction,
    INITIAL_STATE,
  );

  return (
    <form action={action} className="space-y-4">
      {!configured ? (
        <NoticeBanner message="Supabase is not configured yet. Configure environment variables and email delivery to enable password recovery." />
      ) : null}
      <FormAlert state={state} />

      <TextField
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="you@example.com"
        leadingIcon={<Mail />}
        error={state.fieldErrors?.email?.[0]}
        disabled={pending || !configured}
      />

      <PrimaryButton
        type="submit"
        fullWidth
        disabled={pending || !configured}
        icon={pending ? <LoaderCircle className="animate-spin" /> : undefined}
      >
        {pending ? "Sending link…" : "Send recovery link"}
      </PrimaryButton>
    </form>
  );
}

export function ResetPasswordForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(
    resetPasswordAction,
    INITIAL_STATE,
  );

  return (
    <form action={action} className="space-y-4">
      {!configured ? (
        <NoticeBanner message="Supabase is not configured yet." />
      ) : null}
      <FormAlert state={state} />

      <TextField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        placeholder="At least 8 characters"
        leadingIcon={<Lock />}
        error={state.fieldErrors?.password?.[0]}
        disabled={pending || !configured || state.status === "success"}
      />

      <TextField
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        placeholder="Re-enter your new password"
        leadingIcon={<Lock />}
        error={state.fieldErrors?.confirmPassword?.[0]}
        disabled={pending || !configured || state.status === "success"}
      />

      {state.status === "success" ? (
        <SecondaryButton href="/overview" fullWidth>
          Continue to workspace
        </SecondaryButton>
      ) : (
        <PrimaryButton
          type="submit"
          fullWidth
          disabled={pending || !configured}
          icon={pending ? <LoaderCircle className="animate-spin" /> : undefined}
        >
          {pending ? "Updating password…" : "Update password"}
        </PrimaryButton>
      )}
    </form>
  );
}
