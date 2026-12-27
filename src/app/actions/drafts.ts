"use server";

import { revalidatePath } from "next/cache";

import type { ActionDraftRow, DraftStatusValue } from "@/lib/supabase/database.types";
import { ServiceError } from "@/server/services/errors";
import { updateActionDraftStatus } from "@/server/services/workspace-records-service";

export async function updateDraftStatusAction(input: {
  id: string;
  status: DraftStatusValue;
}): Promise<{ ok: boolean; data?: ActionDraftRow; error?: string }> {
  try {
    const updated = await updateActionDraftStatus(input);
    revalidatePath("/drafts");
    revalidatePath("/overview");
    revalidatePath(`/vault/${updated.vault_item_id}`);
    return { ok: true, data: updated };
  } catch (error) {
    if (error instanceof ServiceError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Could not update draft status." };
  }
}
