import type { Metadata } from "next";
import Link from "next/link";

import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Set new password",
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      description="Enter a new password for your XTrack account."
      footnote={
        <Link
          href="/login"
          className="font-medium text-xtrack-orange hover:underline"
        >
          Back to sign in
        </Link>
      }
    >
      <ResetPasswordForm configured={isSupabaseConfigured()} />
    </AuthShell>
  );
}
