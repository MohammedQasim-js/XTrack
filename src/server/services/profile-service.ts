import "server-only";

import * as z from "zod";

import { getAuthenticatedUserDTO } from "@/lib/supabase/auth";
import type { ProfileRow } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateProfileSchema } from "@/lib/validation/auth";
import { mapPostgresError, ServiceError } from "@/server/services/errors";
import { requireServiceUser } from "@/server/services/session";

export async function getProfileForCurrentUser() {
  return getAuthenticatedUserDTO("/settings");
}

export async function updateProfileForCurrentUser(rawInput: unknown) {
  const user = await requireServiceUser();
  const parsed = updateProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Please check the highlighted profile fields.",
      400,
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        full_name: parsed.data.fullName,
        timezone: parsed.data.timezone,
        currency: parsed.data.currency,
      },
      { onConflict: "id" },
    )
    .select("id, full_name, timezone, currency, created_at, updated_at")
    .single<ProfileRow>();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "profile update");
  }

  return data;
}
