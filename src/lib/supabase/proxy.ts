import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import {
  getSupabaseServerEnv,
  sanitizeNextPath,
} from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

export const PROTECTED_PREFIXES = [
  "/overview",
  "/vault",
  "/documents",
  "/timeline",
  "/agent",
  "/drafts",
  "/settings",
] as const;

const AUTH_ENTRY_PATHS = new Set(["/login", "/signup", "/forgot-password"]);

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Refreshes the Supabase auth cookie on every matched request and guards
 * protected workspace routes before rendering. Every Server Component, Server
 * Action, and Route Handler also re-verifies the user via `getUser()`.
 */
export async function updateSupabaseSession(
  request: NextRequest,
): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const { pathname, search } = request.nextUrl;
  const protectedRoute = isProtectedPath(pathname);
  const env = getSupabaseServerEnv();

  if (!env) {
    if (protectedRoute) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("reason", "unconfigured");
      loginUrl.searchParams.set("next", sanitizeNextPath(`${pathname}${search}`));
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const supabase = createServerClient<Database>(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Always call getUser() (never getSession()) to verify the JWT with Supabase Auth.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  if (!user && protectedRoute) {
    const loginUrl = new URL("/login", request.url);
    if (hasAuthCookie) {
      loginUrl.searchParams.set("reason", "session-expired");
    }
    loginUrl.searchParams.set("next", sanitizeNextPath(`${pathname}${search}`));
    const redirectResponse = NextResponse.redirect(loginUrl);
    response.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  const reason = request.nextUrl.searchParams.get("reason");
  if (user && AUTH_ENTRY_PATHS.has(pathname) && reason !== "session-expired") {
    const target = sanitizeNextPath(request.nextUrl.searchParams.get("next"));
    const redirectResponse = NextResponse.redirect(new URL(target, request.url));
    response.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  return response;
}
