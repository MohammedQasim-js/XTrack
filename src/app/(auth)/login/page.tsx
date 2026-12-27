import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { LoginForm } from "@/components/auth/auth-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { isSupabaseConfigured, sanitizeNextPath } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Sign in",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next, "/overview");
  const configured = isSupabaseConfigured();

  return (
    <LoginForm
      nextPath={nextPath}
      reason={params.reason}
      configured={configured}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  return (
    <AuthShell
      title="Sign in to XTrack"
      description="Access your private ownership vault, verified evidence, and upcoming deadlines."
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
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="xt-skeleton h-11 w-full rounded-xl" />
            <div className="xt-skeleton h-11 w-full rounded-xl" />
            <div className="xt-skeleton h-11 w-full rounded-full" />
          </div>
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
