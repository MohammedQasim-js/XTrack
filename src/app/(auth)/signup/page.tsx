import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { SignupForm } from "@/components/auth/auth-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Create account",
};

async function SignupContent() {
  await connection();
  return <SignupForm configured={isSupabaseConfigured()} />;
}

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
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="xt-skeleton h-11 w-full rounded-xl" />
            <div className="xt-skeleton h-11 w-full rounded-xl" />
            <div className="xt-skeleton h-11 w-full rounded-xl" />
            <div className="xt-skeleton h-11 w-full rounded-full" />
          </div>
        }
      >
        <SignupContent />
      </Suspense>
    </AuthShell>
  );
}
