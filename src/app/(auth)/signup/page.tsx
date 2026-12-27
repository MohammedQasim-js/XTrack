import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/auth/auth-shell";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Create account",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Create your XTrack account"
      description="Account creation is not connected in this foundation build. This route is ready for Supabase Auth and the profile step in the next phase."
      footnote={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-xtrack-orange hover:underline"
          >
            Sign in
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
