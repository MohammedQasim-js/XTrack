import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { isSupabaseConfigured, sanitizeNextPath } from "@/lib/supabase/config";
import type { ProfileRow } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuthenticatedUserDTO {
  id: string;
  email: string;
  fullName: string;
  initials: string;
  timezone: string;
  currency: string;
  createdAt: string;
}

function deriveInitials(name: string, email: string): string {
  const source = name.trim() || email.split("@")[0] || "XT";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export async function hasSupabaseAuthCookie(): Promise<boolean> {
  const store = await cookies();
  return store.getAll().some((cookie) => cookie.name.startsWith("sb-"));
}

/**
 * Returns the verified Supabase auth user for the current request, or null.
 * Never trusts client-supplied user IDs or unverified `getSession()` payloads.
 */
export const getVerifiedUser = cache(async () => {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;
  return user;
});

/**
 * Ensures the caller holds a verified Supabase session.
 * Redirects to `/login` when unauthenticated or when Supabase is unconfigured.
 */
export async function requireUser(nextPath?: string) {
  // Wait for an incoming request before reading cookies or invoking Supabase
  // (which reads Date.now() internally) so Cache Components & Partial
  // Prefetching never evaluate auth timestamps during prerendering.
  await connection();
  const hasAuthCookie = await hasSupabaseAuthCookie();

  if (!isSupabaseConfigured()) {
    const query = new URLSearchParams({ reason: "unconfigured" });
    if (nextPath) query.set("next", sanitizeNextPath(nextPath));
    redirect(`/login?${query.toString()}`);
  }

  const user = await getVerifiedUser();
  if (!user) {
    const query = new URLSearchParams();
    if (hasAuthCookie) query.set("reason", "session-expired");
    if (nextPath) query.set("next", sanitizeNextPath(nextPath));
    const suffix = query.toString();
    redirect(suffix ? `/login?${suffix}` : "/login");
  }

  return user;
}

/**
 * Loads (or lazily provisions) the authenticated user's profile row under RLS
 * and returns a minimal DTO safe to pass to Client Components.
 */
export const getAuthenticatedUserDTO = cache(
  async (nextPath?: string): Promise<AuthenticatedUserDTO> => {
    const user = await requireUser(nextPath);
    const supabase = await createSupabaseServerClient();

    const { data: existing } = await supabase
      .from("profiles")
      .select("id, full_name, timezone, currency, created_at, updated_at")
      .eq("id", user.id)
      .maybeSingle<ProfileRow>();

    let profile = existing;

    if (!profile) {
      const metadataName =
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name.trim()
          : "";
      const { data: created } = await supabase
        .from("profiles")
        .upsert(
          {
            id: user.id,
            full_name: metadataName,
            timezone: "UTC",
            currency: "USD",
          },
          { onConflict: "id" },
        )
        .select("id, full_name, timezone, currency, created_at, updated_at")
        .single<ProfileRow>();
      profile = created ?? null;
    }

    const email = user.email ?? "";
    const fullName =
      profile?.full_name?.trim() ||
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name.trim()
        : "") ||
      email.split("@")[0] ||
      "XTrack member";

    return {
      id: user.id,
      email,
      fullName,
      initials: deriveInitials(fullName, email),
      timezone: profile?.timezone ?? "UTC",
      currency: profile?.currency ?? "USD",
      createdAt: profile?.created_at ?? user.created_at,
    };
  },
);
