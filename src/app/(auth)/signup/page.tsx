import type { Metadata } from "next";
import Link from "next/link";

import { SignupForm } from "@/components/auth/auth-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Create account",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Create your XTrack account"
      description="Start your private ownership vault protected by Row Level Security and private document storage."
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
      <SignupForm configured={isSupabaseConfigured()} />
    </AuthShell>
  );
}
