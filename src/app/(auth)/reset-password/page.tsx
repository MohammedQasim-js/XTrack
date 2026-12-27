import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Set new password",
};

async function ResetPasswordContent() {
  await connection();
  return <ResetPasswordForm configured={isSupabaseConfigured()} />;
}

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
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="xt-skeleton h-11 w-full rounded-xl" />
            <div className="xt-skeleton h-11 w-full rounded-xl" />
            <div className="xt-skeleton h-11 w-full rounded-full" />
          </div>
        }
      >
        <ResetPasswordContent />
      </Suspense>
    </AuthShell>
  );
}
