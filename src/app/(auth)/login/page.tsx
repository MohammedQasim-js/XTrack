import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/auth/auth-shell";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <AuthShell
      title="Sign in to XTrack"
      description="Supabase Auth is not connected in this foundation build. This route is ready for the working sign-in form in the next step."
      footnote={
        <>
          New to XTrack?{" "}
          <Link
            href="/signup"
            className="font-medium text-xtrack-orange hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <PrimaryButton href="/overview" fullWidth>
          Preview the workspace
        </PrimaryButton>
        <SecondaryButton href="/" fullWidth>
          Back to home
        </SecondaryButton>
      </div>
    </AuthShell>
  );
}
