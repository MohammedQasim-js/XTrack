import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { ForgotPasswordForm } from "@/components/auth/auth-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Reset password",
};

async function ForgotPasswordContent() {
  await connection();
  return <ForgotPasswordForm configured={isSupabaseConfigured()} />;
}

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      description="Enter your account email and we will send a recovery link if an account exists."
      footnote={
        <>
          Remembered it?{" "}
          <Link
            href="/login"
            className="font-medium text-xtrack-orange hover:underline"
          >
            Back to sign in
          </Link>
        </>
      }
    >
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="xt-skeleton h-11 w-full rounded-xl" />
            <div className="xt-skeleton h-11 w-full rounded-full" />
          </div>
        }
      >
        <ForgotPasswordContent />
      </Suspense>
    </AuthShell>
  );
}
