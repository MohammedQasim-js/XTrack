import "server-only";

import { getVerifiedUser } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ServiceError } from "@/server/services/errors";

/**
 * Verifies the request's Supabase session for services called by Route
 * Handlers and Server Actions. Throws typed `ServiceError` instead of calling
 * `redirect()` so JSON APIs return proper 401/503 responses.
 */
export async function requireServiceUser() {
  if (!isSupabaseConfigured()) {
    throw new ServiceError(
      "NOT_CONFIGURED",
      "Supabase environment variables are not configured.",
      503,
    );
  }

  const user = await getVerifiedUser();
  if (!user) {
    throw new ServiceError(
      "UNAUTHENTICATED",
      "Your session has expired or you are not signed in.",
      401,
    );
  }

  return user;
}
