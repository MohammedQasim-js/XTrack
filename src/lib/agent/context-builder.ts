import "server-only";

import { getLocalIsoDateInTimezone } from "@/lib/rules";
import type {
  ActionDraftRow,
  CaseRow,
  DeadlineRow,
  DocumentRow,
  EvidenceRow,
} from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getUserTimezone } from "@/server/services/rules-sync";
import { toolGetUserVault } from "./tool-registry";
import type { AgentContextPacket } from "./types";

/**
 * Builds a minimal, strictly user-scoped context packet for the orchestrator.
 * Never exposes another user's records or unnecessary raw document payloads.
 */
export async function buildAgentContextPacket(params: {
  userId: string;
  query: string;
  itemType?: "product" | "subscription";
  selectedVaultItemId?: string | null;
}): Promise<AgentContextPacket> {
  const timezone = await getUserTimezone(params.userId);
  const asOfDate = getLocalIsoDateInTimezone(timezone);

  const vaultRes = await toolGetUserVault(
    { userId: params.userId, timezone, asOfDate },
    {
      itemType: params.itemType,
      query: params.query,
      selectedVaultItemId: params.selectedVaultItemId ?? null,
    },
  );

  const matchedItems = vaultRes.ok ? vaultRes.data.matchedItems : [];
  const evaluationsById = vaultRes.ok ? vaultRes.data.evaluationsById : {};
  const matchedIds = new Set(matchedItems.map((i) => i.id));
  const matchedDocIds = new Set(
    matchedItems
      .map((i) => i.document_id)
      .filter((id): id is string => Boolean(id)),
  );

  const supabase = await createSupabaseServerClient();
  const [docsRes, evRes, deadlinesRes, casesRes, draftsRes] = await Promise.all([
    supabase
      .from("documents")
      .select("*")
      .eq("user_id", params.userId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("evidence")
      .select("*")
      .eq("user_id", params.userId)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("deadlines")
      .select("*")
      .eq("user_id", params.userId)
      .order("due_at", { ascending: true })
      .limit(20),
    supabase
      .from("cases")
      .select("*")
      .eq("user_id", params.userId)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("action_drafts")
      .select("*")
      .eq("user_id", params.userId)
      .order("updated_at", { ascending: false })
      .limit(10),
  ]);

  const allDocs = (docsRes.data ?? []) as DocumentRow[];
  const allEv = (evRes.data ?? []) as EvidenceRow[];
  const allDeadlines = (deadlinesRes.data ?? []) as DeadlineRow[];
  const allCases = (casesRes.data ?? []) as CaseRow[];
  const allDrafts = (draftsRes.data ?? []) as ActionDraftRow[];

  const relevantDocs =
    matchedDocIds.size > 0
      ? allDocs.filter((d) => matchedDocIds.has(d.id))
      : allDocs.slice(0, 6);
  const relevantEv =
    matchedIds.size > 0
      ? allEv.filter(
          (e) =>
            (e.vault_item_id && matchedIds.has(e.vault_item_id)) ||
            matchedDocIds.has(e.document_id),
        )
      : allEv.slice(0, 8);
  const relevantDeadlines =
    matchedIds.size > 0
      ? allDeadlines.filter((d) => matchedIds.has(d.vault_item_id))
      : allDeadlines.slice(0, 8);
  const relevantCases =
    matchedIds.size > 0
      ? allCases.filter((c) => matchedIds.has(c.vault_item_id))
      : allCases.slice(0, 5);
  const relevantDrafts =
    matchedIds.size > 0
      ? allDrafts.filter((d) => matchedIds.has(d.vault_item_id))
      : allDrafts.slice(0, 5);

  const recentActivity = [
    ...relevantDocs.slice(0, 3).map((d) => ({
      kind: "document",
      title: `${d.file_name} (${d.processing_status})`,
      at: d.created_at,
    })),
    ...relevantDrafts.slice(0, 2).map((d) => ({
      kind: "draft",
      title: `${d.subject} (${d.status})`,
      at: d.updated_at,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5);

  return {
    userId: params.userId,
    timezone,
    asOfDate,
    query: params.query,
    matchedItems,
    evaluationsById,
    documents: relevantDocs,
    evidence: relevantEv,
    deadlines: relevantDeadlines,
    cases: relevantCases,
    drafts: relevantDrafts,
    recentActivity,
  };
}
